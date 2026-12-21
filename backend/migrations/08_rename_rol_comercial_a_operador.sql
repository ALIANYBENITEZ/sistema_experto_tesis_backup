-- ============================================================================
-- 08_rename_rol_comercial_a_operador.sql
-- PostgreSQL: unifica el rol operativo con el nombre definido en la documentación.
-- Ejecutar una sola vez sobre la base de datos activa.
-- ============================================================================

BEGIN;

-- Convierte usuarios existentes sin modificar propietario ni administrador.
UPDATE usuarios
SET rol = 'operador'
WHERE rol = 'comercial';

-- Hace que los usuarios nuevos usen el rol canónico.
ALTER TABLE usuarios
    ALTER COLUMN rol SET DEFAULT 'operador';

COMMIT;
