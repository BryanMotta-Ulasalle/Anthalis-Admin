import crypto from 'node:crypto'

const ALLOWED_FOLDERS = new Set([
  'anthalis/productos',
  'anthalis/colecciones',
  'anthalis/carrusel',
  'anthalis/momentos',
])

export function isAllowedFolder(folder) {
  return typeof folder === 'string' && ALLOWED_FOLDERS.has(folder)
}

/**
 * Genera la firma SHA-1 requerida por la API de subida firmada de Cloudinary.
 * Los parámetros se ordenan alfabéticamente antes de concatenar el API Secret.
 */
export function signCloudinaryParams(params, apiSecret) {
  if (!apiSecret) throw new Error('Falta CLOUDINARY_API_SECRET')
  const sorted = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&')
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex')
}

export async function verifyFirebaseIdToken(idToken, { apiKey, adminEmail, fetcher = fetch } = {}) {
  if (!idToken || !apiKey) return null
  const response = await fetcher(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  )
  if (!response.ok) return null
  const data = await response.json()
  const user = data?.users?.[0]
  if (!user?.email) return null
  if (adminEmail && user.email.toLowerCase() !== adminEmail.trim().toLowerCase()) return null
  return user
}

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body),
  }
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Método no permitido' })
  }

  const authHeader = event.headers?.authorization || event.headers?.Authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!idToken) return json(401, { error: 'Falta token de autorización' })

  const firebaseApiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || ''
  const adminEmail = process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || ''
  const cloudName = process.env.VITE_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || ''
  const apiKey = process.env.CLOUDINARY_API_KEY || ''
  const apiSecret = process.env.CLOUDINARY_API_SECRET || ''

  if (!cloudName || !apiKey || !apiSecret || !firebaseApiKey) {
    return json(500, { error: 'Falta configuración de Cloudinary o Firebase en el servidor' })
  }

  try {
    const user = await verifyFirebaseIdToken(idToken, { apiKey: firebaseApiKey, adminEmail })
    if (!user) return json(403, { error: 'Usuario no autorizado' })

    let payload = {}
    try {
      payload = event.body ? JSON.parse(event.body) : {}
    } catch {
      return json(400, { error: 'JSON inválido' })
    }

    const folder = typeof payload.folder === 'string' ? payload.folder.trim() : 'anthalis/productos'
    if (!isAllowedFolder(folder)) {
      return json(400, { error: 'Carpeta de destino no permitida' })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const signature = signCloudinaryParams({ folder, timestamp }, apiSecret)

    return json(200, {
      cloudName,
      apiKey,
      folder,
      timestamp,
      signature,
    })
  } catch {
    return json(500, { error: 'No se pudo generar la firma de subida' })
  }
}
