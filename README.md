# La ruleta del intercambio

Proyecto web en español, adaptable a celular y computadora. Incluye frontend HTML/CSS/JavaScript, una Netlify Function, PostgreSQL mediante Netlify Database y pruebas de lógica. No requiere React ni un servicio externo de base de datos.

## Publicar en Netlify (recomendado: GitHub)

1. Descomprime el ZIP. Sube **todo el contenido** de la carpeta `ruleta-intercambio` a un repositorio de GitHub (incluye `netlify.toml`, `package.json`, `lib/`, `public/` y `netlify/`). No subas solamente `public/`.
2. En Netlify, selecciona **Add new project > Import an existing project** y conecta el repositorio.
3. Deja que Netlify lea `netlify.toml`: directorio de publicación `public`, funciones `netlify/functions`, Node 22; no es necesario un comando de compilación.
4. Pulsa Deploy. La dependencia `@netlify/database` y la migración SQL incluida permiten que Netlify aprovisione la base de datos y cree la tabla automáticamente. Si no se crea, comprueba Data & Storage > Database y la disponibilidad de Netlify Database en tu plan. Está disponible en planes basados en créditos; el uso puede generar consumo de créditos. La app no necesita que agregues claves de conexión manualmente cuando se usa la base nativa.
5. Abre el enlace de producción antes de compartirlo. Agrega los nombres (uno por línea) y crea una contraseña de administración de al menos ocho caracteres. Conserva esa contraseña: no existe recuperación automática.
6. Comparte el mismo enlace de producción con todos. No mezcles el enlace de preview con producción: Netlify Database puede aislar sus datos.

**No uses únicamente Netlify Drop para publicar la carpeta `public`**: eso no incluye la función ni la migración. Recomendamos el despliegue conectado a Git para que Netlify procese el proyecto completo.

Documentación oficial: https://docs.netlify.com/build/data-and-storage/netlify-database/getting-started/ y https://docs.netlify.com/build/data-and-storage/netlify-database/.

## Probar localmente sin base de datos

Con Node.js 22 o superior instalado, abre una terminal dentro de la carpeta y ejecuta:

```sh
npm test
npm run demo
```

Abre http://localhost:8888 en dos navegadores o en una ventana normal y otra privada. La demo usa el mismo motor de reglas y HTTP que la versión desplegada, pero conserva los datos en memoria del proceso local; al cerrarlo, se pierden. No uses este modo como servidor de producción. Para probar la integración nativa de Netlify, instala dependencias (`npm install`), vincula tu proyecto con Netlify CLI y usa `netlify dev` siguiendo las instrucciones de Netlify Database. La integración desplegada utiliza PostgreSQL, no la memoria de la demo.

## Cómo usarlo

- Configura entre 2 y 80 participantes, con nombres distintos (usa apellidos o iniciales si es necesario).
- Cada persona selecciona su propio nombre, gira la ruleta y ve una propuesta. Si es su nombre, no aparece el botón Aceptar; puede girar de nuevo. También puede repetir un giro antes de confirmar otra propuesta.
- Al pulsar Aceptar, se guarda la asignación en el servidor; ese nombre se retira de los disponibles y el participante ya no puede confirmar otra asignación. Si dos personas vieron el mismo nombre, solo una puede confirmarlo; la otra deberá girar nuevamente.
- El motor omite propuestas no propias que impedirían completar el intercambio sin autoasignaciones. Esto evita el problema de que la última persona quede con su propio nombre como única opción.
- La lista y el progreso se actualizan cada 5 segundos mientras la pestaña esté visible, al regresar a ella y después de las acciones. No requiere compartir dispositivo.
- El resultado se puede consultar otra vez seleccionando el nombre confirmado desde el mismo navegador. Se usa un identificador aleatorio de navegador; no se guardan las asignaciones de todos en el almacenamiento del cliente.
- Para pruebas, abre Administración y pruebas, escribe tu contraseña y pulsa Reiniciar sorteo. Conserva la lista, elimina las asignaciones y caduca los giros anteriores para todos. Editar participantes permite sustituir la lista e iniciar otra ronda.

## Arquitectura y límites

La función almacena la ronda, los nombres, las asignaciones y el hash de contraseña en una fila JSONB. Cada modificación usa un UPDATE condicional por versión (compare-and-swap) atómico en PostgreSQL; si otra petición modifica la fila, se vuelve a leer y validar. El resultado de un giro viene firmado desde el servidor, vinculado a su ronda y navegador, y caduca en 15 minutos. No elimina el nombre hasta la confirmación. Las respuestas no se cachean.

El proyecto está pensado para un grupo de confianza: las personas seleccionan su nombre sin autenticación individual, y quienes conocen el enlace ven la lista de participantes y los nombres disponibles. El servidor no publica la relación completa de asignaciones; aun así, el progreso puede permitir inferencias, especialmente en grupos pequeños. No garantiza anonimato fuerte ni reparto uniforme entre todas las permutaciones posibles (se permiten reintentos). No hay recuperación del resultado en otro navegador sin su identificador. Si se borra el almacenamiento del navegador, puede requerirse reiniciar el sorteo para recuperar una asignación perdida. Configura el sitio antes de compartirlo; la primera persona que abra la configuración inicial puede crear el intercambio. El reset y la edición requieren contraseña. Para uso no confiable, añade autenticación individual, control de acceso y limitación de intentos.

## Archivos

- `public/`: interfaz y ruleta animada.
- `netlify/functions/exchange.mjs`: endpoint de servidor y acceso a PostgreSQL.
- `netlify/database/migrations/`: esquema de la base de datos.
- `lib/game.mjs`: reglas, validación y firma de giros.
- `tests/game.test.mjs`: pruebas automáticas.
- `demo.mjs`: servidor de demostración local.
- `netlify.toml`: configuración de Netlify.

## Verificación realizada

Nueve pruebas de lógica y API pasaron localmente (incluyendo concurrencia simulada, privacidad de respuestas, autoasignación, finalización, reset y edición). Se verificó la sintaxis JavaScript. No se ha desplegado en una cuenta Netlify ni validado la conexión real a su PostgreSQL. La ejecución de la prueba de navegador fue bloqueada por la política del entorno de desarrollo; prueba la interfaz en tu navegador con el modo demo o al publicar.
