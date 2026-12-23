function notificarNuevaRespuesta(e) {
  var destinatarios = "direcciontecnica@hdv.gov.co,farmacoytecnosydvillavo@gmail.com,qfaseguramientodecalidad@gmail.com,qfasistencialvcio@syd.com.co";
  var asunto = "NUEVO CASO DE FARMACOVIGILANCIA";
  if (!tieneRespuestas_(e)) {
    Logger.log("Evento sin respuestas del formulario: no se envia nada.");
    return;
  }
  var mensaje = construirMensajeDesdeEvento(e);
  var fallos = [];
  try {
    MailApp.sendEmail(destinatarios, asunto, mensaje);
  } catch (errCorreo) {
    fallos.push("correo: " + errCorreo.message);
  }
  try {
    enviarAlertaWhatsApp(mensaje);
  } catch (errWa) {
    fallos.push("WhatsApp: " + errWa.message);
  }
  if (fallos.length) {
    Logger.log("FALLO DE ENVIO: " + fallos.join(" | "));
    try {
      MailApp.sendEmail(destinatarios.split(",")[0], "FALLO DE ENVIO - Bot Farmacovigilancia", fallos.join("\n"));
    } catch (errAviso) {
      Logger.log("No se pudo enviar el aviso de fallo: " + errAviso.message);
    }
  }
}

// Preguntas del FOREAM que usa el aviso: primero el titulo del formulario actual y luego el del anterior.
// La hoja conserva las columnas de las dos versiones y algunos titulos estan repetidos.
var TITULOS_FOREAM = {
  reportante: ["Nombre del reportante"],
  profesion: ["Profesi\u00f3n del reportante"],
  edad: ["Edad o fecha de nacimiento del paciente", "Edad del paciente en el momento del Evento Adverso A\u00f1os/Meses/D\u00edas"],
  diagnostico: ["Diagn\u00f3stico principal del paciente", "Diagn\u00f3stico del paciente"],
  medicamento: ["Medicamento sospechoso"],
  via: ["V\u00eda de administraci\u00f3n"],
  frecuencia: ["Frecuencia de administraci\u00f3n"],
  medicamentoAnterior: ["Medicamentos sospechosos junto a la v\u00eda de administraci\u00f3n (IV, SC, IM, etc.) y frecuencia de administraci\u00f3n de los medicamentos formulados (6, 8, 12 H, dosis \u00fanica o cada cu\u00e1ntos d\u00edas)."],
  servicio: ["Servicio donde ocurri\u00f3 el evento", "Servicio donde ocurri\u00f3 el evento adverso"],
  descripcion: ["Qu\u00e9 pas\u00f3", "Descripci\u00f3n an\u00e1lisis del evento adverso"]
};

function normalizarTitulo_(titulo) {
  return String(titulo).normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

// { titulo normalizado: [respuestas no vacias] }
function respuestasPorTitulo_(e) {
  var valores = (e && e.namedValues) ? e.namedValues : {};
  var respuestas = {};
  Object.keys(valores).forEach(function(titulo) {
    var clave = normalizarTitulo_(titulo);
    var lista = [].concat(valores[titulo]).map(function(v) {
      return (v === null || v === undefined) ? "" : String(v).trim();
    }).filter(String);
    respuestas[clave] = (respuestas[clave] || []).concat(lista);
  });
  return respuestas;
}

// Primera respuesta no vacia entre los titulos dados, o "" si no hay.
function leerRespuesta_(respuestas, titulos) {
  for (var i = 0; i < titulos.length; i++) {
    var lista = respuestas[normalizarTitulo_(titulos[i])];
    if (lista && lista.length) return lista[0];
  }
  return "";
}

// Google a veces dispara el activador con solo la marca temporal; ejecutar la funcion a mano llega sin evento.
function tieneRespuestas_(e) {
  var respuestas = respuestasPorTitulo_(e);
  return Object.keys(respuestas).some(function(titulo) {
    return respuestas[titulo].length > 0 && titulo !== "marca temporal" && titulo !== "direcci\u00f3n de correo electr\u00f3nico";
  });
}

// La pregunta admite edad o fecha de nacimiento. La fecha identifica al paciente: al aviso solo sale la edad.
// Lo que no se reconoce como edad (fecha incompleta, anio suelto, posible documento) sale como "ver formulario".
function edadSinFecha_(texto, hoy) {
  var t = String(texto || "").trim();
  var bajo = t.toLowerCase();
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var MES = "(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|mayo?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t|tiembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)";
  var SEP = "\\s*[\\/.\\- ]\\s*";
  var a, m, d, f;
  if ((f = bajo.match(new RegExp("(?:^|\\D)(\\d{4})" + SEP + "(\\d{1,2})" + SEP + "(\\d{1,2})(?!\\d)")))) {
    a = +f[1]; m = +f[2]; d = +f[3];
  } else if ((f = bajo.match(new RegExp("(?:^|\\D)(\\d{1,2})" + SEP + "(\\d{1,2})" + SEP + "(\\d{4}|\\d{2})(?!\\d)")))) {
    d = +f[1]; m = +f[2]; a = +f[3];
  } else if ((f = bajo.match(new RegExp("(?:^|\\D)(\\d{1,2})[\\s\\/.\\-]*(?:de\\s+)?" + MES + "[\\s\\/.,\\-]+(?:del?\\s+)?(\\d{4})(?!\\d)")))) {
    d = +f[1]; m = MESES.indexOf(f[2].slice(0, 3)) + 1; a = +f[3];
  } else {
    return (/\d{4}|\d\s*\//.test(bajo) || new RegExp("(?:^|[^a-z])" + MES + "(?![a-z])").test(bajo)) ? "ver formulario" : t;
  }
  hoy = hoy || new Date();
  if (a < 100) a += (a > hoy.getFullYear() % 100) ? 1900 : 2000;
  var nacio = new Date(a, m - 1, d);
  var dias = Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - nacio) / 86400000);
  var meses = (hoy.getFullYear() - a) * 12 + hoy.getMonth() - (m - 1) - (hoy.getDate() < d ? 1 : 0);
  if (nacio.getMonth() !== m - 1 || nacio.getDate() !== d || dias < 0 || meses > 1440) return "ver formulario";
  if (meses >= 24) return Math.floor(meses / 12) + " a\u00f1os";
  if (meses >= 1) return meses + (meses === 1 ? " mes" : " meses");
  return dias + (dias === 1 ? " d\u00eda" : " d\u00edas");
}

function construirMensajeDesdeEvento(e) {
  var respuestas = respuestasPorTitulo_(e);
  function campo(nombre) {
    return leerRespuesta_(respuestas, TITULOS_FOREAM[nombre]);
  }
  var medicamento = [campo("medicamento"), campo("via"), campo("frecuencia")].filter(String).join(" - ") || campo("medicamentoAnterior");
  var emojiAlerta = String.fromCodePoint(0x1F6A8);
  var emojiPersona = String.fromCodePoint(0x1F464);
  var emojiProfesion = String.fromCodePoint(0x1F393);
  var emojiEdad = String.fromCodePoint(0x1F382);
  var emojiDiagnostico = String.fromCodePoint(0x1F4CB);
  var emojiMedicamento = String.fromCodePoint(0x1F48A);
  var emojiServicio = String.fromCodePoint(0x1F3E5);
  var emojiDescripcion = String.fromCodePoint(0x1F4DD);
  var mensaje = emojiAlerta + " NUEVO CASO DE FARMACOVIGILANCIA " + emojiAlerta + String.fromCharCode(10) + String.fromCharCode(10) +
    emojiPersona + " Nombre del Reportante: " + (campo("reportante") || "-") + String.fromCharCode(10) +
    emojiProfesion + " Profesion del Reportante: " + (campo("profesion") || "-") + String.fromCharCode(10) +
    emojiEdad + " Edad del Paciente: " + (edadSinFecha_(campo("edad")) || "-") + String.fromCharCode(10) +
    emojiDiagnostico + " Diagnostico del Paciente: " + (campo("diagnostico") || "-") + String.fromCharCode(10) +
    emojiMedicamento + " Medicamento Sospechoso (via / frecuencia): " + (medicamento || "-") + String.fromCharCode(10) +
    emojiServicio + " Servicio donde Ocurrio el Evento: " + (campo("servicio") || "-") + String.fromCharCode(10) +
    emojiDescripcion + " Descripcion del Evento: " + (campo("descripcion") || "-");
  return mensaje;
}

function enviarAlertaWhatsApp(mensaje, esPrueba) {
  if (esPrueba) {
    Logger.log("[EN SECO - no se envia] " + mensaje);
    return true;
  }
  if (!mensaje) {
    Logger.log("Sin mensaje: no se envia nada.");
    return false;
  }
  var props = PropertiesService.getScriptProperties();
  var idInstance = props.getProperty("GREENAPI_ID_INSTANCE");
  var apiToken = props.getProperty("GREENAPI_API_TOKEN");
  var chatId = props.getProperty("GREENAPI_GROUP_CHATID");
  if (!idInstance || !apiToken || !chatId) {
    Logger.log("Faltan credenciales de Green-API en Propiedades del script.");
    throw new Error("Faltan credenciales de Green-API en Propiedades del script.");
  }
  var firmaBot = props.getProperty("GREENAPI_BOT_LABEL") || "Bot Farmacovigilancia HDV";
  var pieBot = "_Ecosistema de Vigilancia Digital del Servicio Farmac\u00e9utico HDV \u00b7 Desarrollado por el QF Juan Pablo Saavedra_";
  var mensajeFirmado = "*" + firmaBot + "*" + String.fromCharCode(10) + String.fromCharCode(10) + mensaje + String.fromCharCode(10) + String.fromCharCode(10) + pieBot;
  var url = props.getProperty("GREENAPI_API_URL") + "/waInstance" + idInstance + "/sendMessage/" + apiToken;
  var payload = { chatId: chatId, message: mensajeFirmado };
  var options = { method: "post", contentType: "application/json", payload: JSON.stringify(payload), muteHttpExceptions: true };
  var response = pedirGreenApi_(url, options, apiToken);
  Logger.log(response.getResponseCode() + " " + response.getContentText());
  if (response.getResponseCode() !== 200) {
    throw new Error("GREEN-API respondio HTTP " + response.getResponseCode());
  }
}

// Un error de conexion trae la URL completa, que incluye el token: se oculta antes de registrarlo o avisarlo.
function pedirGreenApi_(url, opciones, token) {
  try {
    return UrlFetchApp.fetch(url, opciones);
  } catch (errRed) {
    throw new Error("GREEN-API sin respuesta: " + String(errRed.message).split(token).join("[oculto]"));
  }
}

function listarChatsGreenAPI() {
  var props = PropertiesService.getScriptProperties();
  var idInstance = props.getProperty("GREENAPI_ID_INSTANCE");
  var apiToken = props.getProperty("GREENAPI_API_TOKEN");
  var url = props.getProperty("GREENAPI_API_URL") + "/waInstance" + idInstance + "/getChats/" + apiToken;
  var response = pedirGreenApi_(url, { muteHttpExceptions: true }, apiToken);
  var chats = JSON.parse(response.getContentText());
  chats.forEach(function(c) {
    if (String(c.id).indexOf("@g.us") > -1) Logger.log((c.name || "(sin nombre)") + " -> " + c.id);
  });
}

function eventoDePrueba() {
  return { namedValues: {
    "Servicio donde ocurri\u00f3 el evento": ["Urgencias"],
    "Medicamento sospechoso": ["Losart\u00e1n 50 mg"],
    "V\u00eda de administraci\u00f3n": ["Oral"],
    "Frecuencia de administraci\u00f3n": ["Cada 12 horas"],
    "Qu\u00e9 pas\u00f3": ["Hipotensi\u00f3n sintom\u00e1tica 30 minutos despu\u00e9s de la administraci\u00f3n."],
    "Edad o fecha de nacimiento del paciente": ["45 a\u00f1os"],
    "Diagn\u00f3stico principal del paciente": ["Hipertensi\u00f3n arterial"],
    "Nombre del reportante": ["", "Nombre de ejemplo"],
    "Profesi\u00f3n del reportante": ["", "Enfermero jefe"]
  } };
}

function testConstruccionMensaje() {
  var mensajePrueba = construirMensajeDesdeEvento(eventoDePrueba());
  Logger.log(mensajePrueba);
}

function enviarEjemploAlGrupo() {
  var mensaje = construirMensajeDesdeEvento(eventoDePrueba());
  enviarAlertaWhatsApp(mensaje, true);
}

function eventoCaso1() {
  return { namedValues: {
    "Nombre del reportante": ["(reportante)"],
    "Profesión del reportante": ["ENFERMERO"],
    "Edad del paciente en el momento del Evento Adverso Años/Meses/Días": ["-"],
    "Diagnóstico del paciente": ["ECV TROMBOLIZADO"],
    "Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).": ["IV"],
    "Servicio donde ocurrió el evento adverso": ["UCIC C"],
    "Descripción análisis del evento adverso": ["PACIENTE A QUIEN SE ADMINISTRA 150 MCG DE MIDAZOLAM PARA ENTUBACION Y 7 MG DE MIDAZOLAM SIN GENERAL EFECTO DESEADO"]
  } };
}

function eventoCaso5() {
  return { namedValues: {
    "Nombre del reportante": ["(reportante)"],
    "Profesión del reportante": ["Anestesiolgo"],
    "Edad del paciente en el momento del Evento Adverso Años/Meses/Días": ["-"],
    "Diagnóstico del paciente": ["Emabarazo a termino"],
    "Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).": ["Subaracnoideo"],
    "Servicio donde ocurrió el evento adverso": ["Sala de cieugia"],
    "Descripción análisis del evento adverso": ["Anestesia raquídea fallida a pesar de realizar técnica sin ninguna dificultad anatómica ni clínica."]
  } };
}

function eventoCaso7() {
  return { namedValues: {
    "Nombre del reportante": ["(reportante)"],
    "Profesión del reportante": ["MEDICO GENERAL"],
    "Edad del paciente en el momento del Evento Adverso Años/Meses/Días": ["-"],
    "Diagnóstico del paciente": ["TROMBOCITOPENIA (D691)"],
    "Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).": ["TROMBOLADE"],
    "Servicio donde ocurrió el evento adverso": ["HOSPITALIZACION GENERAL"],
    "Descripción análisis del evento adverso": ["NO HAY RESPUESTA AL TRATAMIENTO A PESAR DE AUMENTO A DOSIS MAXIMA"]
  } };
}

function enviarCasosReales() {
  var casos = [eventoCaso1(), eventoCaso5(), eventoCaso7()];
  for (var i = 0; i < casos.length; i++) {
    var mensaje = construirMensajeDesdeEvento(casos[i]);
    enviarAlertaWhatsApp(mensaje, true);
    Utilities.sleep(2000);
  }
}
