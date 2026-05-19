-- Datos de prueba realistas: al menos 25 registros por tabla.
-- Clave para todos los usuarios: secret123

INSERT INTO categoria (nombre, descripcion) VALUES
('Abarrotes', 'Productos de consumo diario'),
('Bebidas', 'Bebidas frias y calientes'),
('Limpieza', 'Articulos para limpieza del hogar'),
('Higiene personal', 'Productos de cuidado personal'),
('Lacteos', 'Leche, queso y derivados'),
('Panaderia', 'Pan empacado y reposteria'),
('Carnes frias', 'Embutidos y carnes procesadas'),
('Granos basicos', 'Frijol, arroz y maiz'),
('Enlatados', 'Conservas y alimentos enlatados'),
('Snacks', 'Botanas y golosinas'),
('Congelados', 'Alimentos congelados'),
('Mascotas', 'Alimentos y accesorios para mascotas'),
('Bebes', 'Panal, alimentos y accesorios'),
('Papeleria', 'Utiles escolares y oficina'),
('Ferreteria', 'Herramientas pequenas'),
('Electronicos', 'Accesorios electronicos'),
('Ropa basica', 'Prendas de uso diario'),
('Calzado', 'Zapatos y sandalias'),
('Frutas', 'Frutas frescas'),
('Verduras', 'Verduras frescas'),
('Farmacia', 'Medicamentos de venta libre'),
('Cocina', 'Utensilios de cocina'),
('Jardin', 'Articulos de jardin'),
('Automotriz', 'Accesorios para vehiculo'),
('Temporada', 'Productos de temporada');

INSERT INTO proveedor (nombre, nit, telefono, email, direccion) VALUES
('Distribuidora Aurora', '1000001-1', '2201-1001', 'ventas1@proveedores.gt', 'Zona 1, Guatemala'),
('Comercial La Ceiba', '1000002-2', '2201-1002', 'ventas2@proveedores.gt', 'Zona 2, Guatemala'),
('Mayoreo Central', '1000003-3', '2201-1003', 'ventas3@proveedores.gt', 'Zona 3, Guatemala'),
('Alimentos del Valle', '1000004-4', '2201-1004', 'ventas4@proveedores.gt', 'Zona 4, Guatemala'),
('Lacteos San Jose', '1000005-5', '2201-1005', 'ventas5@proveedores.gt', 'Zona 5, Guatemala'),
('Panificadora Luna', '1000006-6', '2201-1006', 'ventas6@proveedores.gt', 'Zona 6, Guatemala'),
('Embutidos Norte', '1000007-7', '2201-1007', 'ventas7@proveedores.gt', 'Zona 7, Guatemala'),
('Granos Chapines', '1000008-8', '2201-1008', 'ventas8@proveedores.gt', 'Zona 8, Guatemala'),
('Conservas Pacifico', '1000009-9', '2201-1009', 'ventas9@proveedores.gt', 'Zona 9, Guatemala'),
('Botanas Express', '1000010-0', '2201-1010', 'ventas10@proveedores.gt', 'Zona 10, Guatemala'),
('Frio Total', '1000011-1', '2201-1011', 'ventas11@proveedores.gt', 'Zona 11, Guatemala'),
('Mascotas Maya', '1000012-2', '2201-1012', 'ventas12@proveedores.gt', 'Zona 12, Guatemala'),
('Bebe Feliz', '1000013-3', '2201-1013', 'ventas13@proveedores.gt', 'Zona 13, Guatemala'),
('Papelera Escolar', '1000014-4', '2201-1014', 'ventas14@proveedores.gt', 'Zona 14, Guatemala'),
('Ferre Hogar', '1000015-5', '2201-1015', 'ventas15@proveedores.gt', 'Zona 15, Guatemala'),
('Tecno Accesorios', '1000016-6', '2201-1016', 'ventas16@proveedores.gt', 'Zona 16, Guatemala'),
('Textiles Uno', '1000017-7', '2201-1017', 'ventas17@proveedores.gt', 'Zona 17, Guatemala'),
('Calzado Centro', '1000018-8', '2201-1018', 'ventas18@proveedores.gt', 'Zona 18, Guatemala'),
('Frutas del Sol', '1000019-9', '2201-1019', 'ventas19@proveedores.gt', 'Zona 19, Guatemala'),
('Verduras Frescas', '1000020-0', '2201-1020', 'ventas20@proveedores.gt', 'Zona 20, Guatemala'),
('Farmacia Popular', '1000021-1', '2201-1021', 'ventas21@proveedores.gt', 'Zona 21, Guatemala'),
('Cocina Practica', '1000022-2', '2201-1022', 'ventas22@proveedores.gt', 'Zona 22, Guatemala'),
('Jardin Verde', '1000023-3', '2201-1023', 'ventas23@proveedores.gt', 'Zona 23, Guatemala'),
('Auto Servicio GT', '1000024-4', '2201-1024', 'ventas24@proveedores.gt', 'Zona 24, Guatemala'),
('Temporadas Global', '1000025-5', '2201-1025', 'ventas25@proveedores.gt', 'Zona 25, Guatemala');

INSERT INTO producto (nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, id_categoria, id_proveedor)
SELECT
  productos.nombre,
  productos.descripcion,
  productos.precio_compra,
  productos.precio_venta,
  productos.stock,
  productos.stock_minimo,
  gs,
  gs
FROM generate_series(1, 25) gs
JOIN (VALUES
(1,'Arroz premium 1kg','Bolsa de arroz blanco',6.75,9.50,60,12),
(2,'Cafe molido 400g','Cafe tostado nacional',18.00,25.00,40,8),
(3,'Detergente polvo 1kg','Detergente multiuso',14.25,20.00,18,10),
(4,'Shampoo herbal','Botella 750ml',19.50,29.00,16,8),
(5,'Leche entera 1L','Caja larga vida',7.25,10.50,30,10),
(6,'Pan sandwich','Paquete familiar',12.00,18.00,25,10),
(7,'Jamon de pavo','Empaque 250g',16.00,24.50,8,10),
(8,'Frijol negro 1kg','Grano seleccionado',8.25,12.00,55,15),
(9,'Atun en agua','Lata 140g',7.50,11.50,34,12),
(10,'Papas fritas','Bolsa 150g',5.50,9.00,45,12),
(11,'Pizza congelada','Unidad familiar',27.00,39.00,6,8),
(12,'Concentrado perro','Bolsa 2kg',32.00,47.00,14,8),
(13,'Panal etapa 3','Paquete 30 unidades',56.00,75.00,11,6),
(14,'Cuaderno universitario','100 hojas',8.00,13.00,70,20),
(15,'Destornillador cruz','Mango plastico',12.00,19.00,9,10),
(16,'Cable USB C','1 metro',10.00,18.00,20,10),
(17,'Playera blanca','Algodon talla M',22.00,35.00,13,8),
(18,'Sandalias negras','Par talla 40',30.00,48.00,7,8),
(19,'Manzana roja','Libra fresca',5.00,8.00,28,15),
(20,'Tomate manzano','Libra fresca',4.00,7.00,24,15),
(21,'Acetaminofen','Caja 20 tabletas',9.00,15.00,5,10),
(22,'Sarten antiadherente','Unidad mediana',45.00,68.00,10,5),
(23,'Tierra abonada','Bolsa 5lb',11.00,17.00,4,8),
(24,'Aceite motor 1L','Multigrado',34.00,52.00,12,6),
(25,'Luces navidenas','Serie LED',26.00,42.00,3,8)
) AS productos(id, nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo)
ON productos.id = gs;

INSERT INTO cliente (nombre, apellido, nit, email, telefono)
SELECT
  nombres.nombre,
  apellidos.apellido,
  'CF-' || gs,
  lower(nombres.nombre || '.' || apellidos.apellido || gs || '@correo.gt'),
  '5300-' || lpad(gs::text, 4, '0')
FROM generate_series(1, 25) gs
JOIN (VALUES
(1,'Ana'),(2,'Luis'),(3,'Maria'),(4,'Carlos'),(5,'Sofia'),(6,'Diego'),(7,'Lucia'),(8,'Jorge'),(9,'Elena'),(10,'Pablo'),
(11,'Rosa'),(12,'Mario'),(13,'Claudia'),(14,'Fernando'),(15,'Gabriela'),(16,'Hector'),(17,'Isabel'),(18,'Raul'),(19,'Paola'),(20,'Andres'),
(21,'Valeria'),(22,'Oscar'),(23,'Marta'),(24,'Ricardo'),(25,'Daniela')
) AS nombres(id, nombre) ON nombres.id = gs
JOIN (VALUES
(1,'Lopez'),(2,'Garcia'),(3,'Perez'),(4,'Ramirez'),(5,'Hernandez'),(6,'Castillo'),(7,'Mendez'),(8,'Vasquez'),(9,'Morales'),(10,'Reyes'),
(11,'Ortiz'),(12,'Cruz'),(13,'Aguilar'),(14,'Flores'),(15,'Santos'),(16,'Rojas'),(17,'Mejia'),(18,'Juarez'),(19,'Pineda'),(20,'Alvarez'),
(21,'Fuentes'),(22,'Barrios'),(23,'Marroquin'),(24,'Escobar'),(25,'Cabrera')
) AS apellidos(id, apellido) ON apellidos.id = gs;

INSERT INTO empleado (nombre, apellido, dpi, puesto, telefono, email, fecha_contratacion)
SELECT
  'Empleado' || gs,
  'Tienda' || gs,
  '300000000000' || lpad(gs::text, 2, '0'),
  CASE WHEN gs = 1 THEN 'Administrador' WHEN gs % 3 = 0 THEN 'Supervisor' ELSE 'Cajero' END,
  '5400-' || lpad(gs::text, 4, '0'),
  'empleado' || gs || '@tienda.gt',
  CURRENT_DATE - (gs * INTERVAL '18 days')
FROM generate_series(1, 25) gs;

INSERT INTO usuario (username, password_hash, rol, id_empleado)
SELECT
  CASE WHEN gs = 1 THEN 'admin1' ELSE 'cajero' || gs END,
  '5d7845ac6ee7cfffafc5fe5f35cf666d',
  CASE WHEN gs = 1 THEN 'rol_admin' ELSE 'rol_vendedor' END,
  gs
FROM generate_series(1, 25) gs;

INSERT INTO venta (fecha, total, metodo_pago, estado, id_cliente, id_empleado)
SELECT
  CURRENT_TIMESTAMP - (gs * INTERVAL '1 day'),
  ROUND(((p.precio_venta * ((gs % 4) + 1))::numeric), 2),
  CASE gs % 3 WHEN 0 THEN 'efectivo' WHEN 1 THEN 'tarjeta' ELSE 'transferencia' END,
  'completada',
  gs,
  ((gs - 1) % 25) + 1
FROM generate_series(1, 25) gs
JOIN producto p ON p.id_producto = gs;

INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT
  gs,
  gs,
  ((gs % 4) + 1),
  p.precio_venta,
  ROUND((p.precio_venta * ((gs % 4) + 1))::numeric, 2)
FROM generate_series(1, 25) gs
JOIN producto p ON p.id_producto = gs;
