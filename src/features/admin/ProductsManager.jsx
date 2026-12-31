import { useMemo, useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { money, priceCents } from '../../utils/content.js'
import { requiresQuote } from '../../utils/presentation.js'
import { hasOffer } from '../../utils/pricing.js'

function safePriceCents(value) {
  if (!value) return null
  try {
    return priceCents(value)
  } catch {
    return null
  }
}
import ProductEditor from './ProductEditor.jsx'
import {
  createEmptyProduct,
  deleteProduct,
  duplicateProductDraft,
  filterAdminProducts,
  summarizeAdminProducts,
  toggleProductFlag,
  upsertProduct,
} from './productModel.js'

const STATUS_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'visibles', label: 'Visibles' },
  { id: 'ocultos', label: 'Ocultos' },
  { id: 'agotados', label: 'Agotados' },
  { id: 'oferta', label: 'En oferta' },
  { id: 'cotizar', label: 'Por cotizar' },
]

export default function ProductsManager({ products = [], categories = [], user, onNotify, onDirtyChange }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('todos')
  const [status, setStatus] = useState('todos')
  const [editing, setEditing] = useState(null) // { product, isNew, originalId }
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const categoryNameById = useMemo(
    () => new Map(categories.map(cat => [cat.id, cat.nombre])),
    [categories],
  )

  const summary = useMemo(() => summarizeAdminProducts(products), [products])

  const filtered = useMemo(
    () => filterAdminProducts(products, { query, category, status }),
    [products, query, category, status],
  )

  async function persist(nextRows, successMessage) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore('productos', nextRows)
      setNotice(successMessage)
      onNotify?.(successMessage, 'success')
      return true
    } catch (err) {
      const message = err.message || 'No se pudieron guardar los cambios en Firestore.'
      setError(message)
      onNotify?.(message, 'error')
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickToggle(id, field) {
    const nextRows = toggleProductFlag(products, id, field)
    await persist(nextRows, 'Estado actualizado al instante en la tienda.')
  }

  async function handleSaveProduct(draft) {
    try {
      const nextRows = upsertProduct(products, draft, editing.isNew ? '' : editing.originalId)
      const ok = await persist(
        nextRows,
        editing.isNew ? 'Arreglo creado y publicado en la tienda.' : 'Cambios guardados en la tienda.',
      )
      if (ok) {
        onDirtyChange?.(false)
        setEditing(null)
      }
    } catch (err) {
      const message = err.message || 'Revisa los campos del producto.'
      setError(message)
      onNotify?.(message, 'error')
    }
  }

  async function handleDeleteProduct(id) {
    const nextRows = deleteProduct(products, id)
    const ok = await persist(nextRows, 'Arreglo eliminado del catálogo.')
    if (ok) {
      onDirtyChange?.(false)
      setEditing(null)
    }
  }

  function handleDuplicateProduct(id) {
    const copy = duplicateProductDraft(products, id)
    if (!copy) return
    setError('')
    setNotice('')
    setEditing({ product: copy, isNew: true, originalId: '' })
  }

  if (editing) {
    return (
      <ProductEditor
        initialProduct={editing.product}
        isNew={editing.isNew}
        categories={categories}
        user={user}
        saving={saving}
        error={error}
        onSave={handleSaveProduct}
        onDelete={handleDeleteProduct}
        onDirtyChange={onDirtyChange}
        onCancel={() => {
          setError('')
          onDirtyChange?.(false)
          setEditing(null)
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      {/* Cabecera y botón crear */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-serif text-[#e2c585]">Catálogo de productos</h2>
          <p className="text-xs text-[#b8ad98] tabular-nums">
            Mostrando {filtered.length} de {products.length} arreglos
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setNotice('')
            setEditing({
              product: createEmptyProduct(categories[0]?.id || 'suspiros'),
              isNew: true,
              originalId: '',
            })
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-xs font-semibold hover:bg-[#1d1810] cursor-pointer"
        >
          + Nuevo arreglo
        </button>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Resumen rápido clicable */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { id: 'visibles', label: 'Visibles', value: summary.visibles, accent: 'text-emerald-300' },
          { id: 'ocultos', label: 'Ocultos', value: summary.ocultos, accent: 'text-[#b8ad98]' },
          { id: 'agotados', label: 'Agotados', value: summary.agotados, accent: 'text-amber-300' },
          { id: 'oferta', label: 'Ofertas', value: summary.ofertas, accent: 'text-[#e2c585]' },
        ].map(kpi => {
          const active = status === kpi.id
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setStatus(active ? 'todos' : kpi.id)}
              className={`min-h-[60px] rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                active
                  ? 'bg-[#1f1a13] border-[#c8a45c]'
                  : 'bg-[#16130f] border-[#2c271f] hover:border-[#7a5f2c]'
              }`}
            >
              <span className={`block text-xl font-bold tabular-nums leading-tight ${kpi.accent}`}>
                {kpi.value}
              </span>
              <span className="block text-[11px] text-[#b8ad98]">{kpi.label}</span>
            </button>
          )
        })}
      </div>

      {/* Buscador y filtros */}
      <div className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar por nombre, flor o código..."
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3.5 text-sm text-[#efe7d6] placeholder:text-[#6f6657] focus:outline-none focus:border-[#c8a45c]"
          />
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
          >
            <option value="todos">Todas las colecciones</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {cat.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {STATUS_FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatus(item.id)}
              className={`min-h-[36px] px-3 rounded-full text-xs whitespace-nowrap border cursor-pointer ${
                status === item.id
                  ? 'bg-[#d8d2c7] text-[#2b241c] border-[#d8d2c7] font-semibold'
                  : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de productos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map(product => {
          const quote = requiresQuote(product)
          const offer = !quote && hasOffer(product)
          const regular = safePriceCents(product.precio)
          const sale = offer ? safePriceCents(product.precio_oferta) : regular

          return (
            <article
              key={product.id}
              className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-3.5 flex gap-3 items-start"
            >
              <img
                src={imageFor(product.imagen)}
                alt={product.nombre}
                className="w-20 h-20 rounded-xl object-contain bg-[#0c0b0a] border border-[#2c271f] shrink-0"
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-serif text-sm text-[#efe7d6] truncate">{product.nombre}</h3>
                    <p className="text-[11px] text-[#b8ad98] truncate">
                      {categoryNameById.get(product.categoria) || product.categoria}
                      {product.talla ? ` · ${product.talla}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDuplicateProduct(product.id)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-[11px] text-[#b8ad98] hover:text-[#efe7d6] hover:border-[#c8a45c]/50 cursor-pointer"
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('')
                        setNotice('')
                        setEditing({ product, isNew: false, originalId: product.id })
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-[#c8a45c]/70 text-xs text-[#e2c585] hover:bg-[#1d1810] cursor-pointer"
                    >
                      Editar
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  {quote ? (
                    <span className="text-[#e2c585] font-medium">Por cotizar</span>
                  ) : offer && sale !== null ? (
                    <>
                      <span className="text-[#e2c585] font-bold">{money(sale)}</span>
                      {regular !== null && <span className="line-through text-[#8f8574]">{money(regular)}</span>}
                    </>
                  ) : regular !== null ? (
                    <span className="text-[#efe7d6] font-semibold">{money(regular)}</span>
                  ) : (
                    <span className="text-[#8f8574]">Sin precio</span>
                  )}

                  {product.premium === 'SI' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#0c0b0a] border border-[#c8a45c]/40 text-[#e2c585]">
                      Premium
                    </span>
                  )}
                  {product.buchon === 'SI' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#0c0b0a] border border-[#c8a45c]/40 text-[#e2c585]">
                      Buchón
                    </span>
                  )}
                </div>

                {/* Switches rápidos */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleQuickToggle(product.id, 'visible')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] border cursor-pointer ${
                      product.visible === 'SI'
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                        : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574]'
                    }`}
                  >
                    {product.visible === 'SI' ? 'Visible' : 'Oculto'}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleQuickToggle(product.id, 'disponible')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] border cursor-pointer ${
                      product.disponible === 'SI'
                        ? 'bg-[#0c0b0a] border-[#c8a45c]/40 text-[#efe7d6]'
                        : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    {product.disponible === 'SI' ? 'Disponible' : 'Agotado'}
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-8 text-center text-sm text-[#b8ad98]">
          No hay arreglos que coincidan con los filtros actuales.
        </div>
      )}
    </div>
  )
}
