# Política de privacidad de Neveraldia

Última actualización: pendiente de fecha al publicar la app.

Neveraldia es una app para controlar nevera, congelador y despensa. Esta política explica qué datos se tratan y cuándo salen de tu móvil.

## Qué se guarda y dónde

Tus productos, cantidades, caducidades, historial, lista de la compra y ajustes se guardan **solo en tu móvil** (base de datos local). No hay cuentas ni registro, y no enviamos esos datos a ningún servidor nuestro de forma automática.

## Cuándo se envían datos fuera del móvil

Solo en estos casos, y siempre por una acción tuya:

1. **Escanear un código de barras.** Se envía el código a OpenFoodFacts (openfoodfacts.org) para obtener el nombre del producto. Se identifica la app con un nombre y un contacto técnico, no a ti.
2. **"Probar con IA" y "Sorpréndeme".** Cuando el sistema local no entiende una frase, o pides ideas de recetas, se envía a un servicio de IA (Google Gemini) a través de una función propia alojada en Vercel:
   - la frase que has escrito y nombres de productos (o, en "Sorpréndeme", los nombres de lo que caduca antes);
   - un identificador anónimo del dispositivo, solo para aplicar el límite diario de uso, y tu dirección IP, que el servidor usa para el mismo fin.
   No se envían fotos, ubicación, contactos ni otros datos personales. La app muestra un aviso antes de cada uso.
3. **Exportar copia de seguridad.** El texto se comparte con la app que tú elijas. Nosotros no lo recibimos.

**Aviso sobre el plan gratuito de Gemini:** los datos enviados a Gemini con el plan gratuito pueden ser utilizados por Google para mejorar sus modelos. No escribas información personal o sensible en las frases que envíes a la IA.

## Permisos

- **Cámara:** solo para leer códigos de barras. No se guardan fotos ni vídeo.
- **Notificaciones:** para avisarte de productos que caducan pronto. Se programan en tu móvil.

## Conservación y borrado

Todo se borra al desinstalar la app. Puedes exportar tus datos desde Ajustes. Las respuestas de la IA se guardan en caché en tu móvil durante un tiempo limitado. En el servidor solo se guardan contadores anónimos de uso diarios, que caducan solos.

## Cambios y contacto

Si esta política cambia, se actualizará aquí. Contacto: maikcode@protonmail.com.
