import { backup } from '../../config/data.js'
import { validateSection } from '../../utils/content.js'
import { slugifyId } from './productModel.js'

export function reindexOrder(rows = []) {
  return rows.map((row, index) => ({
    ...row,
    orden: String(index + 1),
  }))
}

export function moveItem(rows = [], index, direction) {
  const target = index + direction
  if (index < 0 || target < 0 || target >= rows.length) return rows
  const next = [...rows]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return reindexOrder(next)
}

export function reorderItem(rows = [], fromIndex, toIndex) {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= rows.length ||
    toIndex >= rows.length
  ) {
    return rows
  }
  const next = [...rows]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return reindexOrder(next)
}

export function generateUniqueId(baseText, rows = [], fallback = 'item', currentId = '') {
  const base = slugifyId(baseText) || fallback
  const taken = new Set(rows.map(r => r.id).filter(id => id !== currentId))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`.slice(0, 64)
}

export function updateKeyValueRows(rows = [], key, value) {
  return rows.map(row => (row.clave === key ? { ...row, valor: value } : row))
}

export function createEmptyMainCategory(existingRows = []) {
  return {
    id: generateUniqueId('categoria', existingRows, 'categoria'),
    nombre: '',
    imagen: '',
    activo: 'SI',
    orden: String(existingRows.length + 1),
    catalogo: '2027',
  }
}

export function createEmptySubcategory(existingRows = [], parentId = 'colecciones') {
  return {
    id: generateUniqueId('subcategoria', existingRows, 'subcategoria'),
    nombre: '',
    descripcion: '',
    categoria_padre: parentId || 'colecciones',
    imagen: '',
    visible: 'SI',
    orden: String(existingRows.length + 1),
    catalogo: '2027',
  }
}

export function countCategoriesByCollection(categories = []) {
  const counts = {}
  for (const cat of categories) {
    const parentId = cat.categoria_padre || 'colecciones'
    counts[parentId] = (counts[parentId] || 0) + 1
  }
  return counts
}

export function groupCategoriesByCollection(mainCategories = [], categories = []) {
  const sortedMain = [...mainCategories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const sortedCats = [...categories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const byParent = new Map()
  const knownIds = new Set(sortedMain.map(col => col.id))

  for (const cat of sortedCats) {
    const parentId = cat.categoria_padre || 'colecciones'
    const key = knownIds.has(parentId) ? parentId : 'otras'
    if (!byParent.has(key)) byParent.set(key, [])
    byParent.get(key).push(cat)
  }

  const groups = sortedMain
    .map(collection => ({
      collection,
      categories: byParent.get(collection.id) || [],
    }))
    .filter(group => group.categories.length > 0)

  if (byParent.has('otras')) {
    groups.push({
      collection: { id: 'otras', nombre: 'Otras subcategorías' },
      categories: byParent.get('otras'),
    })
  }

  return groups
}

export function createEmptyCarouselSlide(existingRows = []) {
  return {
    id: generateUniqueId(`slide-${existingRows.length + 1}`, existingRows, 'slide'),
    producto_id: '',
    subcategoria_id: '',
    titulo: '',
    descripcion: '',
    imagen: '',
    enlace: '',
    activo: 'SI',
    orden: String(existingRows.length + 1),
    catalogo: '2027',
  }
}

export function createEmptyMoment(existingRows = []) {
  return {
    id: generateUniqueId(`momento-${existingRows.length + 1}`, existingRows, 'momento'),
    descripcion: '',
    imagen: '',
    visible: 'SI',
    orden: String(existingRows.length + 1),
    catalogo: '2027',
  }
}

export function createEmptyFaq(existingRows = []) {
  return {
    id: generateUniqueId(`pregunta-${existingRows.length + 1}`, existingRows, 'pregunta'),
    pregunta: '',
    respuesta: '',
    visible: 'SI',
    orden: String(existingRows.length + 1),
    catalogo: '2027',
  }
}

export function upsertOrderedRow(section, rows, draft, originalId = '') {
  const clean = {
    ...draft,
    catalogo: '2027',
    id: (draft.id || '').trim() || generateUniqueId(draft.nombre || draft.titulo || draft.pregunta, rows, section, originalId),
  }
  const index = originalId ? rows.findIndex(r => r.id === originalId) : -1
  const next =
    index >= 0
      ? rows.map((row, idx) => (idx === index ? clean : row))
      : [...rows, clean]
  return validateSection(section, reindexOrder(next))
}

export function deleteOrderedRow(section, rows, id) {
  const next = rows.filter(row => row.id !== id)
  return validateSection(section, reindexOrder(next))
}

export function buildCatalogBackupJson(content = {}, sectionKeys = Object.keys(backup)) {
  const payload = {}
  for (const section of sectionKeys) {
    payload[section] = Array.isArray(content?.[section]?.rows) ? content[section].rows : []
  }
  return JSON.stringify(payload, null, 2)
}
