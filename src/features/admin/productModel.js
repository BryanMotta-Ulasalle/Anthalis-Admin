import { customizationFields } from '../../config/customizationFields.js'
import { validateSection } from '../../utils/content.js'
import { preferenceColors, wrappingColors } from '../bouquet-search/flowerFilters.js'

export const PRODUCT_TYPES = [
  { value: 'ramo', label: 'Ramo' },
  { value: 'box', label: 'Box / Caja' },
  { value: 'canasta', label: 'Canasta' },
  { value: 'centro_de_mesa', label: 'Centro de mesa' },
  { value: 'otra_base', label: 'Otra base' },
]

export const AVAILABILITY_OPTIONS = [
  { value: 'SI', label: 'Disponible' },
  { value: 'NO', label: 'Agotado' },
  { value: 'PENDIENTE', label: 'Pendiente' },
]

export const SIZE_OPTIONS = ['Pequeña', 'Mediana', 'Grande', 'Única']

export const FLOWER_OPTIONS = [
  'Rosas',
  'Tulipanes',
  'Girasoles',
  'Lirios',
  'Gerberas',
  'Astromelias',
  'Claveles',
  'Hortensias',
  'Margaritas',
  'Orquídeas',
  'Peonías',
  'Anturios',
]

export const COLOR_OPTIONS = preferenceColors
export const WRAPPING_OPTIONS = Object.keys(wrappingColors)

export function slugifyId(text) {
  return String(text ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export function generateUniqueProductId(name, existingRows = [], currentId = '') {
  const base = slugifyId(name) || 'arreglo'
  const taken = new Set(existingRows.map(row => row.id).filter(id => id !== currentId))
  if (!taken.has(base)) return base
  let index = 2
  while (taken.has(`${base}-${index}`)) index++
  return `${base}-${index}`.slice(0, 64)
}

export function createEmptyProduct(defaultCategory = 'suspiros') {
  return {
    id: '',
    codigo: '',
    nombre: '',
    descripcion: '',
    precio: '',
    precio_oferta: '',
    en_oferta: 'NO',
    categoria: defaultCategory || 'suspiros',
    subcategorias: '',
    tipo_producto: 'ramo',
    talla: 'Mediana',
    flores_y_colores: '',
    color_envoltorio: '',
    visible: 'SI',
    disponible: 'SI',
    destacado: 'NO',
    mas_vendido: 'NO',
    novedad: 'SI',
    premium: '',
    buchon: '',
    fecha_ingreso: new Date().toISOString().slice(0, 10),
    imagen: '',
    consultar_precio: 'NO',
    precio_tipo: 'CONFIRMADO',
    catalogo: '2027',
    orden_favoritos: '',
    orden_destacados: '',
    ...customizationFields,
  }
}

export function parseFlowersAndColors(text) {
  if (!text) return []
  return String(text)
    .split('|')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const [flowerRaw, colorsRaw = ''] = part.split(':')
      const flower = (flowerRaw || '').trim()
      const colors = colorsRaw
        .split(',')
        .map(c => c.trim().toLowerCase())
        .filter(Boolean)
      return { flower, colors }
    })
    .filter(item => item.flower)
}

export function serializeFlowersAndColors(items = []) {
  return items
    .filter(item => item?.flower?.trim())
    .map(item => {
      const flower = item.flower.trim()
      const colors = [...new Set((item.colors || []).map(c => c.trim().toLowerCase()).filter(Boolean))]
      return colors.length ? `${flower}: ${colors.join(', ')}` : flower
    })
    .join(' | ')
}

export function parseFlowerQuantities(text) {
  if (!text) return []
  return String(text)
    .split('|')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const [flowerRaw, amountRaw = ''] = part.split(':')
      return { flower: (flowerRaw || '').trim(), amount: (amountRaw || '').trim() }
    })
    .filter(item => item.flower)
}

export function serializeFlowerQuantities(items = []) {
  return items
    .filter(item => item?.flower?.trim() && item?.amount?.trim())
    .map(item => `${item.flower.trim()}: ${item.amount.trim()}`)
    .join(' | ')
}

export function filterAdminProducts(rows = [], { query = '', category = 'todos', status = 'todos' } = {}) {
  const q = String(query).trim().toLowerCase()
  return rows.filter(row => {
    if (category && category !== 'todos') {
      const subs = String(row.subcategorias || '')
        .split(/[|,]/)
        .map(s => s.trim())
      if (row.categoria !== category && !subs.includes(category)) return false
    }
    if (status === 'visibles' && row.visible !== 'SI') return false
    if (status === 'ocultos' && row.visible !== 'NO') return false
    if (status === 'agotados' && row.disponible === 'SI') return false
    if (status === 'oferta' && row.en_oferta !== 'SI') return false
    if (status === 'cotizar' && row.consultar_precio !== 'SI' && row.precio_tipo === 'CONFIRMADO') return false

    if (q) {
      const haystack = [row.nombre, row.id, row.codigo, row.categoria, row.flores_y_colores]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

export function toggleProductFlag(rows, id, field) {
  return rows.map(row => {
    if (row.id !== id) return row
    const current = String(row[field] || 'NO').toUpperCase()
    const next = current === 'SI' ? 'NO' : 'SI'
    return { ...row, [field]: next }
  })
}

export function upsertProduct(rows, draft, originalId = '') {
  const cleanDraft = {
    ...createEmptyProduct(draft.categoria),
    ...draft,
    catalogo: '2027',
    id: (draft.id || '').trim() || generateUniqueProductId(draft.nombre, rows, originalId),
  }

  // Si está en "Por cotizar", asegura consistencia de oferta
  if (cleanDraft.consultar_precio === 'SI' || cleanDraft.precio_tipo !== 'CONFIRMADO') {
    cleanDraft.en_oferta = 'NO'
    cleanDraft.precio_oferta = ''
  }

  const index = originalId ? rows.findIndex(r => r.id === originalId) : -1
  const nextRows =
    index >= 0
      ? rows.map((row, idx) => (idx === index ? cleanDraft : row))
      : [cleanDraft, ...rows]

  return validateSection('productos', nextRows)
}

export function deleteProduct(rows, id) {
  return rows.filter(row => row.id !== id)
}

export function duplicateProductDraft(rows, id) {
  const source = rows.find(row => row.id === id)
  if (!source) return null
  const baseName = `${source.nombre} (Copia)`.slice(0, 100)
  return {
    ...source,
    id: generateUniqueProductId(`${source.id}-copia`, rows),
    nombre: baseName,
    visible: 'NO',
    fecha_ingreso: new Date().toISOString().slice(0, 10),
  }
}

export function summarizeAdminProducts(rows = []) {
  let visibles = 0
  let ocultos = 0
  let agotados = 0
  let ofertas = 0
  let cotizar = 0

  for (const row of rows) {
    if (row.visible === 'SI') visibles++
    else ocultos++
    if (row.disponible !== 'SI') agotados++
    if (row.en_oferta === 'SI') ofertas++
    if (row.consultar_precio === 'SI' || row.precio_tipo !== 'CONFIRMADO') cotizar++
  }

  return { total: rows.length, visibles, ocultos, agotados, ofertas, cotizar }
}
