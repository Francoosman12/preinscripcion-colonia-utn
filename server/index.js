import app from './app.js'
import { connectDatabase } from './database.js'

const port = Number(process.env.PORT || 3001)
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0)

async function start() {
  if (process.env.NODE_ENV === 'production' && proxyHops === 0) throw new Error('En producción configurá TRUST_PROXY_HOPS según la cadena real del proxy.')
  if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) throw new Error('En producción configurá FRONTEND_URL con el origen exacto de la aplicación.')
  await connectDatabase()
  app.listen(port, () => console.log(`API disponible en http://localhost:${port}`))
}

export default app

if (!process.env.VERCEL) {
  start().catch((error) => {
    console.error('No se pudo iniciar la API:', error.name || 'Error', error.code || '')
    process.exit(1)
  })
}
