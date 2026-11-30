# Colonia de Vacaciones UTN FRT

Inicio del sistema web de preinscripción para la temporada 2026/2027. El directorio estaba vacío al comenzar este trabajo; esta primera entrega establece el frontend y su página pública.

## Fase 1: arquitectura inicial

La solución mantiene frontend y backend separados para desplegarlos en Vercel y Railway. MongoDB Atlas será la persistencia. El navegador nunca será autoridad para los precios ni recibirá fichas médicas en endpoints públicos.

```text
src/
  components/       UI compartida (navegación, botones, tarjetas)
  pages/            Inicio, preinscripción, administración
  features/         flujos por dominio: enrollments, admin
  services/         cliente Axios y llamadas a la API
  schemas/           validación Zod reutilizable
  hooks/             estado y lógica de interfaz
  styles.css
server/              Express MVC: config, models, routes, controllers,
                     middleware, services, validators y utils
```

La portada pública está en `src/App.jsx`. La estructura de `server/` y las áreas de funcionalidades se propone como destino para las fases siguientes; todavía no se implementaron endpoints ni autenticación.

## Fase 2: formulario de preinscripción

`/preinscripcion` contiene un asistente de siete pasos con adulto responsable, vínculo UTN, uno o más alumnos, ficha médica individual, actividades, período/precio y consentimientos. Los datos se conservan en memoria mientras se avanza y retrocede; al recargar la página se descartan. No se escriben datos médicos en `localStorage` ni se envía información todavía.

Los importes y períodos para la interfaz están centralizados provisionalmente en `src/config/enrollment.js`. La tarifa comunitaria para familiares permanece desactivada y se muestra como pendiente de confirmación.

## API y persistencia

El backend está en `server/`, como servicio Express independiente. `POST /api/enrollments` valida el formulario, calcula los precios en el servidor, asigna un identificador y guarda la solicitud. Las fichas médicas se almacenan en una colección separada. No hay endpoints públicos para consultarlas; el GET por número de solicitud solo devuelve el resumen no médico.

### Desarrollo local

1. Copiá `server/.env.example` a `server/.env` y completá `MONGODB_URI` con tu conexión de Atlas. Agregá `http://localhost:5173` a la lista de IP autorizadas de Atlas y creá un usuario de base de datos con permisos sobre la base que usarás.
2. Agregá `JWT_SECRET` con un valor aleatorio largo (mínimo 32 caracteres) a `server/.env`. En una terminal ejecutá `npm.cmd run dev:api` (API en `http://localhost:3001`).
3. Copiá `.env.example` a `.env` en la raíz y ejecutá `npm.cmd run dev` (sitio en `http://localhost:5173`).
4. Creá la primera cuenta desde una terminal interactiva con `cd server` y `npm.cmd run admin:create`. El script solicita nombre, correo y la contraseña dos veces de forma visible para poder comparar que coincidan. No existe registro público.

La URI de MongoDB y `JWT_SECRET` son secretos: mantenelos en `server/.env` y en las variables de Railway, nunca en el frontend ni en el repositorio. En Railway configurá `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `NODE_ENV=production`, `TRUST_PROXY_HOPS=1` (un proxy de Railway; ajustalo solo si verificás una cadena distinta) y `PORT` (Railway provee `PORT`). Para despliegue combinado en Vercel (frontend y API), seguí DEPLOY-VERCEL.md.

El límite por IP depende de `TRUST_PROXY_HOPS`: usa el número real de proxies del proveedor. No lo pongas en `true`, porque confiaría cualquier `X-Forwarded-For`. La aplicación limita el tamaño de JSON, aplica rate limits antes del parseo, valida campos en el servidor y no guarda secretos en la compilación de Vite. En el despliegue combinado, la API y el frontend comparten origen y la CSP solo permite conexiones al mismo dominio.

Los contadores de `express-rate-limit` viven en memoria del proceso: se reinician al desplegar y no se comparten entre réplicas. Antes de escalar a varias réplicas, activá límites de tráfico en la capa de despliegue o configurá un almacén compartido. Los límites por IP reducen abuso común, pero no garantizan protección frente a tráfico distribuido; revisá también alertas y cuotas de MongoDB Atlas y Railway.

### Alcance de esta entrega

El formulario ya realiza el POST real y muestra el número y estado devueltos por la API. La sección administrativa está en `/admin/login`; ofrece indicadores, búsqueda y filtros, detalle de solicitudes, cambio de estado, notas internas, exportación CSV, alta manual y fichas A4. La API separa los registros médicos y requiere el permiso `medical:read` para consultarlos. Los textos de privacidad y consentimiento siguen identificados como borrador (`1.0-borrador`) para revisión institucional antes de publicar.

## Stack previsto

- Frontend: React, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React, React Hook Form y Zod.
- Backend: Node.js, Express, MongoDB/Mongoose, JWT, bcrypt, Helmet y express-rate-limit.
- Deploy: Vercel (frontend y API serverless) y MongoDB Atlas.

## Desarrollo local

```sh
npm install
npm run dev
```

Generar el bundle de producción con `npm run build`.

## Próximas fases

2. Wizard de preinscripción y validaciones.
3. API Express, modelos y cálculo de precios en backend.
4. Persistencia e integración.
5–6. Autenticación, administración, fichas médicas y exportación.
7. Revisión de seguridad, pruebas y preparación para deploy.

El diseño institucional es provisional y no inventa ni utiliza un logo oficial. Los términos, consentimientos y tratamiento de datos deberán ser revisados por la organización antes de publicar.
