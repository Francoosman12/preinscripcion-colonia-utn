import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import Admin from '../models/Admin.js'

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Configurá MONGODB_URI en server/.env antes de crear la cuenta.')
  await mongoose.connect(process.env.MONGODB_URI)
  const prompt = createInterface({ input: stdin, output: stdout })
  try {
    const name = (await prompt.question('Nombre del administrador: ')).trim()
    const email = (await prompt.question('Correo del administrador: ')).trim().toLowerCase()
    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Ingresá un nombre y un correo válidos.')
    const existing = await Admin.exists({ email })
    if (existing) throw new Error('Ya existe una cuenta con ese correo. No se modificó.')
    const password = await prompt.question('Contraseña (mínimo 12 caracteres; se verá mientras escribís): ')
    if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) throw new Error('La contraseña debe tener entre 12 y 72 bytes.')
    const confirmation = await prompt.question('Repetí la contraseña para confirmar: ')
    if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')
    const passwordHash = await bcrypt.hash(password, 12)
    await Admin.create({ name, email, passwordHash, role: 'administrator', permissions: ['enrollments:read', 'enrollments:create', 'enrollments:manage', 'medical:read', 'medical:manage'], active: true })
    console.log(`Cuenta administradora creada para ${email}.`)
  } finally {
    prompt.close()
    await mongoose.disconnect()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
