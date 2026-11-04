-- Aplicar una sola vez, primero en una base independiente.
-- Solo añade trazabilidad e idempotencia. No modifica asistencias históricas.
CREATE TABLE operaciones_qr (
    operacion_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    usuario_id INT NOT NULL,
    codigo_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    capturado_en DATETIME(3) NOT NULL,
    recibido_en DATETIME(3) NOT NULL,
    asistencia_id INT NOT NULL,
    resultado_json TEXT NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (asistencia_id) REFERENCES asistencias(id),
    INDEX operaciones_qr_recepcion (recibido_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
