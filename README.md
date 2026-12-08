# La ruleta del intercambio

Proyecto web en español, adaptable a celular y computadora. Incluye frontend HTML/CSS/JavaScript, una Netlify Function, almacenamiento persistente mediante Netlify Blobs y pruebas de lógica. No requiere React ni un servicio externo de base de datos.

## Actualizar el proyecto existente (versión 2)

Esta versión elimina Netlify Database y sus migraciones, que provocaban el error `createSiteDatabase: 403 database feature not available for this account`.

1. Descomprime el ZIP. En tu repositorio existente, elimina **la carpeta `netlify/database/` completa** y cualquier `package-lock.json` antiguo que todavía corresponda a la versión 1 (puedes regenerarlo con `npm install`). Copia todo el contenido de `ruleta-intercambio-v2/` en la raíz del repositorio, reemplazando los archivos existentes. Comprueba que `package.json` solo declare `@netlify/blobs` como dependencia y que `lib/blob-repo.mjs` exista.
2. Haz commit y push a la rama que Netlify ya tiene conectada (por ejemplo, `master`). Si usas GitHub web, puedes borrar la migración SQL desde su página y subir los nuevos archivos con Add file > Upload files. No hace falta crear otro repositorio ni otro proyecto.
3. En Netlify, abre Deploys y ejecuta el nuevo despliegue, preferiblemente con Clear cache and deploy site. `netlify.toml` define publicación `public`, funciones `netlify/functions` y Node 22; no requiere un comando de build.
4. Netlify Blobs se configura automáticamente en las Functions. No necesita una conexión PostgreSQL, claves manuales ni migraciones. Debe estar disponible en tu cuenta; consulta sus límites de uso. No se ha podido comprobar tu cuenta desde aquí.
5. Abre el enlace de producción antes de compartirlo. Agrega los nombres y crea una contraseña de administración de al menos ocho caracteres. Conserva la contraseña: no existe recuperación automática. Esta versión utiliza un almacén nuevo; no importa datos de la versión 1.
6. Comparte el mismo enlace de producción. No uses un deploy preview para hacer pruebas de escritura: los almacenes de sitio de Blobs se comparten entre contextos de despliegue del mismo sitio.

Para un proyecto nuevo, conecta un repositorio que contenga estos archivos desde Add new project > Import an existing project. No uses Netlify Drop con solo `public/`, pues faltaría el servidor.

Documentación oficial: https://docs.netlify.com/build/data-and-storage/netlify-blobs/.

## Probar localmente sin almacenamiento externo

Con Node.js 22 o superior instalado, abre una terminal dentro de la carpeta y ejecuta:

```sh
npm test
npm run demo
```

Abre http://localhost:8888 en dos navegadores o en una ventana normal y otra privada. La demo usa el mismo motor de reglas y HTTP que la versión desplegada, pero conserva los datos en memoria del proceso local; al cerrarlo, se pierden. No uses este modo como servidor de producción. Para probar la integración nativa de Netlify, instala dependencias (`npm install`), vincula tu proyecto con Netlify CLI y usa `netlify dev` siguiendo las instrucciones de Netlify Blobs. La integración desplegada utiliza Blobs, no la memoria de la demo.

## Cómo usarlo

- Configura entre 2 y 80 participantes, con nombres distintos (usa apellidos o iniciales si es necesario).
- Cada persona selecciona su propio nombre, gira la ruleta y ve una propuesta. Si es su nombre, no aparece el botón Aceptar; puede girar de nuevo. También puede repetir un giro antes de confirmar otra propuesta.
- Al pulsar Aceptar, se guarda la asignación en el servidor; ese nombre se retira de los disponibles y el participante ya no puede confirmar otra asignación. Si dos personas vieron el mismo nombre, solo una puede confirmarlo; la otra deberá girar nuevamente.
- El motor omite propuestas no propias que impedirían completar el intercambio sin autoasignaciones. Esto evita el problema de que la última persona quede con su propio nombre como única opción.
- La lista y el progreso se actualizan cada 5 segundos mientras la pestaña esté visible, al regresar a ella y después de las acciones. No requiere compartir dispositivo.
- El resultado se puede consultar otra vez seleccionando el nombre confirmado desde el mismo navegador. Se usa un identificador aleatorio de navegador; no se guardan las asignaciones de todos en el almacenamiento del cliente.
- Para pruebas, abre Administración y pruebas, escribe tu contraseña y pulsa Reiniciar sorteo. Conserva la lista, elimina las asignaciones y caduca los giros anteriores para todos. Editar participantes permite sustituir la lista e iniciar otra ronda.

## Arquitectura y límites

La función almacena cada nueva versión completa del estado en un objeto inmutable con clave `state/vN`, dentro del almacén `ruleta-intercambio-v2`. Lee con consistencia fuerte y usa escrituras de creación exclusiva (`onlyIfNew`) para que dos peticiones no puedan crear la misma versión. La petición perdedora vuelve a leer y validar. No se sobrescribe un objeto compartido ni se utiliza un puntero mutable. El historial de versiones es interno, crece con las confirmaciones y los reinicios y no se elimina al reiniciar; el reset invalida la ronda anterior y elimina sus asignaciones de la vista activa, no del historial almacenado. No borres claves individuales del almacén: deben ser consecutivas. Para eliminar completamente los datos, detén el uso de la aplicación y elimina el almacén completo desde Netlify. El resultado de un giro viene firmado desde el servidor, vinculado a su ronda y navegador, y caduca en 15 minutos. No elimina el nombre hasta la confirmación. Las respuestas no se cachean.

El proyecto está pensado para un grupo de confianza: las personas seleccionan su nombre sin autenticación individual, y quienes conocen el enlace ven la lista de participantes y los nombres disponibles. El servidor no publica la relación completa de asignaciones; aun así, el progreso puede permitir inferencias, especialmente en grupos pequeños. No garantiza anonimato fuerte ni reparto uniforme entre todas las permutaciones posibles (se permiten reintentos). No hay recuperación del resultado en otro navegador sin su identificador. Si se borra el almacenamiento del navegador, puede requerirse reiniciar el sorteo para recuperar una asignación perdida. Configura el sitio antes de compartirlo; la primera persona que abra la configuración inicial puede crear el intercambio. El reset y la edición requieren contraseña. Para uso no confiable, añade autenticación individual, control de acceso y limitación de intentos.

## Archivos

- `public/`: interfaz y ruleta animada.
- `netlify/functions/exchange.mjs`: endpoint de servidor y acceso a Netlify Blobs.
- `lib/blob-repo.mjs`: almacenamiento de versiones inmutables y control de concurrencia.
- `lib/game.mjs`: reglas, validación y firma de giros.
- `tests/game.test.mjs`: pruebas automáticas.
- `demo.mjs`: servidor de demostración local.
- `netlify.toml`: configuración de Netlify.

## Verificación realizada

Doce pruebas locales pasaron (nueve de lógica y API, tres del adaptador Blobs con almacenamiento simulado). Se verificó la sintaxis JavaScript. No se ha desplegado en tu cuenta Netlify ni probado la conexión real con Blobs. La prueba de navegador no se ha completado en este entorno; prueba la interfaz con el modo demo o al publicar. Si la página indica error de almacenamiento, abre los registros de la función `exchange` en Netlify para diagnosticarlo.
