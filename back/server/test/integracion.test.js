const test = require('node:test');
const assert = require('node:assert');
const { validarEnvio, normalizarSesiones, claveValida } = require('../integracion');

const ses = (dia, hi, hf, materia = 'MAT', paralelo = '01', extra = {}) => ({
  dia, horaInicio: hi, horaFin: hf, carrera: 'CARRERA', materia, docente: 'DOC', nivel: '1RO', paralelo, ...extra,
});
const envio = (aulas) => ({ version: 1, periodo: 'B26', generadoEn: '2026-11-26T13:30:50-05:00', aulas });

test('acepta un envío válido', () => {
  assert.deepStrictEqual(validarEnvio(envio([{ idOrigen: 62, sesiones: [ses('lunes', '09:30', '10:29')] }])), []);
});

test('acepta un aula sin sesiones (queda sin clases)', () => {
  assert.deepStrictEqual(validarEnvio(envio([{ idOrigen: 62, sesiones: [] }])), []);
});

test('rechaza errores típicos de formato', () => {
  const casos = [
    [envio([{ idOrigen: 62, sesiones: [ses('miércoles', '09:30', '10:29')] }]), /dia inválido/],
    [envio([{ idOrigen: 62, sesiones: [ses('lunes', '9:30 AM', '10:29')] }]), /horaInicio inválida/],
    [envio([{ idOrigen: 62, sesiones: [ses('lunes', '10:30', '09:29')] }]), /anterior a horaFin/],
    [envio([{ codigo: 'B8', sesiones: [] }]), /idOrigen/],
    [envio([{ idOrigen: 62, sesiones: [] }, { idOrigen: 62, sesiones: [] }]), /repetido/],
    [envio([{ idOrigen: 62, sesiones: [{ ...ses('lunes', '09:30', '10:29'), docente: '  ' }] }]), /docente falta/],
    [envio([{ idOrigen: 62, sesiones: [], extra: 1 }]), /campo desconocido "extra"/],
    [{ ...envio([{ idOrigen: 62, sesiones: [] }]), version: 2 }, /version/],
    [{ ...envio([{ idOrigen: 62, sesiones: [] }]), generadoEn: '2026-11-26' }, /generadoEn/],
    [envio([]), /al menos un aula/],
  ];
  for (const [e, re] of casos) {
    const errs = validarEnvio(e);
    assert.ok(errs.some((x) => re.test(x)), `esperaba ${re} y obtuve ${JSON.stringify(errs)}`);
  }
});

test('une horas seguidas de la misma clase', () => {
  const b = normalizarSesiones([ses('lunes', '09:30', '10:29'), ses('lunes', '10:30', '11:29'), ses('lunes', '13:30', '14:29')]);
  assert.deepStrictEqual(b.map((x) => `${x.horaInicio}-${x.horaFin}`), ['09:30-11:29', '13:30-14:29']);
});

test('une clases apiladas en la misma hora y quita repetidos (caso sábado C9/B2)', () => {
  const entrada = [];
  for (const h of ['07:30', '08:30', '09:30', '10:30']) {
    const hf = `${String(Number(h.slice(0, 2)) + 1).padStart(2, '0')}:29`;
    entrada.push(ses('sabado', h, hf, 'SALA A'), ses('sabado', h, hf, 'SALA A'), ses('sabado', h, hf, 'SALA B'));
  }
  const b = normalizarSesiones(entrada);
  assert.deepStrictEqual(b.map((x) => `${x.materia} ${x.horaInicio}-${x.horaFin}`), ['SALA A 07:30-11:29', 'SALA B 07:30-11:29']);
});

test('une la grilla nocturna solapada (17:30-18:29 + 18:00-18:59)', () => {
  const b = normalizarSesiones([ses('lunes', '17:30', '18:29'), ses('lunes', '18:00', '18:59'), ses('lunes', '19:00', '19:59')]);
  assert.deepStrictEqual(b.map((x) => `${x.horaInicio}-${x.horaFin}`), ['17:30-19:59']);
});

test('no mezcla paralelos ni docentes distintos; ignora la modalidad y limpia espacios', () => {
  const b = normalizarSesiones([
    ses('martes', '08:30', '09:29', 'ELECTIVA', '01'),
    ses('martes', '08:30', '09:29', 'ELECTIVA', '02'),
    ses('martes', '09:30', '10:29', '  ELECTIVA ', '01', { modalidad: 'PRACTICA' }),
  ]);
  assert.deepStrictEqual(b.map((x) => `${x.materia} P${x.paralelo} ${x.horaInicio}-${x.horaFin}`),
    ['ELECTIVA P01 08:30-10:29', 'ELECTIVA P02 08:30-09:29']);
});

test('clave de integración', () => {
  assert.strictEqual(claveValida('abc', 'abc'), true);
  assert.strictEqual(claveValida('abd', 'abc'), false);
  assert.strictEqual(claveValida(undefined, 'abc'), false);
  assert.strictEqual(claveValida('abc', ''), false);
});
