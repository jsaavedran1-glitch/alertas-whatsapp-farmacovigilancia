# Changelog

Todas las fechas en hora de Colombia (America/Bogota).

## [1.5.0] - 2026-12-23

### Corregido
- El formulario FOREAM cambió sus preguntas y el bot seguía leyendo los títulos anteriores: el siguiente aviso habría salido con edad, diagnóstico, medicamento, servicio y descripción en `-`. Ahora `TITULOS_FOREAM` lee las preguntas actuales y, si vienen vacías, las anteriores. El formato del mensaje no cambia.
- `Nombre del reportante` y `Profesión del reportante` están repetidas en la hoja: se toma la primera respuesta no vacía.

### Agregado
- `edadSinFecha_()`: la pregunta actual admite edad o fecha de nacimiento; al aviso solo sale la edad.
- Un evento sin respuestas (o la función ejecutada a mano) no envía correo ni WhatsApp, y `enviarAlertaWhatsApp()` sin mensaje tampoco.
- El token de Green-API se oculta en los errores de conexión.
- `test/dry-run.js` carga el `Codigo.gs` real (10 pruebas).

### Cambiado
- Los tres casos históricos ya no llevan el nombre de quien reportó; `eventoDePrueba()` usa las preguntas actuales.

## [1.4.0] - 2026-12-02

### Cambiado
- Destino: `GREENAPI_GROUP_CHATID` pasa de "Nuevo SF-HDV-SyD-InterSalud" a "Farmacovigilancia HDV" (`120363427014560329@g.us`). Cambio solo de propiedad.
- `notificarNuevaRespuesta()`: el correo se envía primero y el WhatsApp va en try/catch; si alguno falla se registra y se avisa por correo al primer destinatario ("FALLO DE ENVIO - Bot Farmacovigilancia"). Los destinatarios no cambian.
- `enviarAlertaWhatsApp(mensaje, esPrueba)`: lanza error si faltan credenciales o si GREEN-API no responde HTTP 200; con `esPrueba = true` solo registra el mensaje en seco.
- `enviarEjemploAlGrupo()` y `enviarCasosReales()` pasan a modo en seco (ya no envían al grupo de producción).
- Pie vigente en el repo: "Ecosistema de Vigilancia Digital del Servicio Farmacéutico HDV · Desarrollado por el QF Juan Pablo Saavedra" (producción lo usaba desde el 20/10; el repo estaba desactualizado). `Codigo.gs` queda idéntico al código en producción (SHA-256 d822837077da…).
- No se retiraron campos del mensaje (edad y diagnóstico se mantienen; pendiente de decisión).

## [1.3.0] - 2026-10-20

### Documentación (2026-10-21)
- README reescrito con el flujo completo del bot: diagrama, paso a paso, datos del mensaje con su pregunta de origen, ejemplo con datos ficticios, configuración, funciones (cuáles envían), cómo actualizar el bot desde el repo y el cupo de chats compartido de Green-API entre los 4 bots.

### Agregado
- Pie de firma en todos los mensajes de WhatsApp, en cursiva y debajo del cuerpo (mismo estilo que el bot de Alertas INVIMA): `_Bot diseñado por el QF Juan Pablo Saavedra · Servicio Farmacéutico HDV_`. Se agrega en `enviarAlertaWhatsApp()`, así que aplica a toda alerta que envíe el bot. El texto va con escapes `\u` para que las tildes no se corrompan al pegar en el editor de Apps Script. El correo electrónico no cambia.
- `test/pie-firma.js`: prueba en seco que carga el `.gs` real con Green-API simulado y verifica que el mensaje termine con el pie. No envía nada.

## [Auditoría - sin cambios de código] - 2026-08-02

Tras detectar y corregir en el Bot Tecnovigilancia un bug de espacios en blanco en los títulos del Google Form (que hacía que campo() no encontrara los valores y devolviera "—"), se auditó este bot para descartar el mismo problema.

Verificado: los 7 nombres de campo usados en campo() dentro de construirMensajeDesdeEvento(e) (Nombre del reportante, Profesión del reportante, Edad del paciente, Diagnóstico del paciente, Medicamentos sospechosos, Servicio donde ocurrió el evento, Descripción análisis del evento) coinciden de forma exacta, sin espacios sobrantes, con los títulos reales de las preguntas del Google Form. El Form tiene como destino la hoja de cálculo correcta. El trigger onFormSubmit hacia notificarNuevaRespuesta está correctamente configurado como único trigger activo. Prueba de solo lectura contra el último caso real del formulario, usando construirMensajeDesdeEvento de producción sin invocar envío: todos los campos salieron poblados correctamente.

Conclusión: no se detectó el mismo bug que en Tecnovigilancia. No se requirió ningún cambio de código. No se enviaron mensajes de prueba al grupo de WhatsApp ni correos durante esta auditoría.

## [1.2.0] - 2026-07-26

### Cambiado
- Se removió la línea "Revisar caso completo aquí:" y el enlace a la hoja de cálculo del mensaje de WhatsApp.
- Se agregaron emojis al mensaje (título y cada campo), usando `String.fromCodePoint()` para evitar corrupción de codificación.
- `GREENAPI_GROUP_CHATID` actualizado al chatId de producción "Nuevo SF-HDV-SyD-InterSalud" (`120363426937928040@g.us`), tras confirmarlo vía `listarChatsGreenAPI()`.

### Agregado
- `eventoCaso1()`, `eventoCaso5()`, `eventoCaso7()`: datos reales de 3 casos históricos del formulario, usados para pruebas de extremo a extremo.
- `enviarCasosReales()`: envía los 3 casos reales anteriores al grupo configurado, con `Utilities.sleep(2000)` entre envíos.
- Disparador instalable confirmado: `notificarNuevaRespuesta` en evento "Al enviar el formulario" desde la hoja de cálculo vinculada.

## [1.1.0] - 2026-07-26

### Agregado
- `listarChatsGreenAPI()`: función de solo lectura para descubrir chatIds de grupos de WhatsApp visibles para la instancia.
- `eventoDePrueba()`, `testConstruccionMensaje()`, `enviarEjemploAlGrupo()`: utilidades de prueba con datos ficticios.
- Pruebas realizadas exclusivamente contra el grupo "PRUEBA BOT" (`120363412506101174@g.us`).

## [1.0.0] - 2026-07-26

### Agregado
- Versión inicial: `notificarNuevaRespuesta(e)`, `construirMensajeDesdeEvento(e)`, `enviarAlertaWhatsApp(mensaje)`.
- Integración con Green-API (instancia compartida con el bot de Tecnovigilancia, Script Properties independientes).
- Envío de correo a destinatarios institucionales vía `MailApp.sendEmail`.
- 7 campos del formulario incluidos en el mensaje: reportante, profesión, edad, diagnóstico, medicamento sospechoso, servicio, descripción del evento.
