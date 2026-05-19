const API = "http://localhost:3000/api";

const state = {
  user: null,
  tab: "productos",
  productos: [],
  clientes: [],
  catalogs: { categorias: [], proveedores: [], empleados: [] },
  reports: {},
  message: null,
  editingProduct: null,
  editingClient: null,
};

const $ = (selector) => document.querySelector(selector);

const REPORTS = [
  ["sales-summary", "Vista de ventas"],
  ["low-stock", "Vista de stock bajo"],
  ["top-products", "JOIN + GROUP BY + HAVING"],
  ["customer-spend", "Subquery: clientes sobre promedio"],
  ["reorder", "CTE + subquery: sugerencia de compra"],
];

const ROLE_LABELS = {
  rol_admin: "Administrador",
  rol_gerente: "Gerente",
  rol_vendedor: "Vendedor",
  rol_bodega: "Bodega",
  rol_auditor: "Auditor",
};

const ROLE_PERMISSIONS = {
  rol_admin: {
    tabs: ["productos", "clientes", "ventas", "reportes"],
    catalogs: true,
    products: true,
    productWrite: true,
    clients: true,
    clientWrite: true,
    clientDelete: true,
    sales: true,
    reports: REPORTS.map(([name]) => name),
    exportSales: true,
  },
  rol_gerente: {
    tabs: ["productos", "clientes", "reportes"],
    catalogs: true,
    products: true,
    clients: true,
    clientWrite: true,
    reports: REPORTS.map(([name]) => name),
    exportSales: true,
  },
  rol_vendedor: {
    tabs: ["productos", "clientes", "ventas"],
    catalogs: true,
    products: true,
    clients: true,
    clientWrite: true,
    sales: true,
    reports: [],
  },
  rol_bodega: {
    tabs: ["productos", "reportes"],
    catalogs: true,
    products: true,
    productWrite: true,
    reports: ["low-stock"],
  },
  rol_auditor: {
    tabs: ["reportes"],
    reports: REPORTS.map(([name]) => name),
    exportSales: true,
  },
};

function permissions() {
  return ROLE_PERMISSIONS[state.user?.rol] || { tabs: [] };
}

function ensureAllowedTab() {
  const allowedTabs = permissions().tabs;
  if (!allowedTabs.includes(state.tab)) {
    state.tab = allowedTabs[0] || "productos";
  }
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) throw new Error(body.error || "Error en la solicitud.");
  return body;
}

function money(value) {
  return Number(value || 0).toLocaleString("es-GT", { style: "currency", currency: "GTQ" });
}

function setMessage(text, type = "ok") {
  state.message = { text, type };
  render();
}

async function loadBaseData() {
  const role = permissions();
  state.catalogs = { categorias: [], proveedores: [], empleados: [] };
  state.productos = [];
  state.clientes = [];

  const requests = [];
  if (role.catalogs) requests.push(api("/catalogs").then((data) => { state.catalogs = data; }));
  if (role.products) requests.push(api("/productos").then((data) => { state.productos = data; }));
  if (role.clients) requests.push(api("/clientes").then((data) => { state.clientes = data; }));
  await Promise.all(requests);
}

async function loadReports() {
  const names = permissions().reports || [];
  if (names.length === 0) {
    state.reports = {};
    return;
  }
  const results = await Promise.all(names.map((name) => api(`/reports/${name}`)));
  state.reports = Object.fromEntries(names.map((name, index) => [name, results[index]]));
}

async function boot() {
  try {
    const session = await api("/auth/me");
    state.user = session.user;
    if (state.user) {
      ensureAllowedTab();
      await loadBaseData();
      await loadReports();
    }
  } catch {
    state.user = null;
  }
  render();
}

function renderLogin() {
  $("#app").innerHTML = `
    <section class="login">
      <form class="login-card" id="loginForm">
        <h1>Bodega Diego</h1>
        <p class="muted">Usuarios Proyecto 3: <b>admin_p3</b>, <b>gerente_p3</b>, <b>vendedor_p3</b>, <b>bodega_p3</b>, <b>auditor_p3</b>. Clave: <b>secret123</b></p>
        ${state.message ? `<p class="status ${state.message.type}">${state.message.text}</p>` : ""}
        <label>Usuario <input name="username" value="admin_p3" required /></label>
        <label>Contrasena <input name="password" type="password" value="secret123" required /></label>
        <button>Entrar</button>
      </form>
    </section>
  `;
  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const data = Object.fromEntries(new FormData(event.target));
      state.user = await api("/auth/login", { method: "POST", body: JSON.stringify(data) });
      state.message = null;
      ensureAllowedTab();
      await loadBaseData();
      await loadReports();
      render();
    } catch (error) {
      setMessage(error.message, "error");
    }
  });
}

function renderTable(rows) {
  if (!rows || rows.length === 0) return "<p class='muted'>Sin datos para mostrar.</p>";
  const headers = Object.keys(rows[0]);
  return `
    <div class="table-wrap">
      <table>
        <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>
          ${rows.map((row) => `<tr>${headers.map((h) => `<td>${row[h] ?? ""}</td>`).join("")}</tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function categoryOptions(selected) {
  return state.catalogs.categorias.map((c) => `<option value="${c.id_categoria}" ${Number(selected) === c.id_categoria ? "selected" : ""}>${c.nombre}</option>`).join("");
}

function providerOptions(selected) {
  return state.catalogs.proveedores.map((p) => `<option value="${p.id_proveedor}" ${Number(selected) === p.id_proveedor ? "selected" : ""}>${p.nombre}</option>`).join("");
}

function renderProducts() {
  const product = state.editingProduct || {};
  const role = permissions();
  const canWrite = Boolean(role.productWrite);
  return `
    ${canWrite ? `
      <section class="panel">
        <div class="panel-header">
          <h2>Productos</h2>
          <button class="secondary" id="newProduct">Nuevo producto</button>
        </div>
        <div class="panel-body">
          <form id="productForm" class="grid">
            <input type="hidden" name="id_producto" value="${product.id_producto || ""}" />
            <label>Nombre <input name="nombre" required value="${product.nombre || ""}" /></label>
            <label>Descripcion <input name="descripcion" value="${product.descripcion || ""}" /></label>
            <label>Precio compra <input name="precio_compra" type="number" step="0.01" min="0" required value="${product.precio_compra || ""}" /></label>
            <label>Precio venta <input name="precio_venta" type="number" step="0.01" min="0" required value="${product.precio_venta || ""}" /></label>
            <label>Stock <input name="stock" type="number" min="0" required value="${product.stock ?? 0}" /></label>
            <label>Stock minimo <input name="stock_minimo" type="number" min="0" required value="${product.stock_minimo ?? 5}" /></label>
            <label>Categoria <select name="id_categoria" required>${categoryOptions(product.id_categoria)}</select></label>
            <label>Proveedor <select name="id_proveedor" required>${providerOptions(product.id_proveedor)}</select></label>
            <label>Activo <select name="activo"><option value="true">Si</option><option value="false" ${product.activo === false ? "selected" : ""}>No</option></select></label>
            <div class="actions"><button>Guardar</button></div>
          </form>
        </div>
      </section>
    ` : ""}
    <section class="panel">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Producto</th><th>Categoria</th><th>Proveedor</th><th>Precio</th><th>Stock</th>${canWrite ? "<th>Acciones</th>" : ""}</tr></thead>
          <tbody>
            ${state.productos.map((p) => `
              <tr>
                <td>${p.id_producto}</td><td>${p.nombre}</td><td>${p.categoria}</td><td>${p.proveedor}</td>
                <td>${money(p.precio_venta)}</td><td>${p.stock}</td>
                ${canWrite ? `<td class="actions">
                  <button class="secondary" data-edit-product="${p.id_producto}">Editar</button>
                  <button class="danger" data-delete-product="${p.id_producto}">Desactivar</button>
                </td>` : ""}
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderClients() {
  const client = state.editingClient || {};
  const role = permissions();
  const canWrite = Boolean(role.clientWrite);
  const canDelete = Boolean(role.clientDelete);
  return `
    ${canWrite ? `
      <section class="panel">
        <div class="panel-header">
          <h2>Clientes</h2>
          <button class="secondary" id="newClient">Nuevo cliente</button>
        </div>
        <div class="panel-body">
          <form id="clientForm" class="grid">
            <input type="hidden" name="id_cliente" value="${client.id_cliente || ""}" />
            <label>Nombre <input name="nombre" required value="${client.nombre || ""}" /></label>
            <label>Apellido <input name="apellido" required value="${client.apellido || ""}" /></label>
            <label>NIT <input name="nit" value="${client.nit || ""}" /></label>
            <label>Email <input name="email" type="email" value="${client.email || ""}" /></label>
            <label>Telefono <input name="telefono" value="${client.telefono || ""}" /></label>
            <div class="actions"><button>Guardar</button></div>
          </form>
        </div>
      </section>
    ` : ""}
    <section class="panel">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Nombre</th><th>NIT</th><th>Email</th><th>Telefono</th>${canWrite || canDelete ? "<th>Acciones</th>" : ""}</tr></thead>
          <tbody>
            ${state.clientes.map((c) => `
              <tr>
                <td>${c.id_cliente}</td><td>${c.nombre} ${c.apellido}</td><td>${c.nit || ""}</td>
                <td>${c.email || ""}</td><td>${c.telefono || ""}</td>
                ${canWrite || canDelete ? `<td class="actions">
                  ${canWrite ? `<button class="secondary" data-edit-client="${c.id_cliente}">Editar</button>` : ""}
                  ${canDelete ? `<button class="danger" data-delete-client="${c.id_cliente}">Eliminar</button>` : ""}
                </td>` : ""}
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderSale() {
  return `
    <section class="panel">
      <div class="panel-header"><h2>Nueva venta</h2></div>
      <div class="panel-body">
        <form id="saleForm" class="grid">
          <label>Cliente
            <select name="id_cliente">
              <option value="">Consumidor final</option>
              ${state.clientes.map((c) => `<option value="${c.id_cliente}">${c.nombre} ${c.apellido}</option>`).join("")}
            </select>
          </label>
          <label>Empleado
            <select name="id_empleado" required>
              ${state.catalogs.empleados.map((e) => `<option value="${e.id_empleado}">${e.nombre}</option>`).join("")}
            </select>
          </label>
          <label>Metodo de pago
            <select name="metodo_pago"><option>efectivo</option><option>tarjeta</option><option>transferencia</option></select>
          </label>
          <label>Producto
            <select name="id_producto" required>
              ${state.productos.filter((p) => p.activo).map((p) => `<option value="${p.id_producto}">${p.nombre} - stock ${p.stock}</option>`).join("")}
            </select>
          </label>
          <label>Cantidad <input name="cantidad" type="number" min="1" value="1" required /></label>
          <div class="actions"><button>Registrar venta</button></div>
        </form>
      </div>
    </section>
  `;
}

function renderReports() {
  const role = permissions();
  const allowedReports = REPORTS.filter(([name]) => role.reports?.includes(name));
  return `
    <section class="panel">
      <div class="panel-header">
        <h2>Reportes SQL</h2>
        ${role.exportSales ? `<a href="${API}/reports/sales-summary.csv"><button>Exportar ventas CSV</button></a>` : ""}
      </div>
      <div class="panel-body">
        ${allowedReports.map(([name, title]) => `<h3 class="report-title">${title}</h3>${renderTable(state.reports[name])}`).join("")}
      </div>
    </section>
  `;
}

function activeContent() {
  if (state.tab === "productos") return renderProducts();
  if (state.tab === "clientes") return renderClients();
  if (state.tab === "ventas") return renderSale();
  return renderReports();
}

function renderApp() {
  ensureAllowedTab();
  const role = permissions();
  const lowStock = state.productos.filter((p) => Number(p.stock) <= Number(p.stock_minimo)).length;
  const activeProducts = state.productos.filter((p) => p.activo).length;
  const salesShown = state.reports["sales-summary"]?.length || 0;
  $("#app").innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand-wrap">
          <div class="brand"><span class="mark">D</span>Bodega Diego</div>
          <div class="user-line">${state.user.nombre} ${state.user.apellido} - ${ROLE_LABELS[state.user.rol] || state.user.rol}</div>
        </div>
        <button class="secondary" id="logout">Salir</button>
      </header>
      <section class="content">
        <div class="dashboard-strip">
          <article class="metric"><span>Productos activos</span><strong>${activeProducts}</strong></article>
          <article class="metric"><span>Clientes</span><strong>${state.clientes.length}</strong></article>
          <article class="metric"><span>Stock bajo</span><strong>${lowStock}</strong></article>
          <article class="metric"><span>Ventas en reporte</span><strong>${salesShown}</strong></article>
        </div>
        <nav class="tabs">
          ${role.tabs.map((tab) => `<button class="${state.tab === tab ? "active" : ""}" data-tab="${tab}">${tab}</button>`).join("")}
        </nav>
        ${state.message ? `<p class="status ${state.message.type}">${state.message.text}</p>` : ""}
        ${activeContent()}
      </section>
    </div>
  `;
  bindEvents();
}

function bindEvents() {
  $("#logout").addEventListener("click", async () => {
    await api("/auth/logout", { method: "POST" });
    state.user = null;
    render();
  });

  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      state.message = null;
      render();
    });
  });

  $("#productForm")?.addEventListener("submit", saveProduct);
  $("#clientForm")?.addEventListener("submit", saveClient);
  $("#saleForm")?.addEventListener("submit", saveSale);
  $("#newProduct")?.addEventListener("click", () => { state.editingProduct = null; render(); });
  $("#newClient")?.addEventListener("click", () => { state.editingClient = null; render(); });

  document.querySelectorAll("[data-edit-product]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingProduct = state.productos.find((p) => p.id_producto === Number(button.dataset.editProduct));
      render();
    });
  });

  document.querySelectorAll("[data-delete-product]").forEach((button) => {
    button.addEventListener("click", async () => {
      await api(`/productos/${button.dataset.deleteProduct}`, { method: "DELETE" });
      await loadBaseData();
      setMessage("Producto desactivado.");
    });
  });

  document.querySelectorAll("[data-edit-client]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingClient = state.clientes.find((c) => c.id_cliente === Number(button.dataset.editClient));
      render();
    });
  });

  document.querySelectorAll("[data-delete-client]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api(`/clientes/${button.dataset.deleteClient}`, { method: "DELETE" });
        await loadBaseData();
        setMessage("Cliente eliminado.");
      } catch (error) {
        setMessage(error.message, "error");
      }
    });
  });
}

async function saveProduct(event) {
  event.preventDefault();
  try {
    const data = Object.fromEntries(new FormData(event.target));
    data.precio_compra = Number(data.precio_compra);
    data.precio_venta = Number(data.precio_venta);
    data.stock = Number(data.stock);
    data.stock_minimo = Number(data.stock_minimo);
    data.id_categoria = Number(data.id_categoria);
    data.id_proveedor = Number(data.id_proveedor);
    data.activo = data.activo === "true";
    const path = data.id_producto ? `/productos/${data.id_producto}` : "/productos";
    await api(path, { method: data.id_producto ? "PUT" : "POST", body: JSON.stringify(data) });
    state.editingProduct = null;
    await loadBaseData();
    setMessage("Producto guardado.");
  } catch (error) {
    setMessage(error.message, "error");
  }
}

async function saveClient(event) {
  event.preventDefault();
  try {
    const data = Object.fromEntries(new FormData(event.target));
    const path = data.id_cliente ? `/clientes/${data.id_cliente}` : "/clientes";
    await api(path, { method: data.id_cliente ? "PUT" : "POST", body: JSON.stringify(data) });
    state.editingClient = null;
    await loadBaseData();
    setMessage("Cliente guardado.");
  } catch (error) {
    setMessage(error.message, "error");
  }
}

async function saveSale(event) {
  event.preventDefault();
  try {
    const form = Object.fromEntries(new FormData(event.target));
    await api("/ventas", {
      method: "POST",
      body: JSON.stringify({
        id_cliente: form.id_cliente || null,
        id_empleado: Number(form.id_empleado),
        metodo_pago: form.metodo_pago,
        detalles: [{ id_producto: Number(form.id_producto), cantidad: Number(form.cantidad) }],
      }),
    });
    await loadBaseData();
    await loadReports();
    setMessage("Venta registrada con transaccion y stock actualizado.");
  } catch (error) {
    setMessage(error.message, "error");
  }
}

function render() {
  if (!state.user) renderLogin();
  else renderApp();
}

boot();
