import test from 'node:test'
import assert from 'node:assert/strict'
import { isAllowedFolder, signCloudinaryParams, verifyFirebaseIdToken } from '../netlify/functions/cloudinary-sign.js'
import { signCloudinaryParamsWeb } from '../functions/api/cloudinary-sign.js'
import { validateSection } from '../src/utils/content.js'

test('isAllowedFolder solo permite carpetas de Anthalis', () => {
  assert.equal(isAllowedFolder('anthalis/productos'), true)
  assert.equal(isAllowedFolder('anthalis/momentos'), true)
  assert.equal(isAllowedFolder('otra/carpeta'), false)
  assert.equal(isAllowedFolder(''), false)
})

test('signCloudinaryParams y signCloudinaryParamsWeb generan la misma firma SHA-1', async () => {
  const sig = signCloudinaryParams({ timestamp: 1700000000, folder: 'anthalis/productos' }, 'mi-secreto')
  const webSig = await signCloudinaryParamsWeb({ folder: 'anthalis/productos', timestamp: 1700000000 }, 'mi-secreto')
  assert.equal(sig.length, 40)
  assert.equal(webSig, sig)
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
