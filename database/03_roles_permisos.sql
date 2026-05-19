-- Proyecto 3 - Roles reales del DBMS y permisos granulares.
-- Este script se ejecuta despues del esquema y datos porque Docker procesa los
-- archivos SQL alfabeticamente.

CREATE ROLE rol_admin;
CREATE ROLE rol_gerente;
CREATE ROLE rol_vendedor;
CREATE ROLE rol_bodega;
CREATE ROLE rol_auditor;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO rol_admin, rol_gerente, rol_vendedor, rol_bodega, rol_auditor;

-- Administrador: control completo de tablas, vistas y secuencias.
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rol_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rol_admin;

-- Gerente: lectura general, mantenimiento de clientes y reportes.
GRANT SELECT ON
  categoria, proveedor, producto, cliente, empleado, usuario,
  venta, detalle_venta, vista_resumen_ventas, vista_stock_bajo
TO rol_gerente;
GRANT INSERT, UPDATE ON cliente TO rol_gerente;
GRANT USAGE, SELECT ON SEQUENCE cliente_id_cliente_seq TO rol_gerente;
REVOKE DELETE ON cliente FROM rol_gerente;

-- Vendedor: consulta catalogo, mantiene clientes y registra ventas.
GRANT SELECT ON categoria, producto, cliente, empleado TO rol_vendedor;
GRANT INSERT, UPDATE ON cliente TO rol_vendedor;
GRANT INSERT ON venta, detalle_venta TO rol_vendedor;
GRANT UPDATE (stock) ON producto TO rol_vendedor;
GRANT USAGE, SELECT ON SEQUENCE cliente_id_cliente_seq, venta_id_venta_seq, detalle_venta_id_detalle_seq TO rol_vendedor;
REVOKE DELETE ON cliente, producto, venta, detalle_venta FROM rol_vendedor;

-- Bodega: administra catalogo de inventario, proveedores y categorias.
GRANT SELECT ON categoria, proveedor, producto, vista_stock_bajo TO rol_bodega;
GRANT INSERT, UPDATE ON categoria, proveedor, producto TO rol_bodega;
GRANT USAGE, SELECT ON SEQUENCE categoria_id_categoria_seq, proveedor_id_proveedor_seq, producto_id_producto_seq TO rol_bodega;
REVOKE DELETE ON categoria, proveedor, producto FROM rol_bodega;

-- Auditor: solo lectura para revision.
GRANT SELECT ON
  categoria, proveedor, producto, cliente, empleado, usuario,
  venta, detalle_venta, vista_resumen_ventas, vista_stock_bajo
TO rol_auditor;
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM rol_auditor;

-- El usuario de conexion requerido puede hacer SET ROLE en pgAdmin4 para probar
-- cada perfil sin crear cuentas DBMS adicionales.
GRANT rol_admin, rol_gerente, rol_vendedor, rol_bodega, rol_auditor TO proy3;
