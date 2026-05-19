-- Sistema de Inventario y Ventas
-- CC3088 Bases de Datos 1 | Ciclo 1, 2026
-- Script: 01_schema.sql


-- 1. Limpieza

DROP VIEW IF EXISTS vista_resumen_ventas;
DROP VIEW IF EXISTS vista_stock_bajo;

DROP TABLE IF EXISTS detalle_venta  CASCADE;
DROP TABLE IF EXISTS venta           CASCADE;
DROP TABLE IF EXISTS usuario         CASCADE;
DROP TABLE IF EXISTS empleado        CASCADE;
DROP TABLE IF EXISTS cliente         CASCADE;
DROP TABLE IF EXISTS producto        CASCADE;
DROP TABLE IF EXISTS proveedor       CASCADE;
DROP TABLE IF EXISTS categoria       CASCADE;


-- 2. Creación de tablas

CREATE TABLE categoria (
    id_categoria  SERIAL          PRIMARY KEY,
    nombre        VARCHAR(50)     NOT NULL UNIQUE,
    descripcion   TEXT
);

CREATE TABLE proveedor (
    id_proveedor  SERIAL          PRIMARY KEY,
    nombre        VARCHAR(100)    NOT NULL,
    nit           VARCHAR(20)     UNIQUE,
    telefono      VARCHAR(20),
    email         VARCHAR(100),
    direccion     TEXT,
    activo        BOOLEAN         NOT NULL DEFAULT TRUE
);

CREATE TABLE producto (
    id_producto      SERIAL           PRIMARY KEY,
    nombre           VARCHAR(100)     NOT NULL,
    descripcion      TEXT,
    precio_compra    NUMERIC(10,2)    NOT NULL CHECK (precio_compra  >= 0),
    precio_venta     NUMERIC(10,2)    NOT NULL CHECK (precio_venta   >= 0),
    stock            INTEGER          NOT NULL DEFAULT 0 CHECK (stock >= 0),
    stock_minimo     INTEGER                   DEFAULT 5  CHECK (stock_minimo >= 0),
    id_categoria     INTEGER          NOT NULL
                         REFERENCES categoria(id_categoria)
                         ON UPDATE CASCADE ON DELETE RESTRICT,
    id_proveedor     INTEGER          NOT NULL
                         REFERENCES proveedor(id_proveedor)
                         ON UPDATE CASCADE ON DELETE RESTRICT,
    activo           BOOLEAN          NOT NULL DEFAULT TRUE,
    fecha_creacion   TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cliente (
    id_cliente      SERIAL          PRIMARY KEY,
    nombre          VARCHAR(50)     NOT NULL,
    apellido        VARCHAR(50)     NOT NULL,
    nit             VARCHAR(20)     UNIQUE,
    email           VARCHAR(100),
    telefono        VARCHAR(20),
    fecha_registro  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE empleado (
    id_empleado         SERIAL          PRIMARY KEY,
    nombre              VARCHAR(50)     NOT NULL,
    apellido            VARCHAR(50)     NOT NULL,
    dpi                 VARCHAR(20)     UNIQUE,
    puesto              VARCHAR(50),
    telefono            VARCHAR(20),
    email               VARCHAR(100),
    fecha_contratacion  DATE,
    activo              BOOLEAN         NOT NULL DEFAULT TRUE
);

CREATE TABLE usuario (
    id_usuario     SERIAL          PRIMARY KEY,
    username       VARCHAR(50)     NOT NULL UNIQUE,
    password_hash  VARCHAR(255)    NOT NULL,
    rol            VARCHAR(20)     NOT NULL
                       CHECK (rol IN ('rol_admin', 'rol_gerente', 'rol_vendedor', 'rol_bodega', 'rol_auditor')),
    id_empleado    INTEGER         NOT NULL UNIQUE
                       REFERENCES empleado(id_empleado)
                       ON UPDATE CASCADE ON DELETE RESTRICT,
    activo         BOOLEAN         NOT NULL DEFAULT TRUE
);

CREATE TABLE venta (
    id_venta      SERIAL           PRIMARY KEY,
    fecha         TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total         NUMERIC(12,2)    NOT NULL CHECK (total >= 0),
    metodo_pago   VARCHAR(20)
                      CHECK (metodo_pago IN ('efectivo', 'tarjeta', 'transferencia')),
    estado        VARCHAR(20)      NOT NULL DEFAULT 'completada'
                      CHECK (estado IN ('completada', 'anulada')),
    id_cliente    INTEGER
                      REFERENCES cliente(id_cliente)
                      ON UPDATE CASCADE ON DELETE RESTRICT,
    id_empleado   INTEGER          NOT NULL
                      REFERENCES empleado(id_empleado)
                      ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE detalle_venta (
    id_detalle       SERIAL           PRIMARY KEY,
    id_venta         INTEGER          NOT NULL
                         REFERENCES venta(id_venta)
                         ON UPDATE CASCADE ON DELETE CASCADE,
    id_producto      INTEGER          NOT NULL
                         REFERENCES producto(id_producto)
                         ON UPDATE CASCADE ON DELETE RESTRICT,
    cantidad         INTEGER          NOT NULL CHECK (cantidad        > 0),
    precio_unitario  NUMERIC(10,2)    NOT NULL CHECK (precio_unitario >= 0),
    subtotal         NUMERIC(12,2)    NOT NULL CHECK (subtotal        >= 0),

    CONSTRAINT uq_detalle_venta_producto UNIQUE (id_venta, id_producto)
);


-- 3. Índices

CREATE INDEX idx_producto_categoria  ON producto      (id_categoria);
CREATE INDEX idx_producto_proveedor  ON producto      (id_proveedor);
CREATE INDEX idx_venta_fecha         ON venta         (fecha);
CREATE INDEX idx_venta_empleado      ON venta         (id_empleado);
CREATE INDEX idx_venta_cliente       ON venta         (id_cliente);
CREATE INDEX idx_detalle_producto    ON detalle_venta (id_producto);


-- 4. Vistas

CREATE VIEW vista_resumen_ventas AS
SELECT
    v.id_venta,
    v.fecha,
    v.estado,
    v.metodo_pago,
    v.total                                  AS total_venta,
    c.id_cliente,
    c.nombre  || ' ' || c.apellido           AS cliente,
    c.nit                                    AS nit_cliente,
    e.id_empleado,
    e.nombre  || ' ' || e.apellido           AS empleado,
    COUNT(dv.id_detalle)                     AS lineas_detalle,
    SUM(dv.cantidad)                         AS unidades_vendidas
FROM venta             v
LEFT  JOIN cliente       c  ON c.id_cliente  = v.id_cliente
INNER JOIN empleado      e  ON e.id_empleado = v.id_empleado
LEFT  JOIN detalle_venta dv ON dv.id_venta   = v.id_venta
GROUP BY
    v.id_venta, v.fecha, v.estado, v.metodo_pago, v.total,
    c.id_cliente, c.nombre, c.apellido, c.nit,
    e.id_empleado, e.nombre, e.apellido;

CREATE VIEW vista_stock_bajo AS
SELECT
    p.id_producto,
    p.nombre                           AS producto,
    cat.nombre                         AS categoria,
    prov.nombre                        AS proveedor,
    p.stock                            AS stock_actual,
    p.stock_minimo,
    (p.stock_minimo - p.stock)         AS unidades_faltantes,
    p.precio_compra
FROM producto   p
INNER JOIN categoria cat   ON cat.id_categoria  = p.id_categoria
INNER JOIN proveedor  prov ON prov.id_proveedor = p.id_proveedor
WHERE p.stock < p.stock_minimo
  AND p.activo = TRUE
ORDER BY unidades_faltantes DESC;
