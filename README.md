# Proyecto 3 - Inventario y Ventas: Seguridad, Roles, Stored Procedures y ORM

Extensión del Proyecto 2 para **CC3088 - Bases de Datos 1**. Implementa la rúbrica completa:
- **Categoría I (55 pts)**: roles reales en PostgreSQL, permisos granulares, login/logout con sesión y protección de rutas/vistas por rol.
- **Categoría II (45 pts)**: 5 stored procedures invocados desde el backend, 1 con INOUT y manejo de excepciones, 1 con transacción explícita y ROLLBACK, y ORM Sequelize en ≥3 operaciones CRUD.

## Levantar el proyecto

Requisitos: Docker Desktop, Docker Compose.

Si ya levantaste el proyecto antes, recrea el volumen para que PostgreSQL ejecute todos los scripts:

```bash
docker compose down -v
docker compose up --build
```

Abrir:

- Frontend: http://localhost:5173
- Backend health check: http://localhost:3000/api/health

Credenciales de PostgreSQL (fijas por rúbrica):

| Parámetro | Valor |
|-----------|-------|
| Usuario | `proy3` |
| Contraseña | `secret` |
| Base de datos | `proyecto3_inventario` |
| Host (pgAdmin4) | `localhost` |
| Puerto (pgAdmin4) | `5433` |

## Usuarios de prueba

Todos usan la contraseña `secret123`.

| Usuario | Rol de aplicación | Rol DBMS |
|---------|-------------------|----------|
| `admin_p3` | Administrador | `rol_admin` |
| `gerente_p3` | Gerente | `rol_gerente` |
| `vendedor_p3` | Vendedor | `rol_vendedor` |
| `bodega_p3` | Bodega | `rol_bodega` |
| `auditor_p3` | Auditor | `rol_auditor` |

## Scripts SQL

| Archivo | Contenido |
|---------|-----------|
| `database/01_schema.sql` | Tablas, índices y vistas |
| `database/02_seed.sql` | 25 registros por tabla (datos de prueba) |
| `database/02_usuarios_prueba.sql` | Empleados y usuarios de prueba para cada rol |
| `database/03_roles_permisos.sql` | `CREATE ROLE`, `GRANT` y `REVOKE` granulares |
| `database/04_stored_procedures.sql` | 5 stored procedures invocados desde el backend |

## Categoría I — Seguridad y Roles

### Matriz de roles y permisos

| Rol | Tablas/vistas accesibles | Operaciones permitidas |
|-----|--------------------------|------------------------|
| `rol_admin` | Todas | `SELECT`, `INSERT`, `UPDATE`, `DELETE`, secuencias |
| `rol_gerente` | Todas las tablas y vistas | `SELECT` general; `INSERT`, `UPDATE` en `cliente` |
| `rol_vendedor` | `categoria`, `producto`, `cliente`, `empleado`, `venta`, `detalle_venta` | `SELECT` catálogo; `INSERT`/`UPDATE` cliente; `INSERT` venta; `UPDATE (stock)` producto |
| `rol_bodega` | `categoria`, `proveedor`, `producto`, `vista_stock_bajo` | `SELECT`, `INSERT`, `UPDATE` en inventario; sin ventas ni clientes |
| `rol_auditor` | Todas las tablas y vistas principales | Solo `SELECT`; revocado `INSERT`, `UPDATE`, `DELETE` |

### Rutas del API protegidas por rol

| Ruta | Roles permitidos |
|------|-----------------|
| `POST /login`, `POST /api/auth/login` | Pública |
| `POST /logout`, `GET /me` | Sesión actual |
| `GET /api/productos` | Todos los roles autenticados |
| `POST /api/productos` | `rol_admin`, `rol_bodega` |
| `PUT /api/productos/:id` | `rol_admin`, `rol_bodega` |
| `DELETE /api/productos/:id` | `rol_admin`, `rol_bodega` |
| `PUT /api/productos/:id/stock` | `rol_admin`, `rol_bodega` |
| `GET /api/clientes` | `rol_admin`, `rol_gerente`, `rol_vendedor`, `rol_auditor` |
| `POST /api/clientes` | `rol_admin`, `rol_gerente`, `rol_vendedor` |
| `PUT /api/clientes/:id` | `rol_admin`, `rol_gerente`, `rol_vendedor` |
| `DELETE /api/clientes/:id` | `rol_admin` |
| `POST /api/ventas` | `rol_admin`, `rol_vendedor` |
| `POST /api/ventas/:id/anular` | `rol_admin`, `rol_gerente` |
| `GET /api/reports/*` | `rol_admin`, `rol_gerente`, `rol_auditor`; `low-stock` también `rol_bodega` |

## Categoría II — Stored Procedures y ORM

### Stored Procedures (5 en total, todos invocados desde `backend/src/server.js`)

| # | Nombre | Tipo | Parámetros | Invocado desde | Características |
|---|--------|------|-----------|----------------|-----------------|
| 1 | `sp_registrar_venta` | `PROCEDURE` | IN: cliente, empleado, pago, producto, cantidad; **INOUT**: id_venta, mensaje | `POST /api/ventas` | ✅ Transacción explícita (`COMMIT`/`ROLLBACK`), ✅ parámetros INOUT, ✅ manejo de excepciones (`EXCEPTION WHEN OTHERS THEN ROLLBACK`) |
| 2 | `sp_anular_venta` | `PROCEDURE` | IN: id_venta; **INOUT**: ok, mensaje | `POST /api/ventas/:id/anular` | ✅ Transacción explícita (`COMMIT`/`ROLLBACK`), restaura stock |
| 3 | `sp_crear_cliente` | `FUNCTION` | IN: nombre, apellido, nit, email, teléfono | `POST /api/clientes` | Retorna `id_cliente` generado, maneja `unique_violation` |
| 4 | `sp_desactivar_producto` | `FUNCTION` | IN: id_producto | `DELETE /api/productos/:id` | Soft-delete con validación de existencia |
| 5 | `sp_ajustar_stock` | `FUNCTION` | IN: id_producto, cantidad_nueva | `PUT /api/productos/:id/stock` | Retorna stock anterior y nuevo para auditoría |

### ORM — Sequelize (≥3 operaciones CRUD)

Configurado en `backend/src/orm.js`. Modelos definidos: `Categoria`, `Proveedor`, `Producto`, `Cliente`.

| # | Operación ORM | Método Sequelize | Endpoint |
|---|---------------|-----------------|---------|
| 1 | Listar productos con JOIN | `Producto.findAll({ include: [Categoria, Proveedor] })` | `GET /api/productos` |
| 2 | Crear producto | `Producto.create(data)` | `POST /api/productos` |
| 3 | Listar clientes | `Cliente.findAll()` | `GET /api/clientes` |
| 4 | Actualizar cliente | `Cliente.update(data, { where })` | `PUT /api/clientes/:id` |

## Verificación en pgAdmin4

### Ver los 5 roles del DBMS

```sql
SELECT rolname
FROM pg_roles
WHERE rolname IN ('rol_admin','rol_gerente','rol_vendedor','rol_bodega','rol_auditor')
ORDER BY rolname;
```

### Ver permisos por tabla

```sql
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('rol_admin','rol_gerente','rol_vendedor','rol_bodega','rol_auditor')
ORDER BY grantee, table_name, privilege_type;
```

### Ver los 5 stored procedures

```sql
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN ('sp_registrar_venta','sp_anular_venta','sp_crear_cliente','sp_desactivar_producto','sp_ajustar_stock')
ORDER BY routine_name;
```

### Probar sp_registrar_venta directamente

```sql
CALL sp_registrar_venta(1, 1, 'efectivo', 1, 2, NULL::integer, NULL::text);
```

### Probar sp_ajustar_stock directamente

```sql
SELECT * FROM sp_ajustar_stock(1, 50);
```

### Probar sp_anular_venta directamente

```sql
CALL sp_anular_venta(1, NULL::integer, NULL::text);
```

### Probar permisos del auditor

```sql
SET ROLE rol_auditor;
SELECT * FROM producto LIMIT 5;
INSERT INTO categoria (nombre, descripcion) VALUES ('Bloqueado', 'Debe fallar');
RESET ROLE;
```

### Probar permisos de bodega

```sql
SET ROLE rol_bodega;
UPDATE producto SET stock = stock + 1 WHERE id_producto = 1;
SELECT * FROM vista_stock_bajo;
SELECT * FROM cliente LIMIT 5;  -- Debe fallar
RESET ROLE;
```

## Pruebas rápidas con curl

```bash
# Login como vendedor
curl -i -c cookies.txt -H "Content-Type: application/json" \
     -d '{"username":"vendedor_p3","password":"secret123"}' \
     http://localhost:3000/api/auth/login

# Ruta permitida
curl -i -b cookies.txt http://localhost:3000/api/productos

# Ruta bloqueada (403)
curl -i -b cookies.txt -X POST -H "Content-Type: application/json" \
     -d '{"nombre":"Bloqueado","descripcion":"Test","precio_compra":1,"precio_venta":2,"stock":1,"stock_minimo":1,"id_categoria":1,"id_proveedor":1}' \
     http://localhost:3000/api/productos

# Anular venta (solo admin/gerente)
curl -i -b cookies.txt -X POST http://localhost:3000/api/ventas/1/anular

# Ajustar stock
curl -i -b cookies.txt -X PUT -H "Content-Type: application/json" \
     -d '{"cantidad_nueva":100}' \
     http://localhost:3000/api/productos/1/stock

# Logout
curl -i -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

## Estructura del proyecto

```text
Proyecto2BDDinventarioventas/
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── db.js          ← pool pg (raw SQL y CALL a procedures)
│       ├── orm.js         ← Sequelize + modelos ORM (NUEVO)
│       └── server.js      ← API REST con ORM y SPs integrados
├── database/
│   ├── 01_schema.sql      ← tablas, índices y vistas
│   ├── 02_seed.sql        ← datos de prueba (25 registros/tabla)
│   ├── 02_usuarios_prueba.sql ← usuarios funcionales por rol
│   ├── 03_roles_permisos.sql  ← CREATE ROLE, GRANT, REVOKE
│   └── 04_stored_procedures.sql ← 5 stored procedures (NUEVO)
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
│       ├── app.js
│       ├── index.html
│       └── styles.css
├── docker-compose.yml
├── .env.example
└── README.md
```
