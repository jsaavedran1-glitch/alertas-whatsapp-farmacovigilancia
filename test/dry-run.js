// test/dry-run.js
//
// Prueba en seco del aviso de Farmacovigilancia. Carga el Codigo.gs real con
// servicios de Google simulados: no sale ningun correo ni mensaje de WhatsApp.
// Todos los datos son ficticios.
//
// Uso: node test/dry-run.js

var fs = require('fs');
var path = require('path');
var assert = require('assert');

var TOKEN = 'token-de-prueba';
var GRUPO = '000000000000000000@g.us';
var PROPS = {
  GREENAPI_ID_INSTANCE: '0000000000',
  GREENAPI_API_TOKEN: TOKEN,
  GREENAPI_GROUP_CHATID: GRUPO,
  GREENAPI_API_URL: 'https://api.ejemplo.invalid'
};
var correos, whatsapp, registro, respuestaHttp, errorDeRed;
function reiniciar() { correos = []; whatsapp = []; registro = []; respuestaHttp = 200; errorDeRed = false; }
global.PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return PROPS[k] || null; } }; } };
global.UrlFetchApp = {
  fetch: function (url, opciones) {
    if (errorDeRed) throw new Error('Address unavailable: ' + url);
    whatsapp.push(JSON.parse(opciones.payload));
    return { getResponseCode: function () { return respuestaHttp; }, getContentText: function () { return '{}'; } };
  }
};
global.Logger = { log: function (t) { registro.push(String(t)); } };
global.MailApp = { sendEmail: function (para, asunto, cuerpo) { correos.push({ para: para, asunto: asunto, cuerpo: cuerpo }); } };
(0, eval)(fs.readFileSync(path.join(__dirname, '..', 'Codigo.gs'), 'utf8'));

// Encabezados de la hoja de respuestas (23/12/2026): conserva las columnas del formulario anterior y las del actual.
var ANTERIOR = ['Marca temporal', 'Dirección de correo electrónico', 'Fecha de notificación', 'Nombre del reportante', 'Profesión del reportante',
  'Nombre del paciente', 'Sexo del paciente', 'Documento del paciente\n', 'Fecha de Nacimiento del paciente',
  'Edad del paciente en el momento del Evento Adverso Años/Meses/Días', 'Diagnóstico del paciente',
  'Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).',
  'Servicio donde ocurrió el evento adverso', 'Descripción análisis del evento adverso', 'Desenlace del evento'];
var ACTUAL = ['Servicio donde ocurrió el evento', 'Fecha del evento', 'Medicamento sospechoso', 'Qué pasó', 'Iniciales del paciente',
  'Tipo de identificación del paciente', 'Número de identificación del paciente', 'Edad o fecha de nacimiento del paciente', 'Sexo del paciente',
  'Desenlace del evento', 'Vía de administración', 'Frecuencia de administración', 'Diagnóstico principal del paciente',
  'Nombre del reportante', 'Profesión del reportante'];

// Arma e.namedValues como lo entrega la hoja: una entrada por titulo y un valor por cada columna con ese titulo.
function evento(datosAnterior, datosActual) {
  var nv = {};
  ANTERIOR.forEach(function (t) { (nv[t] = nv[t] || []).push((datosAnterior || {})[t] || ''); });
  ACTUAL.forEach(function (t) { (nv[t] = nv[t] || []).push((datosActual || {})[t] || ''); });
  return { namedValues: nv };
}
var FORM_ACTUAL = {
  'Servicio donde ocurrió el evento': 'Urgencias', 'Fecha del evento': '22/12/2026', 'Medicamento sospechoso': 'Losartán 50 mg',
  'Qué pasó': 'Hipotensión sintomática\n30 minutos después de la dosis.', 'Iniciales del paciente': 'XYZ',
  'Tipo de identificación del paciente': 'Cédula de ciudadanía', 'Número de identificación del paciente': '1234567890',
  'Edad o fecha de nacimiento del paciente': '12/03/1980', 'Sexo del paciente': 'Femenino', 'Desenlace del evento': 'Recuperado',
  'Vía de administración': 'Oral', 'Frecuencia de administración': 'Cada 12 horas', 'Diagnóstico principal del paciente': 'Hipertensión arterial',
  'Nombre del reportante': 'Reportante Ficticio', 'Profesión del reportante': 'Enfermero jefe'
};
function linea(mensaje, etiqueta) {
  var l = mensaje.split('\n').filter(function (x) { return x.indexOf(etiqueta + ': ') > -1; });
  assert.strictEqual(l.length, 1, 'debe haber una linea "' + etiqueta + '"');
  return l[0].split(etiqueta + ': ')[1];
}
var total = 0;
function prueba(nombre, fn) { reiniciar(); fn(); total++; console.log('OK - ' + nombre); }

prueba('formulario actual: los 7 datos salen con su respuesta', function () {
  var m = construirMensajeDesdeEvento(evento({ 'Marca temporal': '22/12/2026 10:00:00' }, FORM_ACTUAL));
  assert.strictEqual(linea(m, 'Nombre del Reportante'), 'Reportante Ficticio');
  assert.strictEqual(linea(m, 'Profesion del Reportante'), 'Enfermero jefe');
  assert.ok(/^\d+ años$/.test(linea(m, 'Edad del Paciente')));
  assert.strictEqual(linea(m, 'Diagnostico del Paciente'), 'Hipertensión arterial');
  assert.strictEqual(linea(m, 'Medicamento Sospechoso (via / frecuencia)'), 'Losartán 50 mg - Oral - Cada 12 horas');
  assert.strictEqual(linea(m, 'Servicio donde Ocurrio el Evento'), 'Urgencias');
  assert.ok(m.slice(-1) === '.' && m.indexOf('Descripcion del Evento: Hipotensión sintomática\n30 minutos') > -1);
  ['XYZ', '1234567890', '12/03/1980', 'Cédula'].forEach(function (x) { assert.ok(m.indexOf(x) < 0, 'el aviso no debe traer ' + x); });
});

prueba('formulario actual: opcionales sin responder salen como "-"', function () {
  var d = Object.assign({}, FORM_ACTUAL);
  ['Vía de administración', 'Frecuencia de administración', 'Diagnóstico principal del paciente', 'Nombre del reportante', 'Profesión del reportante'].forEach(function (t) { delete d[t]; });
  var m = construirMensajeDesdeEvento(evento({}, d));
  assert.strictEqual(linea(m, 'Nombre del Reportante'), '-');
  assert.strictEqual(linea(m, 'Diagnostico del Paciente'), '-');
  assert.strictEqual(linea(m, 'Medicamento Sospechoso (via / frecuencia)'), 'Losartán 50 mg');
});

prueba('formulario anterior: el mensaje queda igual que antes', function () {
  var m = construirMensajeDesdeEvento(evento({
    'Marca temporal': '19/11/2026 09:32:00', 'Nombre del reportante': 'Reportante Ficticio', 'Profesión del reportante': 'Enfermero Jefe',
    'Edad del paciente en el momento del Evento Adverso Años/Meses/Días': '45 años', 'Diagnóstico del paciente': 'Hipertension arterial',
    'Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).': 'Losartan - Oral - cada 12 horas',
    'Servicio donde ocurrió el evento adverso': 'Urgencias', 'Descripción análisis del evento adverso': 'Hipotension sintomatica.'
  }, {}));
  assert.strictEqual(m, '🚨 NUEVO CASO DE FARMACOVIGILANCIA 🚨\n\n👤 Nombre del Reportante: Reportante Ficticio\n🎓 Profesion del Reportante: Enfermero Jefe\n🎂 Edad del Paciente: 45 años\n' +
    '📋 Diagnostico del Paciente: Hipertension arterial\n💊 Medicamento Sospechoso (via / frecuencia): Losartan - Oral - cada 12 horas\n🏥 Servicio donde Ocurrio el Evento: Urgencias\n📝 Descripcion del Evento: Hipotension sintomatica.');
});

prueba('titulos con espacios, mayusculas o tildes compuestas se reconocen', function () {
  var m = construirMensajeDesdeEvento({ namedValues: { '  Qué  PASÓ ': ['Rash'], ' Servicio donde ocurrio\u0301 el evento\n': ['UCI'] } });
  assert.strictEqual(linea(m, 'Descripcion del Evento'), 'Rash');
  assert.strictEqual(linea(m, 'Servicio donde Ocurrio el Evento'), 'UCI');
});

prueba('la edad nunca muestra la fecha de nacimiento', function () {
  var hoy = new Date(2026, 11, 23);
  [['45 años', '45 años'], ['45', '45'], ['3 meses', '3 meses'], ['1 año 2 meses 3 días', '1 año 2 meses 3 días'], ['Adulto mayor, 80 años', 'Adulto mayor, 80 años'], ['', ''],
    ['12/03/1980', '46 años'], ['24/12/1980', '45 años'], ['23/12/1980', '46 años'], ['1980-03-12', '46 años'], ['12.03.80', '46 años'], ['12 03 1980', '46 años'],
    ['12 de marzo de 1980', '46 años'], ['12 de Marzo del 1980', '46 años'], ['12-mar-1980', '46 años'], ['46 años (12/03/1980)', '46 años'], ['F.N. 12/03/1980', '46 años'],
    ['20/12/2026', '3 días'], ['22/12/2026', '1 día'], ['23/12/2026', '0 días'], ['23/11/2026', '1 mes'], ['24/11/2026', '29 días'], ['10/02/2025', '22 meses'], ['23/12/2024', '2 años'],
    ['12/03/198', 'ver formulario'], ['31/02/1980', 'ver formulario'], ['01/01/2030', 'ver formulario'], ['12/03/1080', 'ver formulario'], ['1980', 'ver formulario'],
    ['marzo 12 de 1980', 'ver formulario'], ['12 de marzo del 80', 'ver formulario'], ['12/03', 'ver formulario'], ['45 años CC 1234567890', 'ver formulario']
  ].forEach(function (c) { assert.strictEqual(edadSinFecha_(c[0], hoy), c[1], JSON.stringify(c[0])); });
});

prueba('un reporte envia un correo y un WhatsApp con el mismo texto', function () {
  notificarNuevaRespuesta(evento({ 'Marca temporal': '22/12/2026 10:00:00' }, FORM_ACTUAL));
  assert.strictEqual(correos.length, 1);
  assert.strictEqual(correos[0].para.split(',').length, 4);
  assert.strictEqual(whatsapp.length, 1);
  assert.strictEqual(whatsapp[0].chatId, GRUPO);
  assert.ok(whatsapp[0].message.indexOf(correos[0].cuerpo) > -1);
});

prueba('sin respuestas del formulario no se envia nada', function () {
  [undefined, {}, { namedValues: {} }, evento({ 'Marca temporal': '22/12/2026 10:00:00', 'Dirección de correo electrónico': 'x@ejemplo.invalid' }, {})].forEach(function (e) { notificarNuevaRespuesta(e); });
  enviarAlertaWhatsApp();
  assert.strictEqual(correos.length + whatsapp.length, 0);
});

prueba('un error de conexion no muestra el token', function () {
  errorDeRed = true;
  notificarNuevaRespuesta(evento({}, FORM_ACTUAL));
  assert.strictEqual(correos.length, 2, 'el caso sale por correo y se avisa el fallo');
  assert.ok(correos[1].asunto.indexOf('FALLO DE ENVIO') === 0 && correos[1].cuerpo.indexOf('[oculto]') > -1);
  assert.ok((JSON.stringify(correos) + registro.join('\n')).indexOf(TOKEN) < 0);
});

prueba('un rechazo de GREEN-API se avisa por correo', function () {
  respuestaHttp = 466;
  notificarNuevaRespuesta(evento({}, FORM_ACTUAL));
  assert.strictEqual(correos[1].cuerpo, 'WhatsApp: GREEN-API respondio HTTP 466');
});

prueba('las funciones de prueba del editor no envian', function () {
  global.Utilities = { sleep: function () {} };
  testConstruccionMensaje(); enviarEjemploAlGrupo(); enviarCasosReales();
  assert.strictEqual(correos.length + whatsapp.length, 0);
  assert.strictEqual(registro.length, 5);
  assert.ok(registro[0].indexOf(': -') < 0, 'el caso ficticio usa las preguntas del formulario actual');
});

console.log(total + ' pruebas correctas. Ejemplo del mensaje:\n');
console.log(construirMensajeDesdeEvento(eventoDePrueba()));
