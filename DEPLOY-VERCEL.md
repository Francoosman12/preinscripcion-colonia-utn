# Despliegue completo en Vercel

El proyecto usa Vercel Services para desplegar el frontend Vite y la API Express en un solo deployment y dominio. La configuracion de ambos servicios y sus rutas esta en `vercel.json`. Los datos se guardan en MongoDB Atlas.

## Configuracion del proyecto

- Importar el repositorio en Vercel usando la raiz `./`.
- Seleccionar el preset **Services** para agrupar `app` y `server` en un solo proyecto.
- El servicio `app` ejecuta `npm install` y `npm run build`, y publica `dist`.
- El servicio `server` ejecuta su propio `npm install` desde `server/` y expone Express bajo `/api`.
- No configurar `VITE_API_URL` en produccion: el frontend usa `/api` en el mismo dominio.

## Variables de entorno de Vercel

Configurar en Production (y tambien Preview si se habilitan previews):

- `MONGODB_URI`: URI de MongoDB Atlas. Autorizar el acceso de red segun la configuracion de Atlas.
- `JWT_SECRET`: secreto aleatorio de al menos 32 caracteres.
- `FRONTEND_URL`: origen exacto del sitio, por ejemplo `https://tu-dominio.vercel.app`, sin `/` final. Para mas de un dominio, separar origenes con comas.
- `NODE_ENV`: `production`.
- `TRUST_PROXY_HOPS`: `1` para Vercel.

La aplicacion y el API son del mismo origen, por eso no se configura `VITE_API_URL`. El cliente usa cookies seguras para la sesion administrativa. Si se usa un dominio propio, agregar su origen exacto a `FRONTEND_URL`.

## Antes de abrir el sitio

1. En Atlas, crear una base de produccion y un usuario de base de datos con privilegios minimos sobre esa base.
2. Crear las variables anteriores en Vercel y desplegar.
3. Comprobar `https://tu-dominio.vercel.app/api/health`; debe responder con estado `ok` y base de datos `connected`.
4. Crear la primera cuenta administrativa localmente con `npm --prefix server run admin:create`, apuntando a la base de produccion, y luego retirar temporalmente esa URI del entorno local.
5. Probar preinscripcion, inicio/cierre de sesion, alta manual e impresion A4 en el deployment.

Las credenciales de Atlas y `JWT_SECRET` no se guardan en el repositorio ni en variables `VITE_*`. Los limites de `express-rate-limit` usan memoria y no se comparten entre instancias serverless; para trafico sostenido configurar limites del firewall de Vercel o un almacen de rate limit compartido.
