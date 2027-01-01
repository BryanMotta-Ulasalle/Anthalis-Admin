import test from 'node:test'
import assert from 'node:assert/strict'
import { isAllowedFolder, signCloudinaryParamsWeb, verifyFirebaseIdToken } from '../functions/api/cloudinary-sign.js'
import { computeImageCrop } from '../src/lib/cloudinaryUpload.js'
import { validateSection } from '../src/utils/content.js'

test('isAllowedFolder solo permite carpetas de Anthalis', () => {
  assert.equal(isAllowedFolder('anthalis/productos'), true)
  assert.equal(isAllowedFolder('anthalis/momentos'), true)
  assert.equal(isAllowedFolder('otra/carpeta'), false)
  assert.equal(isAllowedFolder(''), false)
})

test('signCloudinaryParamsWeb genera firma SHA-1 determinista independiente del orden', async () => {
  const sigA = await signCloudinaryParamsWeb({ timestamp: 1700000000, folder: 'anthalis/productos' }, 'mi-secreto')
  const sigB = await signCloudinaryParamsWeb({ folder: 'anthalis/productos', timestamp: 1700000000 }, 'mi-secreto')
  assert.equal(sigA.length, 40)
  assert.equal(sigA, sigB)
})

test('verifyFirebaseIdToken valida correo administrador', async () => {
  const fetcher = async () => ({
    ok: true,
    async json() {
      return { users: [{ email: 'admin@anthalis.pe' }] }
    },
  })

  const ok = await verifyFirebaseIdToken('tok', {
    apiKey: 'key',
    adminEmail: 'ADMIN@anthalis.pe',
    fetcher,
  })
  assert.equal(ok.email, 'admin@anthalis.pe')

  const denied = await verifyFirebaseIdToken('tok', {
    apiKey: 'key',
    adminEmail: 'otro@anthalis.pe',
    fetcher,
  })
  assert.equal(denied, null)

  const missingAdmin = await verifyFirebaseIdToken('tok', {
    apiKey: 'key',
    adminEmail: '',
    fetcher,
  })
  assert.equal(missingAdmin, null)
})

test('momentos admite enlaces HTTPS públicos de Cloudinary además de claves locales', () => {
  const rows = validateSection('momentos', [
    {
      id: 'momento-cloud',
      descripcion: 'Entrega especial en Cayma.',
      imagen: 'https://res.cloudinary.com/demo/image/upload/v1/anthalis/momentos/ramo.webp',
      orden: '1',
      visible: 'SI',
      catalogo: '2027',
    },
  ])
  assert.equal(rows[0].imagen, 'https://res.cloudinary.com/demo/image/upload/v1/anthalis/momentos/ramo.webp')
})

test('computeImageCrop calcula redimensión proporcional y recorte cuadrado 1:1 centrado', () => {
  const prop = computeImageCrop(2000, 1000, { maxSize: 1000, squareCrop: false })
  assert.deepEqual(prop, { sx: 0, sy: 0, sw: 2000, sh: 1000, dw: 1000, dh: 500 })

  const squareLand = computeImageCrop(1600, 1200, { maxSize: 1000, squareCrop: true })
  assert.deepEqual(squareLand, { sx: 200, sy: 0, sw: 1200, sh: 1200, dw: 1000, dh: 1000 })

  const squarePort = computeImageCrop(800, 1200, { maxSize: 1254, squareCrop: true })
  assert.deepEqual(squarePort, { sx: 0, sy: 200, sw: 800, sh: 800, dw: 800, dh: 800 })
})
