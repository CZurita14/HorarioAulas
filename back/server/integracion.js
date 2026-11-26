// Integración automática: recibe el horario de una o más aulas en el
// formato JSON v1 (ver back/db/integracion/README.md y horarios.schema.json)
// y lo aplica a la base de datos. Solo funciona con DATA_SOURCE=bd.
//
// Reglas clave:
//  - El aula se identifica por `idOrigen` (ID del sistema de reportes), que
//    se traduce a la aula del sistema con la columna aula.id_origen. Un ID
//    que no está mapeado NUNCA crea un aula: se reporta como "desconocida".
//  - Cada aula incluida reemplaza por completo su horario, en su propia
//    transacción (si una falla, las demás se aplican igual).
//  - Las sesiones pueden venir hora por hora, repetidas o apiladas: se
//    unen aquí en bloques continuos por clase, porque el front solo une
//    horas consecutivas cuando están contiguas en la lista.
//  - Un envío idéntico al último aplicado no reescribe nada, y uno con
//    `generadoEn` más viejo que el último aplicado se ignora.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const HORA_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const CODIGO_RE = /^[A-Za-z0-9_-]{1,20}$/;
const CAMPOS_TEXTO = ['carrera', 'materia', 'docente', 'nivel', 'paralelo'];
const CAMPOS_SESION = new Set(['dia', 'horaInicio', 'horaFin', 'modalidad', ...CAMPOS_TEXTO]);
const CAMPOS_AULA = new Set(['idOrigen', 'codigo', 'campus', 'nombre', 'tipo', 'capacidad', 'sesiones']);
const CAMPOS_ENVIO = new Set(['version', 'origen', 'periodo', 'generadoEn', 'aulas']);

function minutos(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function aHHMM(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

function limpiar(texto) {
  return String(texto).replace(/\s+/g, ' ').trim();
}

function esTexto(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

// Devuelve la lista de errores (vacía si el envío es válido).
function validarEnvio(envio) {
  const errores = [];
  if (!envio || typeof envio !== 'object' || Array.isArray(envio)) return ['El cuerpo no es un objeto JSON.'];
  for (const k of Object.keys(envio)) if (!CAMPOS_ENVIO.has(k)) errores.push(`Campo desconocido "${k}".`);
  if (envio.version !== 1) errores.push('"version" debe ser 1.');
  if (!esTexto(envio.periodo) || !/^[A-Z0-9]{2,10}$/.test(envio.periodo)) errores.push('"periodo" inválido (ej. "B26").');
  if (!esTexto(envio.generadoEn) || Number.isNaN(Date.parse(envio.generadoEn)) || !/[T ]\d{2}:\d{2}/.test(envio.generadoEn)) {
    errores.push('"generadoEn" debe ser fecha y hora ISO 8601 (ej. "2026-11-26T13:30:50-05:00").');
  }
  if (!Array.isArray(envio.aulas) || envio.aulas.length === 0) {
    errores.push('"aulas" debe ser una lista con al menos un aula.');
    return errores;
  }
  const vistos = new Set();
  envio.aulas.forEach((a, i) => {
    const p = `aulas[${i}]`;
    if (!a || typeof a !== 'object' || Array.isArray(a)) return errores.push(`${p}: no es un objeto.`);
    for (const k of Object.keys(a)) if (!CAMPOS_AULA.has(k)) errores.push(`${p}: campo desconocido "${k}".`);
    if (!Number.isInteger(a.idOrigen) || a.idOrigen < 1) errores.push(`${p}.idOrigen debe ser un entero positivo.`);
    else if (vistos.has(a.idOrigen)) errores.push(`${p}.idOrigen ${a.idOrigen} está repetido en el envío.`);
    else vistos.add(a.idOrigen);
    if (a.codigo !== undefined && (typeof a.codigo !== 'string' || !CODIGO_RE.test(a.codigo))) errores.push(`${p}.codigo inválido.`);
    if (a.campus !== undefined && !esTexto(a.campus)) errores.push(`${p}.campus inválido.`);
    if (a.nombre !== undefined && typeof a.nombre !== 'string') errores.push(`${p}.nombre debe ser texto.`);
    if (a.tipo !== undefined && typeof a.tipo !== 'string') errores.push(`${p}.tipo debe ser texto.`);
    if (a.capacidad !== undefined && a.capacidad !== null && (!Number.isInteger(a.capacidad) || a.capacidad < 0)) {
      errores.push(`${p}.capacidad debe ser un entero >= 0 o null.`);
    }
    if (!Array.isArray(a.sesiones)) return errores.push(`${p}.sesiones debe ser una lista (vacía si el aula no tiene clases).`);
    a.sesiones.forEach((s, j) => {
      const q = `${p}.sesiones[${j}]`;
      if (!s || typeof s !== 'object' || Array.isArray(s)) return errores.push(`${q}: no es un objeto.`);
      for (const k of Object.keys(s)) if (!CAMPOS_SESION.has(k)) errores.push(`${q}: campo desconocido "${k}".`);
      if (!DIAS.includes(s.dia)) errores.push(`${q}.dia inválido "${s.dia}" (minúsculas y sin tildes).`);
      const hiOk = typeof s.horaInicio === 'string' && HORA_RE.test(s.horaInicio);
      const hfOk = typeof s.horaFin === 'string' && HORA_RE.test(s.horaFin);
      if (!hiOk) errores.push(`${q}.horaInicio inválida "${s.horaInicio}" (HH:MM en 24 horas).`);
      if (!hfOk) errores.push(`${q}.horaFin inválida "${s.horaFin}" (HH:MM en 24 horas).`);
      if (hiOk && hfOk && minutos(s.horaInicio) >= minutos(s.horaFin)) errores.push(`${q}: horaInicio debe ser anterior a horaFin.`);
      for (const c of CAMPOS_TEXTO) if (!esTexto(s[c])) errores.push(`${q}.${c} falta o está vacío.`);
      if (s.modalidad !== undefined && typeof s.modalidad !== 'string') errores.push(`${q}.modalidad debe ser texto.`);
    });
  });
  return errores;
}

// Sesiones -> bloques: limpia espacios, quita repetidos y une en un solo
// bloque las horas seguidas o solapadas de una misma clase (mismo día,
// carrera, materia, docente, nivel y paralelo). La modalidad no separa
// bloques porque la base de datos no la guarda.
function normalizarSesiones(sesiones) {
  const grupos = new Map();
  for (const s of sesiones) {
    const base = { dia: s.dia };
    for (const c of CAMPOS_TEXTO) base[c] = limpiar(s[c]);
    const clave = JSON.stringify([base.dia, base.carrera, base.materia, base.docente, base.nivel, base.paralelo]);
    if (!grupos.has(clave)) grupos.set(clave, { base, rangos: [] });
    grupos.get(clave).rangos.push([minutos(s.horaInicio), minutos(s.horaFin)]);
  }
  const bloques = [];
  for (const { base, rangos } of grupos.values()) {
    rangos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let [ini, fin] = rangos[0];
    for (const [i, f] of rangos.slice(1)) {
      if (i <= fin + 1) fin = Math.max(fin, f);
      else {
        bloques.push({ ...base, horaInicio: aHHMM(ini), horaFin: aHHMM(fin) });
        [ini, fin] = [i, f];
      }
    }
    bloques.push({ ...base, horaInicio: aHHMM(ini), horaFin: aHHMM(fin) });
  }
  bloques.sort((a, b) =>
    DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) ||
    minutos(a.horaInicio) - minutos(b.horaInicio) ||
    a.materia.localeCompare(b.materia) ||
    a.paralelo.localeCompare(b.paralelo));
  return bloques.map((b) => ({
    dia: b.dia, horaInicio: b.horaInicio, horaFin: b.horaFin,
    materia: b.materia, docente: b.docente, carrera: b.carrera, nivel: b.nivel, paralelo: b.paralelo,
  }));
}

function huella(capacidad, bloques) {
  return crypto.createHash('sha256').update(JSON.stringify({ capacidad, bloques })).digest('hex');
}

function claveValida(recibida, esperada) {
  if (typeof recibida !== 'string' || !esperada) return false;
  const a = crypto.createHash('sha256').update(recibida).digest();
  const b = crypto.createHash('sha256').update(esperada).digest();
  return crypto.timingSafeEqual(a, b);
}

async function aplicarAula(pool, aulaEnvio, generadoEn, dataDir) {
  const res = { idOrigen: aulaEnvio.idOrigen, codigo: aulaEnvio.codigo || null, estado: null, bloques: null, detalle: null };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `SELECT a.id, a.codigo_qr, a.capacidad, a.sync_hash, a.sync_generado_en, c.nombre AS campus
       FROM aula a JOIN campus c ON c.id = a.campus_id
       WHERE a.id_origen = $1 FOR UPDATE OF a`,
      [aulaEnvio.idOrigen]
    );
    if (r.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ...res, estado: 'desconocida', detalle: 'idOrigen no está en la tabla de equivalencias; no se crea ninguna aula.' };
    }
    const aula = r.rows[0];
    res.codigo = aula.codigo_qr;
    if (aulaEnvio.codigo && aulaEnvio.codigo.toUpperCase() !== aula.codigo_qr.toUpperCase()) {
      await client.query('ROLLBACK');
      return { ...res, estado: 'rechazada', detalle: `El codigo "${aulaEnvio.codigo}" no coincide con el del idOrigen (${aula.codigo_qr}).` };
    }
    if (aulaEnvio.campus && limpiar(aulaEnvio.campus) !== aula.campus) {
      await client.query('ROLLBACK');
      return { ...res, estado: 'rechazada', detalle: `El campus "${aulaEnvio.campus}" no coincide con el del aula (${aula.campus}).` };
    }
    if (aula.sync_generado_en && new Date(generadoEn) < new Date(aula.sync_generado_en)) {
      await client.query('ROLLBACK');
      return { ...res, estado: 'obsoleta', detalle: `Ya se aplicó un envío más reciente (${new Date(aula.sync_generado_en).toISOString()}).` };
    }

    const capacidad = aulaEnvio.capacidad === undefined ? aula.capacidad : aulaEnvio.capacidad;
    const bloques = normalizarSesiones(aulaEnvio.sesiones);
    const h = huella(capacidad, bloques);
    res.bloques = bloques.length;
    if (h === aula.sync_hash) {
      await client.query('UPDATE aula SET sync_generado_en = $1 WHERE id = $2', [generadoEn, aula.id]);
      await client.query('COMMIT');
      return { ...res, estado: 'sin_cambios' };
    }

    await client.query('UPDATE aula SET capacidad = $1, sync_hash = $2, sync_generado_en = $3 WHERE id = $4',
      [capacidad, h, generadoEn, aula.id]);
    await client.query('DELETE FROM bloque_horario WHERE aula_id = $1', [aula.id]);
    for (const b of bloques) {
      await client.query(
        `INSERT INTO bloque_horario (aula_id, dia, hora_inicio, hora_fin, materia, docente, carrera, nivel, paralelo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [aula.id, b.dia, b.horaInicio, b.horaFin, b.materia, b.docente, b.carrera, b.nivel, b.paralelo]
      );
    }
    await client.query(
      "INSERT INTO publicacion_log (usuario_admin_id, aula_id, origen) VALUES (NULL, $1, 'integracion')",
      [aula.id]
    );
    await client.query('COMMIT');

    // Respaldo en JSON, igual que publicarAula: si falla no deshace nada.
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(path.join(dataDir, `${aula.codigo_qr}.json`),
        JSON.stringify({ aula: aula.codigo_qr, campus: aula.campus, capacidad, bloques }, null, 2) + '\n', 'utf-8');
    } catch (err) {
      console.error(`Integración: no se pudo escribir el respaldo JSON de ${aula.codigo_qr}:`, err.message);
    }
    return { ...res, estado: 'actualizada' };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return { ...res, estado: 'error', detalle: err.message };
  } finally {
    client.release();
  }
}

async function aplicarEnvio(pool, envio, dataDir) {
  const aulas = [];
  for (const a of envio.aulas) aulas.push(await aplicarAula(pool, a, envio.generadoEn, dataDir));
  const resumen = { actualizadas: 0, sin_cambios: 0, obsoletas: 0, desconocidas: 0, rechazadas: 0, errores: 0 };
  const clave = { actualizada: 'actualizadas', sin_cambios: 'sin_cambios', obsoleta: 'obsoletas',
    desconocida: 'desconocidas', rechazada: 'rechazadas', error: 'errores' };
  for (const a of aulas) resumen[clave[a.estado]] += 1;
  return { periodo: envio.periodo, generadoEn: envio.generadoEn, resumen, aulas };
}

async function estado(pool) {
  const r = await pool.query(
    `SELECT a.codigo_qr AS codigo, c.nombre AS campus, a.id_origen AS "idOrigen", a.capacidad,
            a.sync_generado_en AS "ultimoEnvio",
            (SELECT count(*)::int FROM bloque_horario b WHERE b.aula_id = a.id) AS bloques
     FROM aula a JOIN campus c ON c.id = a.campus_id
     ORDER BY c.nombre, a.codigo_qr`
  );
  return { aulas: r.rows, sinIdOrigen: r.rows.filter((a) => a.idOrigen === null).map((a) => a.codigo) };
}

module.exports = { validarEnvio, normalizarSesiones, claveValida, aplicarEnvio, estado };
