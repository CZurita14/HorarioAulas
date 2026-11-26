const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const datos = require('./datos');
const auth = require('./auth');
const integracion = require('./integracion');

const app = express();
const PORT = process.env.PORT || 3001;

const PARSER_PATH = process.env.PARSER_PATH || path.join(__dirname, '..', '..', 'consumos', 'sharepoint', 'parse_pdf.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('ERROR: falta la variable de entorno JWT_SECRET. El servidor no puede arrancar sin ella.');
  process.exit(1);
}

const upload = multer({ dest: os.tmpdir(), limits: { fileSize: 15 * 1024 * 1024 } });

// La ruta de integración trae su propio parser (envíos con todas las aulas
// superan el límite de 100 KB por defecto).
const jsonGeneral = express.json();
app.use((req, res, next) => (req.path.startsWith('/api/integracion/') ? next() : jsonGeneral(req, res, next)));
app.use(cookieParser());

const DIAS_VALIDOS = new Set(['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']);
const CAMPOS_BLOQUE = ['dia', 'horaInicio', 'horaFin', 'materia', 'docente', 'carrera', 'nivel', 'paralelo'];

function idAulaValido(id) {
  // Incluye "-" porque las aulas de un campus nuevo que chocan de nombre
  // con otro usan codigo_qr con el prefijo del campus (ej. "QT-A1",
  // "LTG-B2") — ver back/db/README.md.
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(id);
}

function validarDatosAula(datos) {
  if (!datos || typeof datos !== 'object') return 'El JSON no es un objeto.';
  if (!datos.aula || typeof datos.aula !== 'string') return 'Falta el campo "aula".';
  if (!Array.isArray(datos.bloques)) return 'Falta el campo "bloques" (debe ser una lista).';
  for (const [i, b] of datos.bloques.entries()) {
    for (const campo of CAMPOS_BLOQUE) {
      if (!b || typeof b[campo] !== 'string' || !b[campo].trim()) {
        return `Bloque #${i + 1}: falta o está vacío el campo "${campo}".`;
      }
    }
    if (!DIAS_VALIDOS.has(b.dia)) return `Bloque #${i + 1}: día inválido "${b.dia}".`;
    if (b.horaInicio >= b.horaFin) return `Bloque #${i + 1}: horaInicio (${b.horaInicio}) no es anterior a horaFin (${b.horaFin}).`;
  }
  return null;
}

// --- Auth ---------------------------------------------------------------

function requireAdmin(req, res, next) {
  const token = req.cookies && req.cookies.admin_token;
  if (!token) return res.status(401).json({ error: 'No hay sesión activa.' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Sesión inválida o vencida.' });
  }
}

app.post('/api/admin/login', async (req, res) => {
  const { usuario, password } = req.body || {};
  const sesion = await auth.verificarCredenciales(usuario, password);
  if (!sesion) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }
  const token = jwt.sign(sesion, JWT_SECRET, { expiresIn: '8h' });
  res.cookie('admin_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000,
  });
  res.json({ ok: true, usuario: sesion.usuario });
});

app.post('/api/admin/logout', (req, res) => {
  res.clearCookie('admin_token');
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ usuario: req.admin.usuario });
});

// Lista aula+campus de cada una — solo para que el panel de admin filtre
// el combo "Aula" por el campus elegido. No es pública: /api/aulas (sin
// campus) ya cubre el uso público, esto es exclusivamente del admin.
app.get('/api/admin/aulas', requireAdmin, async (req, res) => {
  res.json(await datos.listarAulasConCampus());
});

// --- Datos públicos de aulas (los consume el front en vez del import.meta.glob) ---

app.get('/api/aulas', async (req, res) => {
  res.json(await datos.listarAulas());
});

app.get('/api/campus', async (req, res) => {
  res.json(await datos.listarCampus());
});

app.get('/api/aulas/:id', async (req, res) => {
  const { id } = req.params;
  if (!idAulaValido(id)) return res.status(400).json({ error: 'ID de aula inválido.' });
  const aula = await datos.obtenerAula(id);
  if (!aula) return res.status(404).json({ error: 'Aula no encontrada.' });
  res.json(aula);
});

// --- Admin: previsualizar un PDF sin publicarlo ---------------------------

app.post('/api/admin/preview', requireAdmin, upload.single('pdf'), (req, res) => {
  const aulaId = req.body && req.body.aula;
  if (!idAulaValido(aulaId)) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: 'ID de aula inválido.' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'No se recibió ningún PDF.' });
  }

  const proceso = spawn(PYTHON_BIN, [PARSER_PATH, req.file.path, aulaId]);
  let stdout = '';
  let stderr = '';
  proceso.stdout.on('data', (d) => (stdout += d));
  proceso.stderr.on('data', (d) => (stderr += d));
  proceso.on('close', (codigo) => {
    fs.unlink(req.file.path, () => {});
    if (codigo !== 0) {
      return res.status(422).json({ error: 'No se pudo parsear el PDF.', detalle: stderr.trim() });
    }
    let resultado;
    try {
      resultado = JSON.parse(stdout);
    } catch {
      return res.status(500).json({ error: 'El parser devolvió un resultado inválido.', detalle: stdout.slice(0, 500) });
    }
    const errorValidacion = validarDatosAula(resultado);
    if (errorValidacion) {
      return res.status(422).json({ error: 'El horario resultante no es válido: ' + errorValidacion });
    }
    const advertencias = stderr
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('ADVERTENCIA:'));
    res.json({ datos: resultado, advertencias });
  });
});

// --- Admin: publicar un horario (ya revisado) -----------------------------

app.post('/api/admin/publicar', requireAdmin, async (req, res) => {
  const { aula, datos: datosNuevos } = req.body || {};
  if (!idAulaValido(aula)) return res.status(400).json({ error: 'ID de aula inválido.' });
  const errorValidacion = validarDatosAula(datosNuevos);
  if (errorValidacion) return res.status(422).json({ error: errorValidacion });
  if (datosNuevos.aula.toUpperCase() !== aula.toUpperCase()) {
    return res.status(400).json({ error: 'El aula del body no coincide con la de la URL.' });
  }

  try {
    await datos.publicarAula(aula, datosNuevos, req.admin.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Error al publicar:', err.message);
    res.status(500).json({ error: 'No se pudo publicar el horario: ' + err.message });
  }
});

// --- Integración automática (sistema de reportes -> horarios) -------------
// Formato y uso: back/db/integracion/README.md. Requiere DATA_SOURCE=bd y la
// variable INTEGRACION_API_KEY; sin ella la integración queda apagada.

const INTEGRACION_API_KEY = process.env.INTEGRACION_API_KEY || '';
const DATA_DIR_RESPALDO = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

function requireIntegracion(req, res, next) {
  if (datos.DATA_SOURCE !== 'bd') {
    return res.status(503).json({ error: 'La integración solo está disponible con DATA_SOURCE=bd.' });
  }
  if (!INTEGRACION_API_KEY) {
    return res.status(503).json({ error: 'La integración está desactivada (falta INTEGRACION_API_KEY en el servidor).' });
  }
  if (!integracion.claveValida(req.get('X-Api-Key'), INTEGRACION_API_KEY)) {
    return res.status(401).json({ error: 'Clave de integración inválida.' });
  }
  next();
}

app.post('/api/integracion/horarios', requireIntegracion, express.json({ limit: '20mb' }), async (req, res) => {
  const errores = integracion.validarEnvio(req.body);
  if (errores.length) {
    return res.status(400).json({ error: 'El JSON no cumple el formato; no se aplicó nada.', errores: errores.slice(0, 100) });
  }
  try {
    res.json(await integracion.aplicarEnvio(require('./db'), req.body, DATA_DIR_RESPALDO));
  } catch (err) {
    console.error('Integración: error al aplicar el envío:', err.message);
    res.status(500).json({ error: 'No se pudo aplicar el envío: ' + err.message });
  }
});

app.get('/api/integracion/estado', requireIntegracion, async (req, res) => {
  try {
    res.json(await integracion.estado(require('./db')));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// JSON mal formado en la ruta de integración: respuesta clara en vez del HTML de Express.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo no es JSON válido.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El envío supera el tamaño máximo (20 MB).' });
  next(err);
});

app.listen(PORT, () => {
  console.log(`Backend de Horarios Aula escuchando en el puerto ${PORT} (DATA_SOURCE=${datos.DATA_SOURCE})`);
});
