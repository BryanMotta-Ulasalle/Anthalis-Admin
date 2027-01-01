import test from 'node:test'
import assert from 'node:assert/strict'
import { backup } from '../src/config/data.js'
import {
  createEmptyProduct,
  deleteProduct,
  duplicateProductDraft,
  filterAdminProducts,
  generateUniqueProductId,
  parseFlowerQuantities,
  parseFlowersAndColors,
  serializeFlowerQuantities,
  serializeFlowersAndColors,
  slugifyId,
  summarizeAdminProducts,
  toggleProductFlag,
  updateProductPriceInline,
  upsertProduct,
  validateProductDraftTabs,
} from '../src/features/admin/productModel.js'

test('slugifyId y generateUniqueProductId generan slugs limpios y únicos', () => {
  assert.equal(slugifyId('Suspiros · 05 (Edición)'), 'suspiros-05-edicion')
  const id = generateUniqueProductId('Suspiros 01', [{ id: 'suspiros-01' }, { id: 'suspiros-01-2' }])
  assert.equal(id, 'suspiros-01-3')
})

test('parseFlowersAndColors y serializeFlowersAndColors mantienen formato de Sheets', () => {
  const parsed = parseFlowersAndColors('Rosas: rojo, blanco | Tulipanes')
  assert.deepEqual(parsed, [
    { flower: 'Rosas', colors: ['rojo', 'blanco'] },
    { flower: 'Tulipanes', colors: [] },
  ])
  assert.equal(serializeFlowersAndColors(parsed), 'Rosas: rojo, blanco | Tulipanes')
})

test('parseFlowerQuantities y serializeFlowerQuantities mantienen formato válido', () => {
  const parsed = parseFlowerQuantities('Rosas: 12 unidades | Lirios: 3 flores')
  assert.deepEqual(parsed, [
    { flower: 'Rosas', amount: '12 unidades' },
    { flower: 'Lirios', amount: '3 flores' },
  ])
  assert.equal(serializeFlowerQuantities(parsed), 'Rosas: 12 unidades | Lirios: 3 flores')
})

test('upsertProduct crea, edita, valida y deleteProduct elimina sin mutar', () => {
  const base = backup.productos.slice(0, 3)
  const draft = {
    ...createEmptyProduct('suspiros'),
    nombre: 'Ramo Prueba Admin',
    precio: '120.00',
    flores_y_colores: 'Rosas: rojo',
  }

  const created = upsertProduct(base, draft)
  assert.equal(created.length, 4)
  assert.equal(created[0].id, 'ramo-prueba-admin')

  const edited = upsertProduct(created, { ...created[0], precio: '135.00', en_oferta: 'SI', precio_oferta: '115.00' }, created[0].id)
  assert.equal(edited[0].precio, '135.00')
  assert.equal(edited[0].precio_oferta, '115.00')

  const toggled = toggleProductFlag(edited, edited[0].id, 'visible')
  assert.equal(toggled[0].visible, 'NO')

  const removed = deleteProduct(toggled, edited[0].id)
  assert.equal(removed.length, 3)
})

test('filterAdminProducts filtra por texto, colección y estado', () => {
  const rows = [
    { ...createEmptyProduct('suspiros'), id: 'a', nombre: 'Suspiros Rojo', visible: 'SI', disponible: 'SI', en_oferta: 'SI', destacado: 'SI', precio: '90.00' },
    { ...createEmptyProduct('reyna'), id: 'b', nombre: 'Reyna Blanco', visible: 'NO', disponible: 'NO', en_oferta: 'NO', destacado: 'NO', precio: '' },
  ]

  assert.equal(filterAdminProducts(rows, { query: 'rojo' }).length, 1)
  assert.equal(filterAdminProducts(rows, { category: 'reyna' }).length, 1)
  assert.equal(filterAdminProducts(rows, { status: 'ocultos' }).length, 1)
  assert.equal(filterAdminProducts(rows, { status: 'destacados' }).length, 1)
  assert.equal(filterAdminProducts(rows, { status: 'oferta' }).length, 1)
  assert.equal(filterAdminProducts(rows, { status: 'cotizar' }).length, 1)
  assert.equal(filterAdminProducts(rows, { status: 'cotizar' })[0].id, 'b')

  const summary = summarizeAdminProducts(rows)
  assert.deepEqual(summary, { total: 2, visibles: 1, ocultos: 1, agotados: 1, ofertas: 1, cotizar: 0 })

  const copy = duplicateProductDraft(rows, 'a')
  assert.equal(copy.nombre, 'Suspiros Rojo (Copia)')
  assert.equal(copy.visible, 'NO')
  assert.notEqual(copy.id, 'a')
  assert.equal(duplicateProductDraft(rows, 'inexistente'), null)
})

test('validateProductDraftTabs detecta errores por pestaña', () => {
  const draft = {
    ...createEmptyProduct('suspiros'),
    nombre: '',
    imagen: 'http://sitio-no-seguro.com/foto.jpg',
    precio: '90.00',
    en_oferta: 'SI',
    precio_oferta: '100.00',
    flores_cantidades: 'Rosas sin formato',
    estilo_ramo: 'triangular',
  }

  const errors = validateProductDraftTabs(draft)
  assert.ok(errors.basico.length >= 2)
  assert.equal(errors.precios.length, 1)
  assert.match(errors.precios[0], /menor que el precio normal/i)
  assert.equal(errors.flores.length, 1)
  assert.equal(errors.personalizacion.length, 1)

  const okErrors = validateProductDraftTabs({
    ...createEmptyProduct('suspiros'),
    nombre: 'Suspiros Especial',
    precio: '90.00',
    en_oferta: 'SI',
    precio_oferta: '75.00',
    flores_cantidades: 'Rosas: 12 unidades',
    estilo_ramo: 'redondo',
  })
  assert.deepEqual(okErrors, { basico: [], precios: [], flores: [], personalizacion: [] })
})

test('updateProductPriceInline valida precio normal, oferta y modo Por cotizar', () => {
  const rows = backup.productos.slice(0, 2)
  const targetId = rows[0].id

  const withOffer = updateProductPriceInline(rows, targetId, {
    precio: '120.00',
    en_oferta: 'SI',
    precio_oferta: '99.00',
    consultar_precio: 'NO',
  })
  assert.equal(withOffer[0].precio, '120.00')
  assert.equal(withOffer[0].en_oferta, 'SI')
  assert.equal(withOffer[0].precio_oferta, '99.00')
  assert.equal(withOffer[0].precio_tipo, 'CONFIRMADO')

  assert.throws(
    () =>
      updateProductPriceInline(rows, targetId, {
        precio: '100.00',
        en_oferta: 'SI',
        precio_oferta: '100.00',
        consultar_precio: 'NO',
      }),
    /menor que el precio normal/i,
  )

  const quoted = updateProductPriceInline(withOffer, targetId, {
    precio: '120.00',
    en_oferta: 'SI',
    precio_oferta: '99.00',
    consultar_precio: 'SI',
  })
  assert.equal(quoted[0].consultar_precio, 'SI')
  assert.equal(quoted[0].precio_tipo, 'PENDIENTE')
  assert.equal(quoted[0].en_oferta, 'NO')
  assert.equal(quoted[0].precio_oferta, '')
})
