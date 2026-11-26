-- Migración 001: integración automática por JSON.
-- Se puede correr sobre la base que ya está en el servidor y repetirla sin
-- problema (todo es idempotente). Ver back/db/integracion/README.md.

BEGIN;

ALTER TABLE aula ADD COLUMN IF NOT EXISTS id_origen INTEGER;
ALTER TABLE aula ADD COLUMN IF NOT EXISTS sync_hash TEXT;
ALTER TABLE aula ADD COLUMN IF NOT EXISTS sync_generado_en TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS aula_id_origen_key ON aula(id_origen);
ALTER TABLE publicacion_log ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'admin';

-- Tabla de equivalencias: codigo_qr del sistema <-> ID del sistema de reportes.
-- Primero se limpian los IDs de estas aulas para que reasignar uno nunca
-- choque con el UNIQUE a mitad de la carga.
UPDATE aula SET id_origen = NULL WHERE codigo_qr IN ('A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'Taller_3', 'Taller_4', 'L-01', 'L-02', 'L-03', 'L-04', 'L-05', 'L-06', 'L-07', 'L-08', 'L-CAMARA', 'L-COMPUTO', 'L-TALLER', '111', '203', '204', '205', '207', '208', '209', '210', '302', '303', '304', '305', '306', '307', '308', '309', '310');

-- Manuela Sáenz
UPDATE aula SET id_origen = 37 WHERE codigo_qr = 'A1';  -- MATRIZ - AGR - AULA A1
UPDATE aula SET id_origen = 38 WHERE codigo_qr = 'A2';  -- MATRIZ - AGR - AULA A2
UPDATE aula SET id_origen = 39 WHERE codigo_qr = 'A3';  -- MATRIZ - AGR - AULA A3
UPDATE aula SET id_origen = 40 WHERE codigo_qr = 'A4';  -- MATRIZ - AGR - AULA A4
UPDATE aula SET id_origen = 41 WHERE codigo_qr = 'A5';  -- MATRIZ - AGR - AULA A5
UPDATE aula SET id_origen = 56 WHERE codigo_qr = 'B1';  -- MATRIZ - AGR - AULA B1
UPDATE aula SET id_origen = 57 WHERE codigo_qr = 'B2';  -- MATRIZ - AGR - AULA B2
UPDATE aula SET id_origen = 58 WHERE codigo_qr = 'B3';  -- MATRIZ - AGR - AULA B3
UPDATE aula SET id_origen = 303 WHERE codigo_qr = 'B4';  -- MATRIZ - AGR - AULA B4  -- POR CONFIRMAR: (también existe LABORATORIO AUDIO B4 - 59)
UPDATE aula SET id_origen = 287 WHERE codigo_qr = 'B5';  -- MATRIZ - AGR - AULA B5  -- POR CONFIRMAR: (también existe CAMARA DE GESEL - B5 - 341)
UPDATE aula SET id_origen = 60 WHERE codigo_qr = 'B6';  -- MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN DISEÑO B6  -- POR CONFIRMAR: (nuestro PDF decía LABORATORIO B6 MAC)
UPDATE aula SET id_origen = 61 WHERE codigo_qr = 'B7';  -- MATRIZ - AGR - AULA B7
UPDATE aula SET id_origen = 62 WHERE codigo_qr = 'B8';  -- MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN B8
UPDATE aula SET id_origen = 63 WHERE codigo_qr = 'B9';  -- MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN B9  -- POR CONFIRMAR
UPDATE aula SET id_origen = 67 WHERE codigo_qr = 'C1';  -- MATRIZ - AGR - AULA C1
UPDATE aula SET id_origen = 68 WHERE codigo_qr = 'C2';  -- MATRIZ - AGR - AULA C2
UPDATE aula SET id_origen = 69 WHERE codigo_qr = 'C3';  -- MATRIZ - AGR - AULA C3
UPDATE aula SET id_origen = 70 WHERE codigo_qr = 'C4';  -- MATRIZ - AGR - AULA C4
UPDATE aula SET id_origen = 71 WHERE codigo_qr = 'C5';  -- MATRIZ - AGR - AULA C5
UPDATE aula SET id_origen = 72 WHERE codigo_qr = 'C6';  -- MATRIZ - AGR - AULA C6
UPDATE aula SET id_origen = 73 WHERE codigo_qr = 'C7';  -- MATRIZ - AGR - AULA C7
UPDATE aula SET id_origen = 74 WHERE codigo_qr = 'C8';  -- MATRIZ - AGR - AULA C8
UPDATE aula SET id_origen = 75 WHERE codigo_qr = 'C9';  -- MATRIZ - AGR - AULA C9
UPDATE aula SET id_origen = 76 WHERE codigo_qr = 'D1';  -- MATRIZ - AGR - AULA D1
UPDATE aula SET id_origen = 65 WHERE codigo_qr = 'D2';  -- MATRIZ - AGR - AULA D2
UPDATE aula SET id_origen = 77 WHERE codigo_qr = 'D3';  -- MATRIZ - AGR - AULA D3
UPDATE aula SET id_origen = 78 WHERE codigo_qr = 'D4';  -- MATRIZ - AGR - AULA D4
UPDATE aula SET id_origen = 79 WHERE codigo_qr = 'D5';  -- MATRIZ - AGR - AULA D5
UPDATE aula SET id_origen = 80 WHERE codigo_qr = 'D6';  -- MATRIZ - AGR - AULA D6
UPDATE aula SET id_origen = 286 WHERE codigo_qr = 'D7';  -- MATRIZ - AGR - AULA D7
UPDATE aula SET id_origen = 81 WHERE codigo_qr = 'D8';  -- MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN D8  -- POR CONFIRMAR
UPDATE aula SET id_origen = 46 WHERE codigo_qr = 'D9';  -- MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN D9  -- POR CONFIRMAR
UPDATE aula SET id_origen = 82 WHERE codigo_qr = 'D10';  -- MATRIZ - AGR - AULA D10
UPDATE aula SET id_origen = 66 WHERE codigo_qr = 'D11';  -- MATRIZ - AGR - AULA D11
UPDATE aula SET id_origen = 47 WHERE codigo_qr = 'D12';  -- MATRIZ - AGR - AULA D12
UPDATE aula SET id_origen = 222 WHERE codigo_qr = 'D13';  -- MATRIZ - AGR - AULA D13
UPDATE aula SET id_origen = 44 WHERE codigo_qr = 'Taller_3';  -- MATRIZ - AGR - AULA TALLER 3
UPDATE aula SET id_origen = 45 WHERE codigo_qr = 'Taller_4';  -- MATRIZ - AGR - AULA TALLER 4
-- Sede Latacunga
UPDATE aula SET id_origen = 298 WHERE codigo_qr = 'L-01';  -- LATACUNGA - AULA 01
UPDATE aula SET id_origen = 299 WHERE codigo_qr = 'L-02';  -- LATACUNGA - AULA 02
UPDATE aula SET id_origen = 300 WHERE codigo_qr = 'L-03';  -- LATACUNGA - AULA 03
UPDATE aula SET id_origen = 301 WHERE codigo_qr = 'L-04';  -- LATACUNGA - AULA 04
UPDATE aula SET id_origen = 344 WHERE codigo_qr = 'L-05';  -- LATACUNGA - AULA 05
UPDATE aula SET id_origen = 345 WHERE codigo_qr = 'L-06';  -- LATACUNGA - AULA 06
UPDATE aula SET id_origen = 351 WHERE codigo_qr = 'L-07';  -- LATACUNGA - AULA 07
UPDATE aula SET id_origen = 358 WHERE codigo_qr = 'L-08';  -- LATACUNGA - AULA 08
UPDATE aula SET id_origen = 347 WHERE codigo_qr = 'L-CAMARA';  -- LATACUNGA - CAMARA GESELL
UPDATE aula SET id_origen = 346 WHERE codigo_qr = 'L-COMPUTO';  -- LATACUNGA - LABORATORIO DE COMPUTACIÓN
UPDATE aula SET id_origen = 343 WHERE codigo_qr = 'L-TALLER';  -- LATACUNGA - TALLER DE MAQUETERIA
-- Simón Bolívar
UPDATE aula SET id_origen = 284 WHERE codigo_qr = '111';  -- MATRIZ - SB - AULA 111
UPDATE aula SET id_origen = 228 WHERE codigo_qr = '203';  -- MATRIZ - SB - AULA 203
UPDATE aula SET id_origen = 229 WHERE codigo_qr = '204';  -- MATRIZ - SB - AULA 204
UPDATE aula SET id_origen = 230 WHERE codigo_qr = '205';  -- MATRIZ - SB - AULA 205
UPDATE aula SET id_origen = 232 WHERE codigo_qr = '207';  -- MATRIZ - SB - LABORATORIO DE COMPUTACIÓN 207
UPDATE aula SET id_origen = 233 WHERE codigo_qr = '208';  -- MATRIZ - SB - LABORATORIO DE COMPUTACIÓN 208
UPDATE aula SET id_origen = 234 WHERE codigo_qr = '209';  -- MATRIZ - SB - AULA 209
UPDATE aula SET id_origen = 235 WHERE codigo_qr = '210';  -- MATRIZ - SB - AULA 210
UPDATE aula SET id_origen = 236 WHERE codigo_qr = '302';  -- MATRIZ - SB - AULA 302
UPDATE aula SET id_origen = 237 WHERE codigo_qr = '303';  -- MATRIZ - SB - AULA 303
UPDATE aula SET id_origen = 238 WHERE codigo_qr = '304';  -- MATRIZ - SB - AULA 304
UPDATE aula SET id_origen = 239 WHERE codigo_qr = '305';  -- MATRIZ - SB - AULA 305
UPDATE aula SET id_origen = 240 WHERE codigo_qr = '306';  -- MATRIZ - SB - AULA 306
UPDATE aula SET id_origen = 241 WHERE codigo_qr = '307';  -- MATRIZ - SB - AULA 307
UPDATE aula SET id_origen = 242 WHERE codigo_qr = '308';  -- MATRIZ - SB - AULA 308
UPDATE aula SET id_origen = 243 WHERE codigo_qr = '309';  -- MATRIZ - SB - AULA 309
UPDATE aula SET id_origen = 244 WHERE codigo_qr = '310';  -- MATRIZ - SB - AULA 310

COMMIT;
