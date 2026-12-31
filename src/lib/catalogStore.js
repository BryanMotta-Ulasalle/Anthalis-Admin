import { doc, getDoc, setDoc } from 'firebase/firestore'
import { backup } from '../config/data.js'
import { validateSection } from '../utils/content.js'
import { getFirestoreDb, isFirebaseConfigured } from './firebase.js'

const CACHE_PREFIX = 'anthalis:firestore-catalog:v1:'
const META_KEY = `${CACHE_PREFIX}meta`
export const CATALOG_UPDATED_EVENT = 'anthalis:catalog-updated'

function defaultStorage() {
  return typeof localStorage !== 'undefined' ? localStorage : null
}

function readCachedMeta(storage) {
  try {
    const raw = storage?.getItem(META_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && Number.isFinite(parsed.version) ? parsed : null
  } catch {
    return null
  }
}

function readCachedSection(storage, section) {
  try {
    const raw = storage?.getItem(`${CACHE_PREFIX}${section}`)
    const parsed = raw ? JSON.parse(raw) : null
    if (!parsed || !Array.isArray(parsed.rows) || !Number.isFinite(parsed.updatedAt)) return null
    return {
      rows: validateSection(section, parsed.rows),
      updatedAt: parsed.updatedAt,
    }
  } catch {
    return null
  }
}

function writeCachedSection(storage, section, rows, updatedAt) {
  try {
    storage?.setItem(`${CACHE_PREFIX}${section}`, JSON.stringify({ rows, updatedAt }))
  } catch {
    /* Almacenamiento lleno o bloqueado: continúa en memoria. */
  }
}

function writeCachedMeta(storage, version, updatedAt) {
  try {
    storage?.setItem(META_KEY, JSON.stringify({ version, updatedAt }))
  } catch {
    /* Almacenamiento lleno o bloqueado: continúa en memoria. */
  }
}

function defaultAdapter(db) {
  return {
    async readDoc(section) {
      const snap = await getDoc(doc(db, 'catalog', section))
      return snap.exists() ? snap.data() : null
    },
    async writeDoc(section, payload) {
      await setDoc(doc(db, 'catalog', section), payload)
    },
  }
}

/**
 * Carga las 9 secciones del catálogo desde Firestore usando `_meta.version`
 * para evitar lecturas redundantes cuando la caché local está vigente.
 */
export async function loadCatalogFromFirestore({
  db = getFirestoreDb(),
  adapter = db ? defaultAdapter(db) : null,
  storage = defaultStorage(),
  now = Date.now,
  sections = Object.keys(backup),
} = {}) {
  if (!adapter) throw new Error('Firestore no configurado')

  const meta = await adapter.readDoc('_meta')
  const remoteVersion = Number(meta?.version)
  const cachedMeta = readCachedMeta(storage)

  if (Number.isFinite(remoteVersion) && cachedMeta?.version === remoteVersion) {
    const cachedSections = {}
    let allValid = true
    for (const section of sections) {
      const cached = readCachedSection(storage, section)
      if (!cached) {
        allValid = false
        break
      }
      cachedSections[section] = {
        rows: cached.rows,
        source: 'firestore-cache',
        updatedAt: cached.updatedAt,
        stale: false,
      }
    }
    if (allValid) return cachedSections
  }

  const results = {}
  const fetchedAt = now()

  await Promise.all(
    sections.map(async section => {
      try {
        const data = await adapter.readDoc(section)
        if (!data || !Array.isArray(data.rows)) throw new Error(`Sección ${section} sin filas`)
        const rows = validateSection(section, data.rows)
        const updatedAt = Number.isFinite(data.updatedAt) ? data.updatedAt : fetchedAt
        writeCachedSection(storage, section, rows, updatedAt)
        results[section] = {
          rows,
          source: 'firestore',
          updatedAt,
          stale: false,
        }
      } catch {
        const cached = readCachedSection(storage, section)
        if (cached) {
          results[section] = {
            rows: cached.rows,
            source: 'firestore-cache',
            updatedAt: cached.updatedAt,
            stale: true,
          }
        } else {
          results[section] = {
            rows: backup[section],
            source: 'backup',
            updatedAt: null,
            stale: true,
          }
        }
      }
    }),
  )

  if (Number.isFinite(remoteVersion)) {
    writeCachedMeta(storage, remoteVersion, fetchedAt)
  }

  return results
}

/**
 * Valida y guarda una sección completa en Firestore, actualizando `_meta.version`
 * y la caché local para que la tienda refleje el cambio de inmediato.
 */
export async function saveSectionToFirestore(
  section,
  rows,
  {
    db = getFirestoreDb(),
    adapter = db ? defaultAdapter(db) : null,
    storage = defaultStorage(),
    now = Date.now,
    sections = Object.keys(backup),
  } = {},
) {
  if (!adapter) throw new Error('Firestore no configurado')
  const validated = validateSection(section, rows)
  const updatedAt = now()

  await adapter.writeDoc(section, { rows: validated, updatedAt })
  await adapter.writeDoc('_meta', { version: updatedAt, sections, updatedAt })

  writeCachedSection(storage, section, validated, updatedAt)
  writeCachedMeta(storage, updatedAt, updatedAt)

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CATALOG_UPDATED_EVENT, { detail: { section, rows: validated, updatedAt } }))
  }

  return { rows: validated, source: 'firestore', updatedAt, stale: false }
}

export function clearFirestoreCatalogCache(storage = defaultStorage()) {
  try {
    storage?.removeItem(META_KEY)
  } catch {
    /* Almacenamiento bloqueado. */
  }
}

/**
 * Lee de forma síncrona las secciones ya cacheadas en localStorage para el primer render,
 * evitando el parpadeo de datos/imágenes anteriores de catalog.json al recargar la página.
 */
export function readInitialCatalogFromCache({
  storage = defaultStorage(),
  sections = Object.keys(backup),
} = {}) {
  if (!storage) return null
  const result = {}
  let foundAny = false
  for (const section of sections) {
    const cached = readCachedSection(storage, section)
    if (cached) {
      foundAny = true
      result[section] = {
        rows: cached.rows,
        source: 'firestore-cache',
        updatedAt: cached.updatedAt,
        stale: false,
      }
    }
  }
  return foundAny ? result : null
}

export { isFirebaseConfigured }
