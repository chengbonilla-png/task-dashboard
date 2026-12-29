# Wealth Bot

Tutor de educación financiera en español. Explica, muestra fuentes y enseña a comprobarlas para que cada estudiante aprenda a investigar por su cuenta.

- **Preguntar:** chat con IA y búsqueda web.
- **Calcular:** interés compuesto, meta de ahorro y pago de deuda. Lo calcula el programa, no la IA.
- **Investigar:** guía de seis pasos para comprobar cualquier consejo de dinero.

El interruptor **ES | EN** cambia la página, las calculadoras y el idioma de las respuestas. La página recuerda la elección en ese navegador. Las respuestas ya escritas no se traducen.

Si cambias un texto en `public/index.html`, cambia también su traducción en `public/i18n.js`.

## Cambiar el público

El bot supone lectores de Centro y Suramérica en español, y de Estados Unidos y países africanos en inglés. Se cambia en `AUDIENCE`, dentro de `lib/prompt.mjs`.

## Añadir tu material

Pega tus clases o guías en `lib/material.mjs` y vuelve a publicar. No incluyas datos privados: el bot puede repetir ese contenido.

## Publicar en Netlify

1. Crea un proyecto desde este repositorio y elige `wealth-bot` como **Base directory**.
2. Publica en producción. AI Gateway se activa después del primer despliegue de producción y usa los créditos del plan, sin claves propias.
3. Haz una pregunta de prueba y revisa el consumo de créditos.

Para cambiar el modelo de IA, define la variable `WEALTH_BOT_MODEL` en Netlify y vuelve a publicar.

## Límites y privacidad

- Hasta 8 preguntas por minuto por conexión. Varias personas en la misma red wifi comparten ese límite. Se cambia en `netlify/functions/chat.mjs`.
- No hay tope diario ni mensual de gasto en la app: vigila los créditos en Netlify.
- La app no guarda conversaciones. Las preguntas se envían al proveedor de IA para responder.
- Es contenido educativo, no asesoría financiera.

## Pruebas

`npm test` (no necesita instalar nada).
