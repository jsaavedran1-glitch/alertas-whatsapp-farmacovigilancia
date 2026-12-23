# Alertas WhatsApp - Farmacovigilancia HDV

Bot de Google Apps Script que avisa por **WhatsApp** (vía [Green-API](https://green-api.com/en/)) y por **correo** cada vez que se reporta un evento adverso a medicamentos en el formulario **REPORTE FARMACOVIGILANCIA FOREAM** del Hospital Departamental de Villavicencio E.S.E. (HDV).

| Recurso | Enlace |
|---|---|
| Formulario | [REPORTE FARMACOVIGILANCIA FOREAM](https://docs.google.com/forms/d/1KOlHQzOW34i6Ph90Nkvy6T408tNaIOtWHI6YepBCNSw/edit) |
| Hoja de respuestas | [REPORTE FARMACOVIGILANCIA FOREAM (Respuestas)](https://docs.google.com/spreadsheets/d/1WtanrKDi_T7D1MvgwSKV2VpY88OLd_QVuWGGckzZXFc/edit) |
| Proyecto Apps Script | [Bot Farmacovigilancia](https://script.google.com/u/1/home/projects/1JPWTy92P23cn6pmGc3DHxbuWGK_envNBJexoqBS4PuenfDdHBALKASP4/edit) (vinculado a la hoja; archivo "Código") |
| Código en este repo | `Codigo.gs` |

## Cómo funciona

```mermaid
flowchart TD
    A["Un profesional diligencia el formulario<br/>REPORTE FARMACOVIGILANCIA FOREAM"] --> B["Google agrega una fila<br/>a la hoja de respuestas"]
    B --> C{"Activador instalable<br/>Al enviar el formulario"}
    C --> D["notificarNuevaRespuesta(e)"]
    D --> E["construirMensajeDesdeEvento(e)<br/>toma 7 datos del caso de e.namedValues"]
    E --> F["enviarAlertaWhatsApp(mensaje)"]
    F --> G["Agrega la firma arriba<br/>y el pie 'Ecosistema de Vigilancia Digital...' abajo"]
    G --> H["Green-API sendMessage<br/>al grupo GREENAPI_GROUP_CHATID"]
    H --> I["Grupo de WhatsApp<br/>Farmacovigilancia HDV"]
    E --> J["MailApp.sendEmail<br/>asunto NUEVO CASO DE FARMACOVIGILANCIA"]
    J --> K["Correo a 4 destinatarios<br/>institucionales"]

    style A fill:#1b2a4a,color:#fff
    style I fill:#1b2a4a,color:#fff
    style K fill:#1b2a4a,color:#fff
```

Paso a paso:

1. **Llega un reporte.** Al enviarse el formulario, Google agrega una fila a la hoja y dispara el activador instalable "Al enviar el formulario", que llama a `notificarNuevaRespuesta(e)`. No hay ningún proceso por reloj.
2. **Se arma el mensaje.** Si el evento llega sin respuestas (Google a veces dispara el activador con solo la marca temporal), no se envía nada. `construirMensajeDesdeEvento(e)` toma de `e.namedValues` los 7 datos de la tabla de abajo: busca la pregunta del formulario actual y, si viene vacía, la del anterior (`TITULOS_FOREAM`). Las mayúsculas y los espacios del título no importan. Un dato sin respuesta sale como `-`.
3. **Correo.** Envía el texto, sin firma ni pie, con `MailApp.sendEmail` a los destinatarios fijos del código (dirección técnica y químicos farmacéuticos).
4. **WhatsApp.** `enviarAlertaWhatsApp()` lee las credenciales de Propiedades del script, pone la firma en negrita arriba (`Bot Farmacovigilancia HDV` o lo que diga `GREENAPI_BOT_LABEL`) y el pie en cursiva abajo, y hace un `POST` a `sendMessage` de Green-API hacia el grupo.

> Si falla uno de los dos envíos, el otro sale igual y llega un correo "FALLO DE ENVIO - Bot Farmacovigilancia" al primer destinatario. El token de Green-API nunca aparece en ese aviso ni en el registro.

### Datos del mensaje

| En el mensaje | Pregunta del formulario actual | Pregunta del formulario anterior |
|---|---|---|
| 👤 Nombre del Reportante | `Nombre del reportante` (opcional) | igual |
| 🎓 Profesión del Reportante | `Profesión del reportante` (opcional) | igual |
| 🎂 Edad del Paciente | `Edad o fecha de nacimiento del paciente` | `Edad del paciente en el momento del Evento Adverso Años/Meses/Días` |
| 📋 Diagnóstico del Paciente | `Diagnóstico principal del paciente` (opcional) | `Diagnóstico del paciente` |
| 💊 Medicamento Sospechoso (vía / frecuencia) | `Medicamento sospechoso` + `Vía de administración` + `Frecuencia de administración` | `Medicamentos sospechosos junto a la vía de administración (IV, SC, IM, etc.) y frecuencia de administración de los medicamentos formulados (6, 8, 12 H, dosis única o cada cuántos días).` |
| 🏥 Servicio donde Ocurrió el Evento | `Servicio donde ocurrió el evento` | `Servicio donde ocurrió el evento adverso` |
| 📝 Descripción del Evento | `Qué pasó` | `Descripción análisis del evento adverso` |

Estos títulos se verificaron contra el formulario y los encabezados de la hoja el 2026-12-23 (ver `CHANGELOG.md`). Si alguien edita el texto de una pregunta, ese dato empezará a salir como `-` sin ningún error: hay que agregar el título nuevo al comienzo de su lista en `TITULOS_FOREAM`.

La hoja conserva las columnas de los dos formularios, así que `Nombre del reportante` y `Profesión del reportante` están repetidas: el bot toma la primera respuesta no vacía.

La pregunta de edad también admite la fecha de nacimiento, que identifica al paciente y no debe salir en el aviso. `edadSinFecha_()` la convierte en edad (días, meses hasta los 23 y luego años). Lo que no reconoce como edad sale como `ver formulario`.

### Ejemplo (datos ficticios)

```
*Bot Farmacovigilancia HDV*

🚨 NUEVO CASO DE FARMACOVIGILANCIA 🚨

👤 Nombre del Reportante: Juan Pérez
🎓 Profesion del Reportante: Enfermero jefe
🎂 Edad del Paciente: 45 años
📋 Diagnostico del Paciente: Hipertensión arterial
💊 Medicamento Sospechoso (via / frecuencia): Losartán - oral - cada 12 horas
🏥 Servicio donde Ocurrio el Evento: Urgencias
📝 Descripcion del Evento: Hipotensión sintomática 30 minutos después de la administración

_Ecosistema de Vigilancia Digital del Servicio Farmacéutico HDV · Desarrollado por el QF Juan Pablo Saavedra_
```

## Configuración (Propiedades del script)

En el editor de Apps Script: **Configuración del proyecto → Propiedades del script**. Ninguna credencial va en el código: este repositorio es público.

| Propiedad | Obligatoria | Descripción |
|---|---|---|
| `GREENAPI_ID_INSTANCE` | sí | ID de la instancia de Green-API (compartida con los otros bots) |
| `GREENAPI_API_TOKEN` | sí | Token de la instancia (secreto) |
| `GREENAPI_API_URL` | sí | URL base de la API, ej. `https://7107.api.greenapi.com` |
| `GREENAPI_GROUP_CHATID` | sí | chatId del grupo de destino; siempre termina en `@g.us` |
| `GREENAPI_BOT_LABEL` | no | Firma en negrita al inicio del mensaje (por defecto `Bot Farmacovigilancia HDV`) |

Si falta alguna de las cuatro obligatorias, no se envía el WhatsApp (queda en el registro) y el correo sí sale.

### Grupos

| Grupo | chatId | Uso |
|---|---|---|
| Farmacovigilancia HDV | `120363427014560329@g.us` | **Producción** (desde el 02/12/2026) |
| Nuevo SF-HDV-SyD-InterSalud | `120363426937928040@g.us` | Retirado el 02/12/2026 |
| PRUEBA BOT | `120363412506101174@g.us` | Pruebas |

Para encontrar el chatId de un grupo sin riesgo de enviar nada, ejecutar `listarChatsGreenAPI()`: solo lee (`getChats`) y registra los grupos (`@g.us`) con su nombre.

## Activador

Ya está creado en el proyecto: **Activadores → `notificarNuevaRespuesta` · Desde la hoja de cálculo · Al enviar el formulario**. Debe existir uno solo; si hubiera dos, cada reporte llegaría duplicado.

## Funciones

| Función | ¿Envía algo? | Uso |
|---|---|---|
| `notificarNuevaRespuesta(e)` | Sí (WhatsApp + correo) | La llama el activador. Ejecutada a mano, sin `e`, no envía nada |
| `construirMensajeDesdeEvento(e)` | **No** | Arma el texto del mensaje |
| `enviarAlertaWhatsApp(mensaje)` | Sí | Envío a Green-API con firma y pie |
| `listarChatsGreenAPI()` | **No** | Lista los grupos visibles para la instancia |
| `eventoDePrueba()`, `eventoCaso1()`, `eventoCaso5()`, `eventoCaso7()` | **No** | Datos de prueba (ficticios, con las preguntas del formulario actual, y de 3 casos históricos sin el nombre de quien reportó) |
| `testConstruccionMensaje()` | **No** | Escribe en el registro el mensaje del caso ficticio |
| `enviarEjemploAlGrupo()` | No (en seco, desde 02/12/2026) | Registra el caso ficticio en el log sin enviarlo |
| `enviarCasosReales()` | No (en seco, desde 02/12/2026) | Registra los 3 casos históricos en el log sin enviarlos |

Antes de ejecutar cualquier función que envía, confirmar que `GREENAPI_GROUP_CHATID` apunta a PRUEBA BOT.

## Cómo se actualiza el bot

El editor de Apps Script **no** se sincroniza con GitHub. Para cambiar el bot:

1. Hacer el cambio en `Codigo.gs` en este repo y correr las pruebas locales.
2. Copiar el cambio al editor (archivo "Código" del proyecto Bot Farmacovigilancia) y guardar con Ctrl+S. No hace falta publicar: el activador usa siempre la última versión guardada.
3. Probar con `GREENAPI_GROUP_CHATID` en PRUEBA BOT antes de volver a producción.

Al pegar texto con tildes o emojis, el editor a veces los daña. Los textos nuevos se escriben con escapes `\u` (como el pie) o con `String.fromCodePoint()`.

## Pruebas locales (sin red ni credenciales)

```bash
node test/dry-run.js     # carga el Codigo.gs real: datos de los dos formularios, edad, evento vacío y fallos de envío
node test/pie-firma.js   # carga el Codigo.gs real y verifica que el mensaje termine con el pie
```

## Green-API compartida: cuidado con el cupo de chats

La instancia de Green-API es la misma para los 4 bots del Servicio Farmacéutico y está en el plan Developer (gratis). Ese plan **no limita mensajes, sino chats distintos por mes: 3**, contando los que escriben al número del bot; el contador se reinicia el día 1. Hoy se usan 2 (grupo de producción y PRUEBA BOT). Si se escribe a un cuarto chat, o alguien le escribe por privado al número del bot, Green-API responde 466 y **los 4 bots** dejan de enviar hasta el día 1.

| Bot | Qué lo dispara | Repositorio |
|---|---|---|
| Farmacovigilancia | Formulario FOREAM | este repositorio |
| Tecnovigilancia | Formulario FOREIA001 | [alertas-whatsapp-tecnovigilancia](https://github.com/jsaavedran1-glitch/alertas-whatsapp-tecnovigilancia) |
| PROA antimicrobianos | Formulario de antimicrobianos restringidos | [alertas-whatsapp-antimicrobianos](https://github.com/jsaavedran1-glitch/alertas-whatsapp-antimicrobianos) |
| Alertas INVIMA | Reloj (4 revisiones diarias) | [alertas-whatsapp-sanitarias-invima](https://github.com/jsaavedran1-glitch/alertas-whatsapp-sanitarias-invima) |

## Reglas

- **Solo a grupos.** El destino siempre termina en `@g.us`; nunca se envía a una persona (`@c.us`).
- **Ninguna credencial en el código.** Todo vive en Propiedades del script.
- **Pruebas solo en PRUEBA BOT**, nunca en el grupo de producción.

## Marco regulatorio de referencia

Resolución 4816 de 2008, algoritmo OMS-UMC de causalidad, Resolución 3100 de 2019.

## Ver también

`CLAUDE.md` (contexto operativo para asistentes de IA) y `CHANGELOG.md` (historial de cambios).
