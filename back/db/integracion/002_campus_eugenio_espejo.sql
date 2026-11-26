-- Migración 002: campus Eugenio Espejo (Quito) y sus 148 aulas.
-- Requiere haber aplicado antes 001_integracion_json.sql (columna id_origen).
-- Idempotente: se puede repetir sin problema. No toca aulas de otros campus
-- ni horarios ya cargados.
--
-- Cada aula queda creada SIN horario y enlazada a su ID del sistema de
-- reportes (id_origen): el primer envío JSON de integración carga su
-- horario real. El código de QR (QT-...) es el impreso en los letreros de
-- letreros_individuales/Eugenio Espejo/.
--
-- Fuera de esta carga (decisión del 26-nov-2026): Santa Lucía (sede no
-- habilitada: 150, 151, 152, 153), las 16 unidades médicas externas
-- (305-320), VIRTUAL (302), NEXUS ACADÉMICO (372) y "QUITO - 20" (175).
--
-- Aplicar:
--   docker compose exec -T postgres psql -U horarios -d horarios_aulas -v ON_ERROR_STOP=1 < back/db/integracion/002_campus_eugenio_espejo.sql

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'aula' AND column_name = 'id_origen') THEN
    RAISE EXCEPTION 'Falta aplicar primero 001_integracion_json.sql';
  END IF;
END $$;

INSERT INTO campus (nombre, ciudad, prefijo)
VALUES ('Eugenio Espejo', 'Quito', 'QT')
ON CONFLICT (nombre) DO UPDATE SET ciudad = EXCLUDED.ciudad, prefijo = EXCLUDED.prefijo;

CREATE TEMP TABLE quito_aulas (codigo_qr TEXT PRIMARY KEY, id_origen INTEGER UNIQUE NOT NULL, nombre_en_reporte TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO quito_aulas (codigo_qr, id_origen, nombre_en_reporte) VALUES
  ('QT-ES-1', 288, 'QUITO - AULA 1-ESPECIALIDAD EN SALUD'),
  ('QT-ES-2', 289, 'QUITO - AULA 2-ESPECIALIDAD EN SALUD'),
  ('QT-ES-3', 290, 'QUITO - AULA 3-ESPECIALIDAD EN SALUD'),
  ('QT-ES-4', 291, 'QUITO - AULA 4-ESPECIALIDAD EN SALUD'),
  ('QT-ES-5', 292, 'QUITO - AULA 5-ESPECIALIDAD EN SALUD'),
  ('QT-ES-6', 293, 'QUITO - AULA 6-ESPECIALIDAD EN SALUD'),
  ('QT-ES-7', 294, 'QUITO - AULA 7-ESPECIALIDAD EN SALUD'),
  ('QT-ES-8', 295, 'QUITO - AULA 8-ESPECIALIDAD EN SALUD'),
  ('QT-ES-9', 296, 'QUITO - AULA 9-ESPECIALIDAD EN SALUD'),
  ('QT-ES-10', 297, 'QUITO - AULA 10-ESPECIALIDAD EN SALUD'),
  ('QT-A1', 116, 'QUITO - AULA A1'),
  ('QT-A2', 117, 'QUITO - AULA A2'),
  ('QT-A3', 118, 'QUITO - AULA A3'),
  ('QT-A4', 119, 'QUITO - AULA A4'),
  ('QT-A5', 147, 'QUITO - AULA A5 CLUB DE MÚSICA'),
  ('QT-A6', 120, 'QUITO - AULA A6'),
  ('QT-A7', 121, 'QUITO - AULA A7'),
  ('QT-A11', 125, 'QUITO - AULA A11'),
  ('QT-B1', 105, 'QUITO - AULA B1'),
  ('QT-B2', 106, 'QUITO - AULA B2'),
  ('QT-B3', 107, 'QUITO - AULA B3'),
  ('QT-B4', 108, 'QUITO - AULA B4'),
  ('QT-B5', 109, 'QUITO - AULA B5'),
  ('QT-B6', 110, 'QUITO - AULA B6'),
  ('QT-B7', 111, 'QUITO - AULA B7'),
  ('QT-B8', 112, 'QUITO - AULA B8'),
  ('QT-B9', 113, 'QUITO - AULA B9'),
  ('QT-B10', 114, 'QUITO - AULA B10'),
  ('QT-B11', 115, 'QUITO - AULA B11'),
  ('QT-C1', 93, 'QUITO - AULA C1'),
  ('QT-C2', 94, 'QUITO - AULA C2'),
  ('QT-C3', 95, 'QUITO - AULA C3'),
  ('QT-C4', 96, 'QUITO - AULA C4'),
  ('QT-C5', 97, 'QUITO - AULA C5'),
  ('QT-C6', 98, 'QUITO - AULA C6'),
  ('QT-C7', 99, 'QUITO - AULA C7'),
  ('QT-C8', 100, 'QUITO - AULA C8'),
  ('QT-C9', 101, 'QUITO - AULA C9'),
  ('QT-C10', 102, 'QUITO - AULA C10'),
  ('QT-C11', 103, 'QUITO - AULA C11'),
  ('QT-C12', 104, 'QUITO - AULA C12'),
  ('QT-D1', 85, 'QUITO - D1'),
  ('QT-D2', 86, 'QUITO - AULA D2'),
  ('QT-D3', 87, 'QUITO - D3'),
  ('QT-D4', 88, 'QUITO - D4'),
  ('QT-D5', 89, 'QUITO - D5'),
  ('QT-D6', 90, 'QUITO - D6'),
  ('QT-D7', 91, 'QUITO - D7'),
  ('QT-D8', 92, 'QUITO - D8'),
  ('QT-E1', 148, 'QUITO - AULA E1'),
  ('QT-E2', 155, 'QUITO - AULA E2'),
  ('QT-E3', 348, 'QUITO - AULA E3'),
  ('QT-E5', 349, 'QUITO - AULA E5'),
  ('QT-F10', 135, 'QUITO - F10'),
  ('QT-F11', 154, 'QUITO - AULA F11'),
  ('QT-G1', 145, 'QUITO - AULA G1'),
  ('QT-G2', 350, 'QUITO - AULA G2'),
  ('QT-EST-1', 361, 'QUITO - ESTACION 1'),
  ('QT-EST-2', 362, 'QUITO - ESTACION 2'),
  ('QT-EST-3', 363, 'QUITO - ESTACION 3'),
  ('QT-EST-4', 364, 'QUITO - ESTACION 4'),
  ('QT-EST-5', 365, 'QUITO - ESTACION 5'),
  ('QT-EST-6', 366, 'QUITO - ESTACION 6'),
  ('QT-EST-7', 367, 'QUITO - ESTACION 7'),
  ('QT-EST-8', 369, 'QUITO - ESTACION 8'),
  ('QT-EST-9', 370, 'QUITO - ESTACION 9'),
  ('QT-EST-10', 368, 'QUITO - ESTACION 10'),
  ('QT-EST-11', 371, 'QUITO - ESTACION 11'),
  ('QT-H1', 156, 'QUITO - H1'),
  ('QT-H2', 157, 'QUITO - H2'),
  ('QT-H3', 158, 'QUITO - H3'),
  ('QT-H10', 165, 'QUITO - H10'),
  ('QT-H11', 166, 'QUITO - H11'),
  ('QT-H12', 167, 'QUITO - H12'),
  ('QT-H13', 168, 'QUITO - H13'),
  ('QT-H14', 169, 'QUITO - H14'),
  ('QT-H15', 170, 'QUITO - H15'),
  ('QT-H16', 171, 'QUITO - H16'),
  ('QT-H17', 172, 'QUITO - H17'),
  ('QT-H18', 173, 'QUITO - H18'),
  ('QT-H19', 174, 'QUITO - H19'),
  ('QT-H20', 178, 'QUITO - H20'),
  ('QT-H21', 179, 'QUITO - H21'),
  ('QT-H22', 181, 'QUITO - H22'),
  ('QT-H23', 184, 'QUITO - H23'),
  ('QT-H24', 185, 'QUITO - H24'),
  ('QT-H25', 187, 'QUITO - H25'),
  ('QT-H26', 188, 'QUITO - H26'),
  ('QT-H27', 190, 'QUITO - H27'),
  ('QT-H28', 192, 'QUITO - H28'),
  ('QT-H29', 193, 'QUITO - H29'),
  ('QT-H30', 195, 'QUITO - H30'),
  ('QT-H31', 210, 'QUITO - H31'),
  ('QT-H32', 211, 'QUITO - H32'),
  ('QT-H4', 159, 'QUITO - H4'),
  ('QT-H5', 160, 'QUITO - H5'),
  ('QT-H6', 161, 'QUITO - H6'),
  ('QT-H7', 162, 'QUITO - H7'),
  ('QT-H8', 163, 'QUITO - H8'),
  ('QT-H9', 164, 'QUITO - H9'),
  ('QT-I1', 176, 'QUITO - I1'),
  ('QT-I2', 177, 'QUITO - I2'),
  ('QT-I3', 180, 'QUITO - I3'),
  ('QT-I4', 182, 'QUITO - I4'),
  ('QT-I5', 183, 'QUITO - I5'),
  ('QT-I6', 186, 'QUITO - I6'),
  ('QT-I7', 189, 'QUITO - I7'),
  ('QT-I8', 191, 'QUITO - I8'),
  ('QT-I9', 194, 'QUITO - I9'),
  ('QT-I10', 196, 'QUITO - I10'),
  ('QT-I11', 197, 'QUITO - I11'),
  ('QT-J1', 198, 'QUITO - J1'),
  ('QT-J2', 199, 'QUITO - J2'),
  ('QT-J3', 200, 'QUITO - J3'),
  ('QT-J4', 201, 'QUITO - J4'),
  ('QT-J5', 202, 'QUITO - J5'),
  ('QT-J6', 203, 'QUITO - J6'),
  ('QT-J7', 204, 'QUITO - J7'),
  ('QT-J8', 205, 'QUITO - J8'),
  ('QT-J9', 206, 'QUITO - J9'),
  ('QT-J10', 207, 'QUITO - J10'),
  ('QT-J11', 208, 'QUITO - J11'),
  ('QT-J12', 209, 'QUITO - J12'),
  ('QT-LAB-8', 143, 'QUITO - LABORATORIO 8'),
  ('QT-LAB-A10', 124, 'QUITO - LABORATORIO A10 FOTOGRAFÍA'),
  ('QT-LAB-A8', 122, 'QUITO - LABORATORIO A8 AUDIO'),
  ('QT-LAB-A9', 123, 'QUITO - LABORATORIO A9 REDES'),
  ('QT-GESELL', 212, 'QUITO - LABORATORIO CÁMARA GESELL'),
  ('QT-LC-1', 136, 'QUITO - LABORATORIO COMPUTACIÓN 1'),
  ('QT-LC-2', 137, 'QUITO - LABORATORIO COMPUTACIÓN 2'),
  ('QT-LC-3', 138, 'QUITO - LABORATORIO COMPUTACIÓN 3'),
  ('QT-LC-4', 139, 'QUITO - LABORATORIO COMPUTACIÓN 4'),
  ('QT-LC-5', 140, 'QUITO - LABORATORIO COMPUTACIÓN 5'),
  ('QT-LC-6', 141, 'QUITO - LABORATORIO COMPUTACIÓN 6'),
  ('QT-LC-7', 142, 'QUITO - LABORATORIO COMPUTACIÓN 7'),
  ('QT-LAB-BIOQ', 127, 'QUITO - LABORATORIO DE BIOQUÍMICA'),
  ('QT-LAB-MORF1', 126, 'QUITO - LABORATORIO DE CIENCIAS MORFOLÓGICAS 1'),
  ('QT-LAB-MORF2', 285, 'QUITO - LABORATORIO DE CIENCIAS MORFOLÓGICAS 2'),
  ('QT-LAB-FISIO', 360, 'QUITO - LABORATORIO DE FISIOLOGÍA'),
  ('QT-LAB-GENET', 129, 'QUITO - LABORATORIO DE GENÉTICA Y BIOLOGÍA MOLECULAR'),
  ('QT-LAB-HISTO', 130, 'QUITO - LABORATORIO DE HISTOLOGÍA'),
  ('QT-LAB-MICRO', 133, 'QUITO - LABORATORIO DE MICROBIOLOGÍA PARASITOLOGÍA E INMUNOLOGÍA'),
  ('QT-LAB-SALUDMEN', 359, 'QUITO - LABORATORIO DE SALUD MENTAL'),
  ('QT-SIM-1', 132, 'QUITO - LABORATORIO SIMULACIÓN 1'),
  ('QT-SIM-2', 131, 'QUITO - LABORATORIO SIMULACIÓN 2'),
  ('QT-PROC-1', 128, 'QUITO - SALA DE PROCEDIMIENTOS 1'),
  ('QT-PROC-2', 134, 'QUITO - SALA DE PROCEDIMIENTOS 2'),
  ('QT-PROC-3', 146, 'QUITO - SALA DE PROCEDIMIENTOS 3');

-- Choques que obligan a revisar a mano antes de seguir: un código QT- o
-- un ID de reportes que ya usa un aula de OTRO campus.
DO $$
DECLARE choque TEXT;
BEGIN
  SELECT string_agg(a.codigo_qr || ' (' || c.nombre || ')', ', ') INTO choque
  FROM aula a JOIN campus c ON c.id = a.campus_id
  JOIN quito_aulas q ON q.codigo_qr = a.codigo_qr OR q.id_origen = a.id_origen
  WHERE c.nombre <> 'Eugenio Espejo';
  IF choque IS NOT NULL THEN
    RAISE EXCEPTION 'Código o id_origen ya usado por otro campus: %', choque;
  END IF;
END $$;

INSERT INTO aula (campus_id, nombre, codigo_qr, capacidad, id_origen)
SELECT (SELECT id FROM campus WHERE nombre = 'Eugenio Espejo'), q.codigo_qr, q.codigo_qr, NULL, q.id_origen
FROM quito_aulas q
ON CONFLICT (codigo_qr) DO UPDATE SET id_origen = EXCLUDED.id_origen;

-- Control: deben salir 148.
SELECT count(*) AS aulas_eugenio_espejo
FROM aula a JOIN campus c ON c.id = a.campus_id
WHERE c.nombre = 'Eugenio Espejo' AND a.id_origen IS NOT NULL;

COMMIT;
