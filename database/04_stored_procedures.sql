-- Proyecto 3 - Stored Procedures
-- Todos los procedimientos son invocados desde el backend (server.js).
-- Archivo 04: se ejecuta despues del esquema, datos y roles (orden alfabetico Docker).

-- Limpieza previa para reejecutar el script sin errores
DROP PROCEDURE IF EXISTS sp_registrar_venta;
DROP PROCEDURE IF EXISTS sp_anular_venta;
DROP FUNCTION  IF EXISTS sp_crear_cliente;
DROP FUNCTION  IF EXISTS sp_desactivar_producto;
DROP FUNCTION  IF EXISTS sp_ajustar_stock;


-- =============================================================================
-- SP 1: sp_registrar_venta (PROCEDURE)
-- Registra una venta con transaccion EXPLICITA y ROLLBACK explicito.
-- NOTA: Los PROCEDURE con COMMIT/ROLLBACK no pueden tener bloque EXCEPTION
--       en PostgreSQL (el bloque EXCEPTION crea una sub-transaccion interna
--       que entra en conflicto con el COMMIT explicito). El manejo de errores
--       se hace con validaciones IF antes de operar.
-- Parametros INOUT: p_id_venta (retorna el ID creado), p_mensaje (resultado).
-- =============================================================================
CREATE PROCEDURE sp_registrar_venta(
    IN    p_id_cliente  INTEGER,
    IN    p_id_empleado INTEGER,
    IN    p_metodo_pago VARCHAR(20),
    IN    p_id_producto INTEGER,
    IN    p_cantidad    INTEGER,
    INOUT p_id_venta    INTEGER,
    INOUT p_mensaje     TEXT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_precio   NUMERIC(10,2);
    v_stock    INTEGER;
    v_subtotal NUMERIC(12,2);
BEGIN
    -- Validar empleado
    IF NOT EXISTS (
        SELECT 1 FROM empleado WHERE id_empleado = p_id_empleado AND activo = TRUE
    ) THEN
        p_id_venta := -3;
        p_mensaje  := 'Empleado no encontrado o inactivo';
        ROLLBACK;
        RETURN;
    END IF;

    -- Verificar producto y bloquear fila (evita race condition)
    SELECT precio_venta, stock
    INTO   v_precio, v_stock
    FROM   producto
    WHERE  id_producto = p_id_producto AND activo = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        p_id_venta := -1;
        p_mensaje  := 'Producto no encontrado o inactivo';
        ROLLBACK;
        RETURN;
    END IF;

    -- Validar stock suficiente
    IF v_stock < p_cantidad THEN
        p_id_venta := -2;
        p_mensaje  := 'Stock insuficiente. Disponible: ' || v_stock;
        ROLLBACK;
        RETURN;
    END IF;

    v_subtotal := v_precio * p_cantidad;

    -- Insertar venta
    INSERT INTO venta (total, metodo_pago, id_cliente, id_empleado)
    VALUES (v_subtotal, COALESCE(p_metodo_pago, 'efectivo'), p_id_cliente, p_id_empleado)
    RETURNING id_venta INTO p_id_venta;

    -- Insertar detalle
    INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
    VALUES (p_id_venta, p_id_producto, p_cantidad, v_precio, v_subtotal);

    -- Descontar stock
    UPDATE producto SET stock = stock - p_cantidad WHERE id_producto = p_id_producto;

    COMMIT;
    p_mensaje := 'Venta registrada correctamente. ID: ' || p_id_venta;
END;
$$;


-- =============================================================================
-- SP 2: sp_anular_venta (PROCEDURE)
-- Anula una venta y restaura el stock. Transaccion explicita con ROLLBACK.
-- Sin bloque EXCEPTION por la misma razon que sp_registrar_venta.
-- =============================================================================
CREATE PROCEDURE sp_anular_venta(
    IN    p_id_venta INTEGER,
    INOUT p_ok       INTEGER,
    INOUT p_mensaje  TEXT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_estado VARCHAR(20);
    v_rec    RECORD;
BEGIN
    -- Verificar que la venta exista y bloquear fila
    SELECT estado INTO v_estado
    FROM   venta
    WHERE  id_venta = p_id_venta
    FOR UPDATE;

    IF NOT FOUND THEN
        p_ok      := 0;
        p_mensaje := 'Venta no encontrada';
        ROLLBACK;
        RETURN;
    END IF;

    IF v_estado = 'anulada' THEN
        p_ok      := 0;
        p_mensaje := 'La venta ya esta anulada';
        ROLLBACK;
        RETURN;
    END IF;

    -- Restaurar stock de cada linea del detalle
    FOR v_rec IN
        SELECT id_producto, cantidad
        FROM   detalle_venta
        WHERE  id_venta = p_id_venta
    LOOP
        UPDATE producto
        SET    stock = stock + v_rec.cantidad
        WHERE  id_producto = v_rec.id_producto;
    END LOOP;

    -- Marcar la venta como anulada
    UPDATE venta SET estado = 'anulada' WHERE id_venta = p_id_venta;

    COMMIT;
    p_ok      := 1;
    p_mensaje := 'Venta anulada y stock restaurado correctamente';
END;
$$;


-- =============================================================================
-- SP 3: sp_crear_cliente (FUNCTION)
-- Crea un cliente y retorna el ID generado y un mensaje via TABLE.
-- FUNCTION (no PROCEDURE): usa transaccion implicita, por eso SI puede
-- tener bloque EXCEPTION para capturar NIT duplicado u otros errores.
-- Este SP satisface el criterio: "parametros de entrada/salida y manejo
-- de excepciones" de la rubrica.
-- =============================================================================
CREATE FUNCTION sp_crear_cliente(
    p_nombre   VARCHAR(50),
    p_apellido VARCHAR(50),
    p_nit      VARCHAR(20),
    p_email    VARCHAR(100),
    p_telefono VARCHAR(20)
)
RETURNS TABLE(p_id_cliente INTEGER, p_mensaje TEXT)
LANGUAGE plpgsql AS $$
DECLARE
    v_id INTEGER;
BEGIN
    INSERT INTO cliente (nombre, apellido, nit, email, telefono)
    VALUES (p_nombre, p_apellido, NULLIF(TRIM(p_nit), ''), p_email, p_telefono)
    RETURNING id_cliente INTO v_id;

    RETURN QUERY SELECT v_id, 'Cliente creado correctamente'::TEXT;

EXCEPTION
    WHEN unique_violation THEN
        RETURN QUERY SELECT -1::INTEGER, 'NIT ya registrado para otro cliente'::TEXT;
    WHEN OTHERS THEN
        RETURN QUERY SELECT -99::INTEGER, ('Error al crear cliente: ' || SQLERRM)::TEXT;
END;
$$;


-- =============================================================================
-- SP 4: sp_desactivar_producto (FUNCTION)
-- Soft-delete de producto con validacion. Tiene EXCEPTION para errores
-- inesperados de base de datos.
-- =============================================================================
CREATE FUNCTION sp_desactivar_producto(
    p_id_producto INTEGER
)
RETURNS TABLE(p_ok INTEGER, p_mensaje TEXT)
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM producto WHERE id_producto = p_id_producto) THEN
        RETURN QUERY SELECT 0::INTEGER, 'Producto no encontrado'::TEXT;
        RETURN;
    END IF;

    UPDATE producto SET activo = FALSE
    WHERE  id_producto = p_id_producto AND activo = TRUE;

    IF FOUND THEN
        RETURN QUERY SELECT 1::INTEGER, 'Producto desactivado correctamente'::TEXT;
    ELSE
        RETURN QUERY SELECT 0::INTEGER, 'El producto ya estaba inactivo'::TEXT;
    END IF;

EXCEPTION
    WHEN OTHERS THEN
        RETURN QUERY SELECT -1::INTEGER, ('Error al desactivar: ' || SQLERRM)::TEXT;
END;
$$;


-- =============================================================================
-- SP 5: sp_ajustar_stock (FUNCTION)
-- Ajusta el stock a una cantidad nueva. Retorna stock anterior, nuevo y
-- mensaje de auditoria. Tiene EXCEPTION para errores inesperados.
-- =============================================================================
CREATE FUNCTION sp_ajustar_stock(
    p_id_producto    INTEGER,
    p_cantidad_nueva INTEGER
)
RETURNS TABLE(p_stock_anterior INTEGER, p_stock_nuevo INTEGER, p_mensaje TEXT)
LANGUAGE plpgsql AS $$
DECLARE
    v_anterior INTEGER;
BEGIN
    IF p_cantidad_nueva < 0 THEN
        RETURN QUERY SELECT -1::INTEGER, -1::INTEGER, 'La cantidad no puede ser negativa'::TEXT;
        RETURN;
    END IF;

    SELECT stock INTO v_anterior
    FROM   producto
    WHERE  id_producto = p_id_producto AND activo = TRUE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT -1::INTEGER, -1::INTEGER, 'Producto no encontrado o inactivo'::TEXT;
        RETURN;
    END IF;

    UPDATE producto SET stock = p_cantidad_nueva WHERE id_producto = p_id_producto;

    RETURN QUERY SELECT
        v_anterior,
        p_cantidad_nueva,
        ('Stock ajustado de ' || v_anterior || ' a ' || p_cantidad_nueva)::TEXT;

EXCEPTION
    WHEN OTHERS THEN
        RETURN QUERY SELECT -1::INTEGER, -1::INTEGER, ('Error al ajustar stock: ' || SQLERRM)::TEXT;
END;
$$;
