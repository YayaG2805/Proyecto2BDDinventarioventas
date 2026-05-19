# Proyecto 3 - Inventario y Ventas: Seguridad y roles

Extension del Proyecto 2 para **CC3088 - Bases de Datos 1**. Esta entrega implementa la parte I de la rubrica: roles reales en PostgreSQL, permisos granulares, usuarios de prueba, login/logout con sesion y proteccion de rutas/vistas por rol.

## Levantar el proyecto

Requisitos:

- Docker Desktop
- Docker Compose

Si ya levantaste el Proyecto 2 antes, recrea el volumen para que PostgreSQL ejecute los nuevos scripts:

```bash
docker compose down -v
docker compose up --build
```

Abrir:

- Frontend: http://localhost:5173
- Backend health check: http://localhost:3000/api/health

Credenciales obligatorias de PostgreSQL:

- Usuario: `proy3`
- Contrasena: `secret`
- Base de datos: `proyecto3_inventario`
- Host desde pgAdmin4: `localhost`
- Puerto desde pgAdmin4: `5433`

El contenedor usa PostgreSQL en `5432` internamente. El puerto externo queda en `5433` para evitar conflicto con instalaciones locales de PostgreSQL.

## Usuarios de prueba de la aplicacion

Todos usan la contrasena `secret123`.

| Usuario | Rol de aplicacion | Rol DBMS equivalente |
| --- | --- | --- |
| `admin_p3` | Administrador | `rol_admin` |
| `gerente_p3` | Gerente | `rol_gerente` |
| `vendedor_p3` | Vendedor | `rol_vendedor` |
| `bodega_p3` | Bodega | `rol_bodega` |
| `auditor_p3` | Auditor | `rol_auditor` |

Tambien se conserva `admin1 / secret123` del Proyecto 2, actualizado a `rol_admin`.

## Scripts SQL agregados

- `database/01_schema.sql`: tablas originales con `usuario.rol` actualizado a los cinco roles del Proyecto 3.
- `database/02_seed.sql`: datos del Proyecto 2 actualizados para usar roles nuevos.
- `database/02_usuarios_prueba.sql`: usuarios funcionales para cada rol.
- `database/03_roles_permisos.sql`: cinco roles creados con `CREATE ROLE`, `GRANT` y `REVOKE` por tabla y operacion.

El archivo de roles se llama `03_roles_permisos.sql` porque Docker ejecuta los `.sql` alfabeticamente y los permisos necesitan que las tablas ya existan.

## Matriz de roles y permisos

| Rol | Tablas/vistas accesibles | Operaciones permitidas |
| --- | --- | --- |
| `rol_admin` | Todas las tablas, vistas y secuencias | `SELECT`, `INSERT`, `UPDATE`, `DELETE` y uso de secuencias |
| `rol_gerente` | `categoria`, `proveedor`, `producto`, `cliente`, `empleado`, `usuario`, `venta`, `detalle_venta`, `vista_resumen_ventas`, `vista_stock_bajo` | `SELECT`; ademas `INSERT`, `UPDATE` en `cliente` |
| `rol_vendedor` | `categoria`, `producto`, `cliente`, `empleado`, `venta`, `detalle_venta` | `SELECT` en catalogo/clientes/empleados; `INSERT`, `UPDATE` en `cliente`; `INSERT` en `venta` y `detalle_venta`; `UPDATE (stock)` en `producto` |
| `rol_bodega` | `categoria`, `proveedor`, `producto`, `vista_stock_bajo` | `SELECT`, `INSERT`, `UPDATE` en catalogo de inventario; sin ventas ni clientes |
| `rol_auditor` | Todas las tablas y vistas principales | Solo `SELECT`; se revoca `INSERT`, `UPDATE`, `DELETE` |

## Rutas protegidas por rol

| Ruta | Roles permitidos |
| --- | --- |
| `POST /login`, `POST /api/auth/login` | Publica |
| `POST /logout`, `GET /me` | Sesion actual |
| `GET /api/productos` | Todos los roles autenticados |
| `POST/PUT/DELETE /api/productos` | `rol_admin`, `rol_bodega` |
| `GET /api/clientes` | `rol_admin`, `rol_gerente`, `rol_vendedor`, `rol_auditor` |
| `POST/PUT /api/clientes` | `rol_admin`, `rol_gerente`, `rol_vendedor` |
| `DELETE /api/clientes/:id` | `rol_admin` |
| `POST /api/ventas` | `rol_admin`, `rol_vendedor` |
| `GET /api/reports/*` | `rol_admin`, `rol_gerente`, `rol_auditor`; `low-stock` tambien permite `rol_bodega` |

La interfaz oculta pestanas, formularios y botones segun el rol autenticado.

## Queries para pgAdmin4

Ver que existen exactamente los cinco roles del proyecto:

```sql
SELECT rolname
FROM pg_roles
WHERE rolname IN ('rol_admin', 'rol_gerente', 'rol_vendedor', 'rol_bodega', 'rol_auditor')
ORDER BY rolname;
```

Ver permisos por tabla:

```sql
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('rol_admin', 'rol_gerente', 'rol_vendedor', 'rol_bodega', 'rol_auditor')
ORDER BY grantee, table_name, privilege_type;
```

Ver permisos de secuencias:

```sql
SELECT grantee, object_name AS sequence_name, privilege_type
FROM information_schema.role_usage_grants
WHERE object_schema = 'public'
  AND object_type = 'SEQUENCE'
  AND grantee IN ('rol_admin', 'rol_gerente', 'rol_vendedor', 'rol_bodega', 'rol_auditor')
ORDER BY grantee, sequence_name, privilege_type;
```

Probar permisos del auditor: debe permitir lectura y bloquear escritura.

```sql
SET ROLE rol_auditor;
SELECT * FROM producto LIMIT 5;
INSERT INTO categoria (nombre, descripcion) VALUES ('No permitido auditor', 'Debe fallar');
RESET ROLE;
```

Probar permisos de bodega: debe permitir producto y bloquear clientes.

```sql
SET ROLE rol_bodega;
UPDATE producto SET stock = stock + 1 WHERE id_producto = 1;
SELECT * FROM vista_stock_bajo;
SELECT * FROM cliente LIMIT 5;
RESET ROLE;
```

La ultima consulta de clientes debe fallar para `rol_bodega`.

Probar permisos de vendedor: debe registrar venta y no administrar productos completos.

```sql
SET ROLE rol_vendedor;
SELECT id_producto, nombre, stock FROM producto LIMIT 5;
UPDATE producto SET precio_venta = precio_venta + 1 WHERE id_producto = 1;
RESET ROLE;
```

El `UPDATE` de `precio_venta` debe fallar porque vendedor solo tiene `UPDATE (stock)` sobre `producto`.

## Pruebas de rutas con curl

Login como vendedor y guardar cookies:

```bash
curl -i -c cookies.txt -H "Content-Type: application/json" -d "{\"username\":\"vendedor_p3\",\"password\":\"secret123\"}" http://localhost:3000/login
```

Ruta permitida para vendedor:

```bash
curl -i -b cookies.txt http://localhost:3000/api/productos
```

Ruta bloqueada para vendedor:

```bash
curl -i -b cookies.txt -X POST -H "Content-Type: application/json" -d "{\"nombre\":\"Producto bloqueado\",\"descripcion\":\"Prueba\",\"precio_compra\":1,\"precio_venta\":2,\"stock\":1,\"stock_minimo\":1,\"id_categoria\":1,\"id_proveedor\":1}" http://localhost:3000/api/productos
```

Debe responder `403 No tiene permisos para esta accion.`

Logout:

```bash
curl -i -b cookies.txt -X POST http://localhost:3000/logout
```

## Capturas sugeridas para la entrega

- pgAdmin4 mostrando la consulta de los cinco roles.
- pgAdmin4 mostrando `role_table_grants` con permisos por tabla.
- pgAdmin4 mostrando una prueba permitida y una bloqueada con `SET ROLE`.
- Pantalla de login con los usuarios de prueba.
- UI con `admin_p3`: todas las pestanas visibles.
- UI con `vendedor_p3`: ventas visible, administracion de productos oculta.
- UI con `bodega_p3`: productos editable y clientes/ventas ocultos.
- UI con `auditor_p3`: solo reportes visibles.
- Terminal con `docker compose up --build` levantando los tres servicios.
- Terminal o Postman/curl con una ruta permitida `200` y una bloqueada `403`.

## Como demostrar la rubrica

1. **5 roles en DBMS**: abrir `database/03_roles_permisos.sql` y ejecutar la query de `pg_roles`.
2. **Permisos granulares**: mostrar `GRANT`/`REVOKE` en `database/03_roles_permisos.sql` y la query de `role_table_grants`.
3. **Esquema documentado**: usar la matriz de roles de este README.
4. **Login/logout con sesion**: probar `/login`, `/me` y `/logout`, o iniciar/cerrar sesion desde la UI.
5. **Usuario por rol**: mostrar `database/02_usuarios_prueba.sql` y entrar con cada usuario.
6. **Rutas protegidas**: probar con curl una ruta permitida y una bloqueada.
7. **Vistas/botones protegidos**: entrar con distintos usuarios y capturar que cambian las pestanas y botones disponibles.

## Estructura principal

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
|   |-- 02_seed.sql
|   |-- 02_usuarios_prueba.sql
|   `-- 03_roles_permisos.sql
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
