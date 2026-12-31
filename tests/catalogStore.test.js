import test from 'node:test'
import assert from 'node:assert/strict'
import { backup } from '../src/config/data.js'
import {
  loadCatalogFromFirestore,
  readInitialCatalogFromCache,
  saveSectionToFirestore,
} from '../src/lib/catalogStore.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  }
}

test('loadCatalogFromFirestore usa caché local cuando _meta.version no cambió', async () => {
  const storage = createMemoryStorage()
  let reads = 0
  const adapter = {
    async readDoc(name) {
      reads++
      if (name === '_meta') return { version: 1000 }
      return { rows: backup[name], updatedAt: 1000 }
    },
    async writeDoc() {},
  }

  const first = await loadCatalogFromFirestore({ adapter, storage, now: () => 2000 })
  assert.equal(first.productos.source, 'firestore')
  assert.equal(reads, 1 + Object.keys(backup).length)

  reads = 0
  const second = await loadCatalogFromFirestore({ adapter, storage, now: () => 3000 })
  assert.equal(second.productos.source, 'firestore-cache')
  assert.equal(reads, 1, 'Solo debe leer _meta cuando la versión coincide')
})

test('saveSectionToFirestore valida, persiste y actualiza _meta y caché', async () => {
  const storage = createMemoryStorage()
  const docs = new Map([['_meta', { version: 100 }]])
  const adapter = {
    async readDoc(name) {
      return docs.get(name) ?? null
    },
    async writeDoc(name, payload) {
      docs.set(name, payload)
    },
  }

  const updatedFaq = [
    ...backup.preguntas.slice(0, -1),
    { ...backup.preguntas[backup.preguntas.length - 1], respuesta: 'Respuesta actualizada.' },
  ]
  const saved = await saveSectionToFirestore('preguntas', updatedFaq, {
    adapter,
    storage,
    now: () => 5000,
  })

  assert.equal(saved.updatedAt, 5000)
  assert.equal(docs.get('_meta').version, 5000)
  assert.equal(docs.get('preguntas').rows.at(-1).respuesta, 'Respuesta actualizada.')

  const initialCache = readInitialCatalogFromCache({ storage })
  assert.equal(initialCache.preguntas.rows.at(-1).respuesta, 'Respuesta actualizada.')
  assert.equal(initialCache.preguntas.source, 'firestore-cache')

  await assert.rejects(
    () => saveSectionToFirestore('preguntas', [{ id: 'x', pregunta: '', respuesta: '', orden: '1', visible: 'SI', catalogo: '2027' }], { adapter, storage }),
    /Pregunta vacía/,
  )
})
