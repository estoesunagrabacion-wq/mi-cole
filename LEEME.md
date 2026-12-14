# Mi cole: puesta en marcha

Mi cole es una app web que muestra a cada alumno sus tareas, notas, fechas de entrega, materiales y avisos de Google Classroom. Corre entera en el navegador: no tiene servidor propio y no guarda datos de nadie. Solo lee, nunca modifica nada en Classroom.

Para verla sin configurar nada, abrí `index.html` (o la dirección publicada) y tocá «Ver con datos de ejemplo». También funciona agregando `?demo` al final de la dirección.

## Qué hay en la carpeta

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La página de la app |
| `styles.css` | El aspecto visual |
| `app.js` | El inicio de sesión con Google y la lectura de Classroom |
| `config.js` | El único archivo que hay que tocar: lleva tu ID de cliente |
| `demo.js` | Los datos de ejemplo |
| `manifest.webmanifest`, `sw.js`, `icons/` | Lo que permite instalarla en el celular como app |

## Paso 1: crear el proyecto en Google Cloud

1. Entrá a [console.cloud.google.com](https://console.cloud.google.com) con tu cuenta de Gmail (la misma con la que manejás tus aulas).
2. Arriba, en el selector de proyectos, elegí **Proyecto nuevo**. Ponele de nombre «Mi cole» y crealo.
3. Con el proyecto elegido, andá a **APIs y servicios › Biblioteca**, buscá **Google Classroom API** y tocá **Habilitar**.

## Paso 2: configurar la pantalla de consentimiento

Es la pantalla de Google donde el alumno acepta que la app lea sus datos.

1. Andá a **APIs y servicios › Pantalla de consentimiento de OAuth** (en algunas versiones de la consola se llama **Google Auth Platform**).
2. Tipo de usuario: **Externo**.
3. Completá el nombre de la app («Mi cole»), tu mail de contacto y el mail del desarrollador.
4. En **Acceso a los datos** (o **Permisos**), agregá estos cinco, todos de solo lectura:
   - `.../auth/classroom.courses.readonly`
   - `.../auth/classroom.coursework.me.readonly`
   - `.../auth/classroom.courseworkmaterials.readonly`
   - `.../auth/classroom.announcements.readonly`
   - `.../auth/classroom.topics.readonly`
5. En **Público** (o **Usuarios de prueba**), dejá la app **en prueba** y agregá los mails de Gmail de quienes la van a probar: el tuyo y los de los alumnos del piloto. Entran hasta 100.

En modo de prueba, Google muestra un aviso de que la app no está verificada y pide volver a iniciar sesión cada 7 días. Es normal; desaparece cuando la app se verifica (etapa de lanzamiento del plan).

## Paso 3: crear el ID de cliente

1. Andá a **APIs y servicios › Credenciales › Crear credenciales › ID de cliente de OAuth**.
2. Tipo de aplicación: **Aplicación web**.
3. En **Orígenes autorizados de JavaScript**, agregá las direcciones desde donde se va a abrir la app:
   - `http://localhost:8000` (para probarla en tu computadora)
   - `https://TU-USUARIO.github.io` (cuando la publiques en GitHub Pages; reemplazá por tu usuario)
4. No hace falta completar «URI de redireccionamiento».
5. Copiá el **ID de cliente** que te muestra (termina en `.apps.googleusercontent.com`).
6. Abrí `config.js` y pegalo entre las comillas, en lugar de `PEGAR-ACA-EL-ID-DE-CLIENTE.apps.googleusercontent.com`.

El ID de cliente no es secreto: está pensado para ir dentro de la página. Lo que nunca va en la app es un «secreto de cliente»; si la consola te muestra uno, no lo copies.

## Paso 4: probarla en tu computadora

El inicio de sesión de Google no funciona abriendo el archivo con doble clic; necesita una dirección `http://localhost`. Con Python instalado:

1. Abrí una terminal en la carpeta `mi-cole`.
2. Ejecutá `python -m http.server 8000`.
3. Abrí `http://localhost:8000` en el navegador y tocá **Iniciar sesión con Google**.

Si la cuenta con la que entrás es alumna de algún aula, vas a ver sus tareas reales. Con tu cuenta de profesor vas a ver las aulas donde figurás como alumno (si no hay ninguna, la app aparece vacía). Lo más práctico para probar es sumar una segunda cuenta de Gmail como alumna a un aula de prueba.

## Paso 5: publicarla en GitHub Pages

1. En GitHub, creá un repositorio nuevo (por ejemplo, `mi-cole`) y subí todos los archivos de la carpeta.
2. En el repositorio, andá a **Settings › Pages**, elegí la rama `main` y la carpeta `/ (root)`, y guardá.
3. A los pocos minutos queda publicada en `https://TU-USUARIO.github.io/mi-cole/`.
4. Verificá que `https://TU-USUARIO.github.io` esté en los orígenes autorizados del paso 3 (sin `/mi-cole` al final).

Desde el celular, los alumnos abren esa dirección y eligen **Agregar a la pantalla de inicio** (Android: menú de Chrome; iPhone: botón Compartir de Safari).

## Si algo falla

- **«Error 400: redirect_uri_mismatch» u «origin_mismatch»:** la dirección desde la que abriste la app no está en los orígenes autorizados del paso 3.
- **«Error 403: access_denied»:** la cuenta no está en la lista de usuarios de prueba del paso 2.
- **La app abre pero no muestra cursos:** la cuenta no es alumna de ningún aula activa.
- **Falta alguna sección (por ejemplo, materiales):** revisá que ese permiso esté agregado en el paso 2. Si falta uno, la app sigue andando con lo demás.
