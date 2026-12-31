import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { fileURLToPath } from 'node:url'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { doc, getFirestore, setDoc } from 'firebase/firestore'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function loadEnvLocal() {
  const envPath = path.join(rootDir, '.env.local')
  if (!fs.existsSync(envPath)) {
    throw new Error('No se encontró .env.local en la raíz del proyecto.')
  }
  const env = {}
  for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) continue
    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    env[key] = value
  }
  return env
}

async function main() {
  const env = loadEnvLocal()
  const required = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
  ]
  const missing = required.filter(key => !env[key])
  if (missing.length) {
    throw new Error(`Faltan variables en .env.local: ${missing.join(', ')}`)
  }

  const catalogPath = path.join(rootDir, 'src', 'config', 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))

  const sectionArg = process.argv.find(arg => arg.startsWith('--section='))
  const targetSection = sectionArg ? sectionArg.slice('--section='.length).trim() : ''
  const allSections = Object.keys(catalog)
  if (targetSection && !allSections.includes(targetSection)) {
    throw new Error(
      `Sección desconocida "${targetSection}". Opciones válidas: ${allSections.join(', ')}`,
    )
  }
  const sectionsToSync = targetSection ? [targetSection] : allSections

  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: env.VITE_FIREBASE_APP_ID,
  })

  const auth = getAuth(app)
  const db = getFirestore(app)

  const rl = readline.createInterface({ input, output })
  try {
    const defaultEmail = env.VITE_ADMIN_EMAIL || ''
    const emailInput = await rl.question(
      defaultEmail
        ? `Correo admin de Firebase [${defaultEmail}]: `
        : 'Correo admin de Firebase: ',
    )
    const email = (emailInput.trim() || defaultEmail).trim()
    if (!email) throw new Error('Debes ingresar el correo del administrador.')

    const password = (await rl.question('Contraseña del admin en Firebase: ')).trim()
    if (!password) throw new Error('Debes ingresar la contraseña.')

    console.log('Iniciando sesión en Firebase Auth...')
    await signInWithEmailAndPassword(auth, email, password)

    const now = Date.now()

    for (const section of sectionsToSync) {
      const rows = Array.isArray(catalog[section]) ? catalog[section] : []
      await setDoc(doc(db, 'catalog', section), {
        rows,
        updatedAt: now,
      })
      console.log(`✓ catalog/${section} (${rows.length} filas)`)
    }

    await setDoc(doc(db, 'catalog', '_meta'), {
      version: now,
      sections: allSections,
      updatedAt: now,
    })
    console.log(`✓ catalog/_meta (version ${now})`)
    console.log(
      targetSection
        ? `\nSección "${targetSection}" sincronizada con éxito.`
        : '\nMigración completada con éxito.',
    )
    process.exit(0)
  } finally {
    rl.close()
  }
}

main().catch(error => {
  console.error('\nError en la migración:', error.message)
  process.exit(1)
})
