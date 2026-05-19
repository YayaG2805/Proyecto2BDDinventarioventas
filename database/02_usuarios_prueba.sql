-- Usuarios de prueba para Proyecto 3.
-- Clave para todos: secret123

INSERT INTO empleado (nombre, apellido, dpi, puesto, telefono, email, fecha_contratacion)
VALUES
('Admin', 'Proyecto3', '30000000000026', 'Administrador', '5400-0026', 'admin.p3@tienda.gt', CURRENT_DATE),
('Gerente', 'Proyecto3', '30000000000027', 'Gerente', '5400-0027', 'gerente.p3@tienda.gt', CURRENT_DATE),
('Vendedor', 'Proyecto3', '30000000000028', 'Vendedor', '5400-0028', 'vendedor.p3@tienda.gt', CURRENT_DATE),
('Bodega', 'Proyecto3', '30000000000029', 'Encargado de bodega', '5400-0029', 'bodega.p3@tienda.gt', CURRENT_DATE),
('Auditor', 'Proyecto3', '30000000000030', 'Auditor', '5400-0030', 'auditor.p3@tienda.gt', CURRENT_DATE);

INSERT INTO usuario (username, password_hash, rol, id_empleado)
VALUES
('admin_p3', '5d7845ac6ee7cfffafc5fe5f35cf666d', 'rol_admin', 26),
('gerente_p3', '5d7845ac6ee7cfffafc5fe5f35cf666d', 'rol_gerente', 27),
('vendedor_p3', '5d7845ac6ee7cfffafc5fe5f35cf666d', 'rol_vendedor', 28),
('bodega_p3', '5d7845ac6ee7cfffafc5fe5f35cf666d', 'rol_bodega', 29),
('auditor_p3', '5d7845ac6ee7cfffafc5fe5f35cf666d', 'rol_auditor', 30);
