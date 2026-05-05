# Proyecto 2 - Sistema de Inventario y Ventas

Aplicacion web individual para **CC3088 - Bases de Datos 1**. Incluye base de datos PostgreSQL, backend Express con SQL explicito, frontend web, datos de prueba y despliegue con Docker.

## Requisitos

- Docker Desktop
- Docker Compose

## Levantar desde cero

1. Copiar variables de entorno:

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

2. Iniciar todo el proyecto:

```bash
docker compose up --build
```

3. Abrir la aplicacion:

- Frontend: http://localhost:5173
- Backend health check: http://localhost:3000/api/health

Credenciales de prueba:

- Usuario: `admin1`
- Contrasena: `secret123`

Las credenciales de base de datos requeridas para calificacion son:

- Usuario PostgreSQL: `proy2`
- Contrasena PostgreSQL: `secret`

## Funcionalidades implementadas

- Login/logout con sesion.
- CRUD de productos.
- CRUD de clientes.
- Registro de ventas con transaccion explicita `BEGIN`, `COMMIT` y `ROLLBACK`.
- Descuento de stock al vender.
- Manejo visible de errores en la interfaz.
- Reportes visibles en la UI alimentados por SQL del backend.
- Exportacion CSV del reporte de ventas.
- Docker Compose con base de datos, backend y frontend.

## Cobertura de rubrica

### Diseno de base de datos

- Diagrama ER y modelo relacional incluidos en `docs/`.
- DDL completo en `database/01_schema.sql`.
- Datos de prueba con 25 registros por tabla en `database/02_seed.sql`.
- Indices explicitos sobre producto, venta y detalle.
- Vistas `vista_resumen_ventas` y `vista_stock_bajo`.

### SQL visible desde la aplicacion

Los reportes de la pestana **Reportes SQL** ejecutan consultas reales desde el backend:

- `vista_resumen_ventas`: usa una VIEW para alimentar la UI.
- `vista_stock_bajo`: usa una VIEW para inventario bajo.
- `top-products`: usa JOIN entre varias tablas, `GROUP BY`, `HAVING` y agregaciones.
- `customer-spend`: usa subquery con promedio de ventas.
- `reorder`: usa CTE `WITH`, subquery `IN` y JOIN.

### Aplicacion web

- Productos: crear, listar, editar y desactivar.
- Clientes: crear, listar, editar y eliminar.
- Ventas: crea una venta y actualiza inventario dentro de una transaccion.
- Reportes: ventas, stock bajo, productos mas vendidos, clientes sobre promedio y sugerencia de compra.

## Estructura

```text
Proyecto2BDDinventarioventas/
|-- backend/
|   |-- Dockerfile
|   |-- package.json
|   `-- src/
|       |-- db.js
|       `-- server.js
|-- database/
|   |-- 01_schema.sql
|   `-- 02_seed.sql
|-- docs/
|   |-- Proyecto2BDD.pdf
|   |-- der.drawio.png
|   `-- modelo_relacional.png
|-- frontend/
|   |-- Dockerfile
|   |-- nginx.conf
|   `-- src/
|       |-- app.js
|       |-- index.html
|       `-- styles.css
|-- docker-compose.yml
|-- .env.example
`-- README.md
```

## Reiniciar la base de datos

Si se desea recrear la base con los datos iniciales:

```bash
docker compose down -v
docker compose up --build
```
