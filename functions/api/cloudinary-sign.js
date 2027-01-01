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
 * Genera la firma SHA-1 requerida por Cloudinary usando Web Crypto API
 * (compatible con Cloudflare Pages Functions sin flags adicionales).
 */
export async function signCloudinaryParamsWeb(params, apiSecret) {
  if (!apiSecret) throw new Error('Falta CLOUDINARY_API_SECRET')
  const sorted = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&')
  const data = new TextEncoder().encode(`${sorted}${apiSecret}`)
  const hashBuffer = await crypto.subtle.digest('SHA-1', data)
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function verifyFirebaseIdToken(idToken, { apiKey, adminEmail, fetcher = fetch } = {}) {
  if (!idToken || !apiKey || !String(adminEmail || '').trim()) return null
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
  if (user.email.toLowerCase() !== adminEmail.trim().toLowerCase()) return null
  return user
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export async function onRequestPost({ request, env }) {
  const authHeader = request.headers.get('authorization') || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!idToken) return json(401, { error: 'Falta token de autorización' })

  const firebaseApiKey = env.VITE_FIREBASE_API_KEY || env.FIREBASE_API_KEY || ''
  const adminEmail = env.ADMIN_EMAIL || env.VITE_ADMIN_EMAIL || ''
  const cloudName = env.VITE_CLOUDINARY_CLOUD_NAME || env.CLOUDINARY_CLOUD_NAME || ''
  const apiKey = env.CLOUDINARY_API_KEY || ''
  const apiSecret = env.CLOUDINARY_API_SECRET || ''

  if (!cloudName || !apiKey || !apiSecret || !firebaseApiKey || !adminEmail) {
    return json(500, { error: 'Falta configuración de Cloudinary, Firebase o ADMIN_EMAIL en el servidor' })
  }

  try {
    const user = await verifyFirebaseIdToken(idToken, { apiKey: firebaseApiKey, adminEmail })
    if (!user) return json(403, { error: 'Usuario no autorizado' })

    let payload = {}
    try {
      payload = await request.json()
    } catch {
      return json(400, { error: 'JSON inválido' })
    }

    const folder = typeof payload?.folder === 'string' ? payload.folder.trim() : 'anthalis/productos'
    if (!isAllowedFolder(folder)) {
      return json(400, { error: 'Carpeta de destino no permitida' })
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const signature = await signCloudinaryParamsWeb({ folder, timestamp }, apiSecret)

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

export async function onRequest(context) {
  if (context.request.method === 'POST') {
    return onRequestPost(context)
  }
  return json(405, { error: 'Método no permitido' })
}
