import crypto from "node:crypto";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import session from "express-session";
import { pool, query } from "./db.js";
import { sequelize, Producto, Categoria, Proveedor, Cliente } from "./orm.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(
  session({
    name: "proy3.sid",
    secret: process.env.SESSION_SECRET || "proy3-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" },
  }),
);

const ROLES = {
  admin:   "rol_admin",
  gerente: "rol_gerente",
  vendedor:"rol_vendedor",
  bodega:  "rol_bodega",
  auditor: "rol_auditor",
};

const ALL_ROLES = Object.values(ROLES);

function hashPassword(password) {
  return crypto.createHash("md5").update(password).digest("hex");
}

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Debe iniciar sesion." });
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const userRole = req.session.user?.rol;
    if (!userRole) return res.status(401).json({ error: "Debe iniciar sesion." });
    if (!allowedRoles.includes(userRole)) return res.status(403).json({ error: "No tiene permisos para esta accion." });
    next();
  };
}

function handleError(res, error, message = "Ocurrio un error.") {
  console.error(error);
  res.status(500).json({ error: message });
}

// ---------------------------------------------------------------------------
// Autenticacion
// ---------------------------------------------------------------------------

app.get("/api/health", async (_req, res) => {
  const rows = await query("SELECT NOW() AS server_time");
  res.json({ ok: true, dbTime: rows[0].server_time });
});

async function login(req, res) {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Ingrese usuario y contrasena." });

  const rows = await query(
    `SELECT u.id_usuario, u.username, u.rol, e.nombre, e.apellido, e.id_empleado
     FROM usuario u
     INNER JOIN empleado e ON e.id_empleado = u.id_empleado
     WHERE u.username = $1 AND u.password_hash = $2 AND u.activo = TRUE`,
    [username, hashPassword(password)],
  );

  if (rows.length === 0) return res.status(401).json({ error: "Credenciales invalidas." });

  req.session.user = rows[0];
  res.json(rows[0]);
}

function logout(req, res) {
  req.session.destroy(() => res.json({ ok: true }));
}

function me(req, res) {
  res.json({ user: req.session.user || null });
}

app.post("/login",          login);
app.post("/logout",         logout);
app.get("/me",              me);
app.post("/api/login",      login);
app.post("/api/logout",     logout);
app.get("/api/me",          me);
app.post("/api/auth/login", login);
app.post("/api/auth/logout",logout);
app.get("/api/auth/me",     me);

app.use("/api", requireAuth);

// ---------------------------------------------------------------------------
// Catalogos (raw SQL — usados solo para selects de apoyo)
// ---------------------------------------------------------------------------

app.get("/api/catalogs", requireRole(...ALL_ROLES), async (_req, res) => {
  try {
    const [categorias, proveedores, empleados] = await Promise.all([
      query("SELECT id_categoria, nombre FROM categoria ORDER BY nombre"),
      query("SELECT id_proveedor, nombre FROM proveedor WHERE activo = TRUE ORDER BY nombre"),
      query("SELECT id_empleado, nombre || ' ' || apellido AS nombre FROM empleado WHERE activo = TRUE ORDER BY nombre"),
    ]);
    res.json({ categorias, proveedores, empleados });
  } catch (error) {
    handleError(res, error, "No se pudieron cargar los catalogos.");
  }
});

// ---------------------------------------------------------------------------
// Productos — ORM (operaciones 1 y 2)
// ---------------------------------------------------------------------------

app.get("/api/productos", requireRole(...ALL_ROLES), async (_req, res) => {
  try {
    const rows = await Producto.findAll({
      include: [
        { model: Categoria, as: "categoriaData", attributes: ["nombre"] },
        { model: Proveedor,  as: "proveedorData",  attributes: ["nombre"] },
      ],
      order: [["id_producto", "ASC"]],
    });
    res.json(rows.map((p) => ({
      ...p.toJSON(),
      categoria: p.categoriaData?.nombre ?? null,
      proveedor: p.proveedorData?.nombre  ?? null,
    })));
  } catch (error) {
    handleError(res, error, "No se pudieron cargar los productos.");
  }
});

app.post("/api/productos", requireRole(ROLES.admin, ROLES.bodega), async (req, res) => {
  try {
    const { nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, id_categoria, id_proveedor } = req.body;
    const product = await Producto.create({
      nombre, descripcion, precio_compra, precio_venta,
      stock: Number(stock) || 0,
      stock_minimo: Number(stock_minimo) || 5,
      id_categoria: Number(id_categoria),
      id_proveedor: Number(id_proveedor),
    });
    res.status(201).json(product.toJSON());
  } catch (error) {
    handleError(res, error, "No se pudo guardar el producto. Revise los datos.");
  }
});

app.put("/api/productos/:id", requireRole(ROLES.admin, ROLES.bodega), async (req, res) => {
  try {
    const { nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, id_categoria, id_proveedor, activo } = req.body;
    const rows = await query(
      `UPDATE producto
       SET nombre=$1, descripcion=$2, precio_compra=$3, precio_venta=$4, stock=$5,
           stock_minimo=$6, id_categoria=$7, id_proveedor=$8, activo=$9
       WHERE id_producto=$10
       RETURNING *`,
      [nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, id_categoria, id_proveedor, activo, req.params.id],
    );
    if (rows.length === 0) return res.status(404).json({ error: "Producto no encontrado." });
    res.json(rows[0]);
  } catch (error) {
    handleError(res, error, "No se pudo actualizar el producto.");
  }
});

// SP 4: sp_desactivar_producto
app.delete("/api/productos/:id", requireRole(ROLES.admin, ROLES.bodega), async (req, res) => {
  try {
    const result = await query("SELECT * FROM sp_desactivar_producto($1)", [req.params.id]);
    const { p_ok, p_mensaje } = result[0];
    if (p_ok <= 0) return res.status(400).json({ error: p_mensaje });
    res.json({ ok: true, mensaje: p_mensaje });
  } catch (error) {
    handleError(res, error, "No se pudo desactivar el producto.");
  }
});

// SP 5: sp_ajustar_stock (nuevo endpoint)
app.put("/api/productos/:id/stock", requireRole(ROLES.admin, ROLES.bodega), async (req, res) => {
  try {
    const { cantidad_nueva } = req.body;
    if (cantidad_nueva === undefined || cantidad_nueva === null) {
      return res.status(400).json({ error: "Debe indicar la cantidad_nueva." });
    }
    const result = await query("SELECT * FROM sp_ajustar_stock($1, $2)", [req.params.id, Number(cantidad_nueva)]);
    const { p_stock_anterior, p_stock_nuevo, p_mensaje } = result[0];
    if (p_stock_anterior < 0) return res.status(400).json({ error: p_mensaje });
    res.json({ stock_anterior: p_stock_anterior, stock_nuevo: p_stock_nuevo, mensaje: p_mensaje });
  } catch (error) {
    handleError(res, error, "No se pudo ajustar el stock.");
  }
});

// ---------------------------------------------------------------------------
// Clientes — ORM (operaciones 3 y 4) + SP 3 para creacion
// ---------------------------------------------------------------------------

app.get("/api/clientes", requireRole(ROLES.admin, ROLES.gerente, ROLES.vendedor, ROLES.auditor), async (_req, res) => {
  try {
    const rows = await Cliente.findAll({ order: [["id_cliente", "ASC"]] });
    res.json(rows.map((c) => c.toJSON()));
  } catch (error) {
    handleError(res, error, "No se pudieron cargar los clientes.");
  }
});

// SP 3: sp_crear_cliente
app.post("/api/clientes", requireRole(ROLES.admin, ROLES.gerente, ROLES.vendedor), async (req, res) => {
  try {
    const { nombre, apellido, nit, email, telefono } = req.body;
    const result = await query(
      "SELECT * FROM sp_crear_cliente($1, $2, $3, $4, $5)",
      [nombre, apellido, nit || null, email || null, telefono || null],
    );
    const { p_id_cliente, p_mensaje } = result[0];
    if (p_id_cliente < 0) return res.status(400).json({ error: p_mensaje });
    const newClient = await Cliente.findByPk(p_id_cliente);
    res.status(201).json(newClient.toJSON());
  } catch (error) {
    handleError(res, error, "No se pudo guardar el cliente.");
  }
});

// ORM: update cliente (operacion 4)
app.put("/api/clientes/:id", requireRole(ROLES.admin, ROLES.gerente, ROLES.vendedor), async (req, res) => {
  try {
    const { nombre, apellido, nit, email, telefono } = req.body;
    const [count, rows] = await Cliente.update(
      { nombre, apellido, nit: nit || null, email: email || null, telefono: telefono || null },
      { where: { id_cliente: req.params.id }, returning: true },
    );
    if (count === 0) return res.status(404).json({ error: "Cliente no encontrado." });
    res.json(rows[0].toJSON());
  } catch (error) {
    handleError(res, error, "No se pudo actualizar el cliente.");
  }
});

app.delete("/api/clientes/:id", requireRole(ROLES.admin), async (req, res) => {
  try {
    await query("DELETE FROM cliente WHERE id_cliente = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, "No se pudo eliminar el cliente. Puede tener ventas relacionadas.");
  }
});

// ---------------------------------------------------------------------------
// Ventas — SP 1: sp_registrar_venta (transaccion explicita + ROLLBACK)
// ---------------------------------------------------------------------------

app.post("/api/ventas", requireRole(ROLES.admin, ROLES.vendedor), async (req, res) => {
  const { id_cliente, id_empleado, metodo_pago, detalles } = req.body;
  if (!id_empleado || !Array.isArray(detalles) || detalles.length === 0) {
    return res.status(400).json({ error: "La venta necesita empleado y al menos un producto." });
  }

  // Caso de un solo producto: usar stored procedure con transaccion explicita
  if (detalles.length === 1) {
    try {
      const item = detalles[0];
      const result = await pool.query(
        "CALL sp_registrar_venta($1::integer, $2::integer, $3::varchar, $4::integer, $5::integer, $6::integer, $7::text)",
        [id_cliente || null, Number(id_empleado), metodo_pago || "efectivo", Number(item.id_producto), Number(item.cantidad), null, null],
      );
      const { p_id_venta, p_mensaje } = result.rows[0];
      if (p_id_venta < 0) return res.status(400).json({ error: p_mensaje });
      return res.status(201).json({ id_venta: p_id_venta, mensaje: p_mensaje });
    } catch (error) {
      return handleError(res, error, "No se pudo registrar la venta.");
    }
  }

  // Caso multi-producto: transaccion manual en Node.js
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let total = 0;
    const prepared = [];
    for (const item of detalles) {
      const productResult = await client.query(
        "SELECT id_producto, precio_venta, stock FROM producto WHERE id_producto = $1 AND activo = TRUE FOR UPDATE",
        [item.id_producto],
      );
      if (productResult.rows.length === 0) throw new Error("Producto no encontrado.");
      const product = productResult.rows[0];
      const cantidad = Number(item.cantidad);
      if (cantidad <= 0) throw new Error("Cantidad invalida.");
      if (product.stock < cantidad) throw new Error("Stock insuficiente para un producto.");
      const subtotal = Number(product.precio_venta) * cantidad;
      total += subtotal;
      prepared.push({ id_producto: product.id_producto, cantidad, precio_unitario: product.precio_venta, subtotal });
    }
    const sale = await client.query(
      "INSERT INTO venta (total, metodo_pago, id_cliente, id_empleado) VALUES ($1,$2,$3,$4) RETURNING *",
      [total, metodo_pago || "efectivo", id_cliente || null, id_empleado],
    );
    for (const item of prepared) {
      await client.query(
        "INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal) VALUES ($1,$2,$3,$4,$5)",
        [sale.rows[0].id_venta, item.id_producto, item.cantidad, item.precio_unitario, item.subtotal],
      );
      await client.query("UPDATE producto SET stock = stock - $1 WHERE id_producto = $2", [item.cantidad, item.id_producto]);
    }
    await client.query("COMMIT");
    res.status(201).json(sale.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(400).json({ error: error.message || "No se pudo registrar la venta." });
  } finally {
    client.release();
  }
});

// SP 2: sp_anular_venta
app.post("/api/ventas/:id/anular", requireRole(ROLES.admin, ROLES.gerente), async (req, res) => {
  try {
    const result = await pool.query(
      "CALL sp_anular_venta($1::integer, $2::integer, $3::text)",
      [Number(req.params.id), null, null],
    );
    const { p_ok, p_mensaje } = result.rows[0];
    if (!p_ok) return res.status(400).json({ error: p_mensaje });
    res.json({ ok: true, mensaje: p_mensaje });
  } catch (error) {
    handleError(res, error, "No se pudo anular la venta.");
  }
});

// ---------------------------------------------------------------------------
// Reportes (raw SQL — consultas avanzadas con CTEs, subqueries y vistas)
// ---------------------------------------------------------------------------

app.get("/api/reports/sales-summary", requireRole(ROLES.admin, ROLES.gerente, ROLES.auditor), async (_req, res) => {
  res.json(await query("SELECT * FROM vista_resumen_ventas ORDER BY fecha DESC LIMIT 50"));
});

app.get("/api/reports/low-stock", requireRole(ROLES.admin, ROLES.gerente, ROLES.bodega, ROLES.auditor), async (_req, res) => {
  res.json(await query("SELECT * FROM vista_stock_bajo"));
});

app.get("/api/reports/top-products", requireRole(ROLES.admin, ROLES.gerente, ROLES.auditor), async (_req, res) => {
  res.json(
    await query(
      `SELECT p.nombre AS producto, c.nombre AS categoria, SUM(dv.cantidad) AS unidades,
              SUM(dv.subtotal) AS total_vendido
       FROM detalle_venta dv
       INNER JOIN producto p  ON p.id_producto   = dv.id_producto
       INNER JOIN categoria c ON c.id_categoria  = p.id_categoria
       INNER JOIN venta v     ON v.id_venta       = dv.id_venta
       WHERE v.estado = 'completada'
       GROUP BY p.nombre, c.nombre
       HAVING SUM(dv.cantidad) >= 2
       ORDER BY total_vendido DESC
       LIMIT 10`,
    ),
  );
});

app.get("/api/reports/customer-spend", requireRole(ROLES.admin, ROLES.gerente, ROLES.auditor), async (_req, res) => {
  res.json(
    await query(
      `SELECT c.nombre || ' ' || c.apellido AS cliente, c.nit, SUM(v.total) AS total_compras
       FROM cliente c
       INNER JOIN venta v ON v.id_cliente = c.id_cliente
       WHERE v.estado = 'completada'
         AND v.total > (SELECT AVG(total) FROM venta WHERE estado = 'completada')
       GROUP BY c.id_cliente, c.nombre, c.apellido, c.nit
       ORDER BY total_compras DESC`,
    ),
  );
});

app.get("/api/reports/reorder", requireRole(ROLES.admin, ROLES.gerente, ROLES.auditor), async (_req, res) => {
  res.json(
    await query(
      `WITH ventas_30 AS (
         SELECT dv.id_producto, SUM(dv.cantidad) AS unidades_ultimas
         FROM detalle_venta dv
         INNER JOIN venta v ON v.id_venta = dv.id_venta
         WHERE v.fecha >= CURRENT_DATE - INTERVAL '30 days'
         GROUP BY dv.id_producto
       )
       SELECT p.nombre AS producto, pr.nombre AS proveedor, p.stock, p.stock_minimo,
              COALESCE(v30.unidades_ultimas, 0) AS unidades_ultimas,
              GREATEST(p.stock_minimo + COALESCE(v30.unidades_ultimas, 0) - p.stock, 0) AS sugerido_comprar
       FROM producto p
       INNER JOIN proveedor pr ON pr.id_proveedor = p.id_proveedor
       LEFT  JOIN ventas_30 v30 ON v30.id_producto = p.id_producto
       WHERE p.activo = TRUE
         AND p.id_producto IN (SELECT id_producto FROM producto WHERE stock <= stock_minimo + 5)
       ORDER BY sugerido_comprar DESC, producto`,
    ),
  );
});

app.get("/api/reports/sales-summary.csv", requireRole(ROLES.admin, ROLES.gerente, ROLES.auditor), async (_req, res) => {
  const rows = await query("SELECT * FROM vista_resumen_ventas ORDER BY fecha DESC LIMIT 100");
  const headers = Object.keys(rows[0] || { mensaje: "" });
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => `"${String(row[h] ?? "").replaceAll('"', '""')}"`).join(",")),
  ].join("\n");
  res.header("Content-Type", "text/csv");
  res.attachment("reporte_ventas.csv");
  res.send(csv);
});

// ---------------------------------------------------------------------------
// Inicio
// ---------------------------------------------------------------------------

sequelize.authenticate()
  .then(() => console.log("ORM Sequelize conectado."))
  .catch((err) => console.error("Error al conectar ORM:", err));

app.listen(port, () => {
  console.log(`Backend escuchando en puerto ${port}`);
});
