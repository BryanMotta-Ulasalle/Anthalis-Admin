import { cloudinaryImageUrl } from '../utils/imageSource.js'

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const MAX_INPUT_BYTES = 15 * 1024 * 1024

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo leer la imagen seleccionada'))
    }
    img.src = objectUrl
  })
}

/**
 * Redimensiona proporcionalmente (máx. 1254px) y convierte la imagen a WebP
 * en el propio navegador para ahorrar cuota de Cloudinary y acelerar la carga móvil.
 */
export async function compressImageToWebp(file, { maxSize = 1254, quality = 0.86 } = {}) {
  if (!file) throw new Error('Selecciona una imagen')
  if (file.type && !ACCEPTED_TYPES.has(file.type)) {
    throw new Error('Formato no compatible. Usa JPG, PNG, WebP o AVIF')
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('La imagen supera el límite de 15 MB')
  }
  if (typeof document === 'undefined') return file

  const img = await loadImageElement(file)
  const scale = Math.min(1, maxSize / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
  const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale))
  const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('El navegador no pudo procesar la imagen')
  ctx.drawImage(img, 0, 0, width, height)

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob) throw new Error('No se pudo comprimir la imagen a WebP')

  const baseName = (file.name || 'imagen').replace(/\.[^.]+$/, '')
  return new File([blob], `${baseName}.webp`, { type: 'image/webp' })
}

async function requestUploadSignature({ folder, idToken, signEndpoint, fetcher }) {
  const endpoints = signEndpoint
    ? [signEndpoint]
    : ['/api/cloudinary-sign', '/.netlify/functions/cloudinary-sign']

  let lastError = 'No se pudo autorizar la subida de imagen'
  for (const endpoint of endpoints) {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ folder }),
    })
    const contentType = response.headers?.get?.('content-type') || ''
    if (response.status === 404 || (!contentType.includes('application/json') && response.ok)) {
      continue
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(data.error || lastError)
    }
    return data
  }
  throw new Error(lastError)
}

/**
 * Solicita una firma temporal a la función serverless (Cloudflare Pages o Netlify)
 * y sube la imagen directo a Cloudinary.
 */
export async function uploadImageToCloudinary(
  file,
  {
    folder = 'anthalis/productos',
    getIdToken,
    signEndpoint = '',
    fetcher = fetch,
  } = {},
) {
  if (typeof getIdToken !== 'function') {
    throw new Error('Falta autenticación para subir imágenes')
  }

  const prepared = await compressImageToWebp(file)
  const idToken = await getIdToken()
  if (!idToken) throw new Error('Tu sesión expiró; vuelve a iniciar sesión')

  const signData = await requestUploadSignature({ folder, idToken, signEndpoint, fetcher })

  const formData = new FormData()
  formData.append('file', prepared)
  formData.append('api_key', signData.apiKey)
  formData.append('timestamp', String(signData.timestamp))
  formData.append('folder', signData.folder)
  formData.append('signature', signData.signature)

  const uploadResponse = await fetcher(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/image/upload`,
    { method: 'POST', body: formData },
  )

  const uploadData = await uploadResponse.json().catch(() => ({}))
  if (!uploadResponse.ok || !uploadData.secure_url) {
    throw new Error(uploadData.error?.message || 'Error al subir la imagen a Cloudinary')
  }

  const safeUrl = cloudinaryImageUrl(uploadData.secure_url)
  if (!safeUrl) throw new Error('Cloudinary devolvió una URL inválida')
  return safeUrl
}
