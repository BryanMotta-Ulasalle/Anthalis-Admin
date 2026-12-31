import test from 'node:test'
import assert from 'node:assert/strict'
import { backup } from '../src/config/data.js'
import { formatWhatsAppLabel } from '../src/utils/presentation.js'
import {
  buildCatalogBackupJson,
  countCategoriesByCollection,
  createEmptyCarouselSlide,
  createEmptyFaq,
  createEmptyMoment,
  deleteOrderedRow,
  groupCategoriesByCollection,
  moveItem,
  reorderItem,
  updateKeyValueRows,
  upsertOrderedRow,
} from '../src/features/admin/sectionsModel.js'

test('moveItem reordena elementos y actualiza la columna orden', () => {
  const items = [
    { id: 'a', orden: '1' },
    { id: 'b', orden: '2' },
    { id: 'c', orden: '3' },
  ]
  const moved = moveItem(items, 0, 1)
  assert.deepEqual(
    moved.map(i => [i.id, i.orden]),
    [
      ['b', '1'],
      ['a', '2'],
      ['c', '3'],
    ],
  )
})

test('updateKeyValueRows actualiza el valor sin mutar la lista original', () => {
  const next = updateKeyValueRows(backup.negocio, 'nombre', 'Anthalis Arequipa')
  assert.equal(next.find(r => r.clave === 'nombre').valor, 'Anthalis Arequipa')
  assert.equal(backup.negocio.find(r => r.clave === 'nombre').valor, 'Anthalis')
})

test('upsertOrderedRow y deleteOrderedRow funcionan para momentos, carrusel y preguntas', () => {
  const momentDraft = {
    ...createEmptyMoment(backup.momentos),
    descripcion: 'Entrega especial en Cayma.',
    imagen: 'https://res.cloudinary.com/tuxmupfv/image/upload/v1/anthalis/momentos/test.webp',
  }
  const momentsNext = upsertOrderedRow('momentos', backup.momentos, momentDraft)
  assert.equal(momentsNext.length, backup.momentos.length + 1)
  const momentsAfterDelete = deleteOrderedRow('momentos', momentsNext, momentDraft.id)
  assert.equal(momentsAfterDelete.length, backup.momentos.length)

  const slideDraft = {
    ...createEmptyCarouselSlide(backup.carrusel),
    titulo: 'Ramo de temporada',
    producto_id: backup.productos[0].id,
  }
  const slidesNext = upsertOrderedRow('carrusel', backup.carrusel, slideDraft)
  assert.equal(slidesNext.length, backup.carrusel.length + 1)

  const faqDraft = {
    ...createEmptyFaq(backup.preguntas),
    pregunta: '¿Hacen entregas el mismo día?',
    respuesta: 'Sí, coordinando por WhatsApp según disponibilidad.',
  }
  const faqsNext = upsertOrderedRow('preguntas', backup.preguntas, faqDraft)
  assert.equal(faqsNext.length, backup.preguntas.length + 1)
})

test('buildCatalogBackupJson genera respaldo JSON con las 9 secciones del catálogo', () => {
  const content = Object.fromEntries(
    Object.entries(backup).map(([key, rows]) => [key, { rows }]),
  )
  const raw = buildCatalogBackupJson(content)
  const parsed = JSON.parse(raw)
  assert.deepEqual(Object.keys(parsed).sort(), Object.keys(backup).sort())
  assert.equal(parsed.productos.length, backup.productos.length)
})

test('reorderItem reordena hacia adelante, hacia atrás e ignora índices inválidos', () => {
  const items = [
    { id: 'a', orden: '1' },
    { id: 'b', orden: '2' },
    { id: 'c', orden: '3' },
    { id: 'd', orden: '4' },
  ]
  const forward = reorderItem(items, 0, 2)
  assert.deepEqual(
    forward.map(i => [i.id, i.orden]),
    [
      ['b', '1'],
      ['c', '2'],
      ['a', '3'],
      ['d', '4'],
    ],
  )
  const backward = reorderItem(forward, 3, 1)
  assert.deepEqual(
    backward.map(i => [i.id, i.orden]),
    [
      ['b', '1'],
      ['d', '2'],
      ['c', '3'],
      ['a', '4'],
    ],
  )
  assert.equal(reorderItem(items, -1, 2), items)
  assert.equal(reorderItem(items, 1, 1), items)
  assert.equal(reorderItem(items, 0, 10), items)
})

test('formatWhatsAppLabel formatea números peruanos y aplica respaldo si está vacío', () => {
  assert.equal(formatWhatsAppLabel('51984997937', 'respaldo'), '984 997 937')
  assert.equal(formatWhatsAppLabel('34611223344', 'respaldo'), '34611223344')
  assert.equal(formatWhatsAppLabel('', '984 997 937'), '984 997 937')
})

test('countCategoriesByCollection y groupCategoriesByCollection agrupan categorías por colección sin perder huérfanas', () => {
  const collections = [
    { id: 'eventos', nombre: 'Eventos', orden: '2' },
    { id: 'colecciones', nombre: 'Colecciones', orden: '1' },
  ]
  const categories = [
    { id: 'bodas', nombre: 'Bodas', categoria_padre: 'eventos', orden: '2' },
    { id: 'princesa', nombre: 'Princesa', orden: '1' },
    { id: 'suelta', nombre: 'Suelta', categoria_padre: 'inexistente', orden: '3' },
  ]
  assert.deepEqual(countCategoriesByCollection(categories), {
    eventos: 1,
    colecciones: 1,
    inexistente: 1,
  })
  const groups = groupCategoriesByCollection(collections, categories)
  assert.deepEqual(
    groups.map(g => [g.collection.id, g.categories.map(c => c.id)]),
    [
      ['colecciones', ['princesa']],
      ['eventos', ['bodas']],
      ['otras', ['suelta']],
    ],
  )
})
