import { useMemo, useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { money, priceCents } from '../../utils/content.js'
import { requiresQuote } from '../../utils/presentation.js'
import { hasOffer } from '../../utils/pricing.js'
import AdminIcon from './AdminIcons.jsx'
import ProductEditor from './ProductEditor.jsx'

function safePriceCents(value) {
  if (!value) return null
  try {
    return priceCents(value)
  } catch {
    return null
  }
}
import {
  createEmptyProduct,
  deleteProduct,
  duplicateProductDraft,
  filterAdminProducts,
  summarizeAdminProducts,
  toggleProductFlag,
  updateProductPriceInline,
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
  const [inlinePrice, setInlinePrice] = useState(null)
  const [undoState, setUndoState] = useState(null)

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
    const previousRows = products
    const target = products.find(p => p.id === id)
    const nextRows = toggleProductFlag(products, id, field)
    const label = `Se cambió ${field === 'visible' ? 'visibilidad' : 'disponibilidad'} de ${target?.nombre || 'un arreglo'}.`
    const ok = await persist(nextRows, 'Estado actualizado al instante en la tienda.')
    if (ok) setUndoState({ rows: previousRows, label })
  }

  function openInlinePrice(product) {
    if (inlinePrice?.id === product.id) {
      setInlinePrice(null)
      return
    }
    setInlinePrice({
      id: product.id,
      precio: product.precio || '',
      en_oferta: product.en_oferta === 'SI' ? 'SI' : 'NO',
      precio_oferta: product.precio_oferta || '',
      consultar_precio:
        product.consultar_precio === 'SI' || product.precio_tipo !== 'CONFIRMADO' ? 'SI' : 'NO',
    })
  }

  async function handleSaveInlinePrice() {
    if (!inlinePrice) return
    try {
      const previousRows = products
      const target = products.find(p => p.id === inlinePrice.id)
      const nextRows = updateProductPriceInline(products, inlinePrice.id, inlinePrice)
      const ok = await persist(nextRows, 'Precio actualizado al instante en la tienda.')
      if (ok) {
        setUndoState({
          rows: previousRows,
          label: `Se actualizó el precio de ${target?.nombre || 'un arreglo'}.`,
        })
        setInlinePrice(null)
      }
    } catch (err) {
      const message = err.message || 'Revisa el precio ingresado.'
      setError(message)
      onNotify?.(message, 'error')
    }
  }

  async function handleUndo() {
    if (!undoState) return
    const ok = await persist(undoState.rows, 'Último cambio deshecho.')
    if (ok) setUndoState(null)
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
          <h2 className="admin-heading text-lg text-[#e2c585]">Catálogo de productos</h2>
          <p className="text-xs text-[#b8ad98] admin-num">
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
          className="admin-btn-gold min-h-[44px] px-4 sm:px-5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <AdminIcon name="plus" size={16} />
          <span>Nuevo arreglo</span>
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
          { id: 'visibles', label: 'Visibles', value: summary.visibles, accent: 'text-emerald-300', bar: 'bg-emerald-400' },
          { id: 'ocultos', label: 'Ocultos', value: summary.ocultos, accent: 'text-[#b8ad98]', bar: 'bg-[#8f8574]' },
          { id: 'agotados', label: 'Agotados', value: summary.agotados, accent: 'text-amber-300', bar: 'bg-amber-400' },
          { id: 'oferta', label: 'Ofertas', value: summary.ofertas, accent: 'text-[#e2c585]', bar: 'bg-[#c8a45c]' },
        ].map(kpi => {
          const active = status === kpi.id
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setStatus(active ? 'todos' : kpi.id)}
              className={`admin-card admin-card-interactive relative overflow-hidden min-h-[72px] rounded-2xl px-4 py-3.5 text-left cursor-pointer ${
                active ? '!border-[#c8a45c] bg-[#1f1a13]' : ''
              }`}
            >
              {active && (
                <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] ${kpi.bar}`} />
              )}
              <span className={`block text-2xl font-bold admin-num leading-tight ${kpi.accent}`}>
                {kpi.value}
              </span>
              <span className="block text-[11px] uppercase tracking-[0.08em] text-[#b8ad98] mt-0.5">
                {kpi.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Buscador y filtros */}
      <div className="admin-card rounded-2xl p-4 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <AdminIcon
              name="search"
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8f8574] pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar por nombre, flor o código..."
              className="admin-input w-full min-h-[44px] rounded-xl pl-10 pr-3.5 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="admin-input min-h-[44px] rounded-xl px-3 text-sm"
          >
            <option value="todos">Todas las colecciones</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>
                {cat.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatus(item.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs border cursor-pointer transition ${
                status === item.id
                  ? 'bg-[#d8d2c7] text-[#2b241c] border-[#d8d2c7] font-semibold shadow-sm'
                  : 'bg-[#0c0b0a] text-[#b8ad98] border-[#383127] hover:border-[#c8a45c]/50 hover:text-[#efe7d6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Barra Deshacer */}
      {undoState && (
        <div
          role="status"
          className="rounded-2xl border border-[#c8a45c]/60 bg-[#1d170f] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
        >
          <span className="text-[#efe7d6] min-w-0 truncate">{undoState.label}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={handleUndo}
              className="min-h-[36px] px-3 rounded-lg bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] font-semibold cursor-pointer disabled:opacity-50"
            >
              Deshacer
            </button>
            <button
              type="button"
              onClick={() => setUndoState(null)}
              aria-label="Descartar aviso"
              className="min-w-[32px] min-h-[36px] rounded-lg text-[#b8ad98] hover:text-[#efe7d6] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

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
              className={`admin-card admin-card-interactive rounded-2xl p-4 flex flex-col gap-3 ${
                offer || inlinePrice?.id === product.id ? '!border-[#c8a45c]/70' : ''
              }`}
            >
              <div className="flex gap-3.5 items-start">
                <img
                  src={imageFor(product.imagen)}
                  alt={product.nombre}
                  className="w-20 h-20 rounded-xl object-contain bg-[#0c0b0a] border border-[#2c271f] shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div>
                    <h3 className="admin-heading text-sm text-[#efe7d6] leading-snug">{product.nombre}</h3>
                    <p className="text-[11px] text-[#b8ad98] truncate mt-0.5">
                      {categoryNameById.get(product.categoria) || product.categoria}
                      {product.talla ? ` · ${product.talla}` : ''}
                    </p>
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
                </div>
              </div>

              {/* Barra inferior de estado y acciones */}
              <div className="pt-3 border-t border-[#2c271f]/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleQuickToggle(product.id, 'visible')}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      product.visible === 'SI'
                        ? 'bg-emerald-950/45 border-emerald-500/45 text-emerald-200 hover:bg-emerald-950/70'
                        : 'bg-[#0c0b0a] border-[#383127] text-[#a59a87] hover:text-[#efe7d6]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        product.visible === 'SI' ? 'bg-emerald-400' : 'bg-[#6f6657]'
                      }`}
                    />
                    {product.visible === 'SI' ? 'Visible' : 'Oculto'}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleQuickToggle(product.id, 'disponible')}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      product.disponible === 'SI'
                        ? 'bg-[#0c0b0a] border-[#c8a45c]/45 text-[#efe7d6] hover:border-[#c8a45c]'
                        : 'bg-amber-950/45 border-amber-500/45 text-amber-200 hover:bg-amber-950/70'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        product.disponible === 'SI' ? 'bg-[#e2c585]' : 'bg-amber-400'
                      }`}
                    />
                    {product.disponible === 'SI' ? 'Disponible' : 'Agotado'}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => openInlinePrice(product)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      inlinePrice?.id === product.id
                        ? 'bg-[#d8d2c7] text-[#2b241c] border-[#d8d2c7] font-semibold'
                        : 'bg-[#0c0b0a] border-[#383127] text-[#c9bfa9] hover:border-[#c8a45c]/50 hover:text-[#efe7d6]'
                    }`}
                  >
                    <AdminIcon name="tag" size={13} />
                    <span>Precio</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDuplicateProduct(product.id)}
                    title="Duplicar arreglo"
                    aria-label={`Duplicar ${product.nombre}`}
                    className="min-h-[38px] px-3 rounded-xl border border-[#383127] bg-[#0c0b0a] text-xs font-medium text-[#c9bfa9] hover:text-[#efe7d6] hover:border-[#c8a45c]/50 inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <AdminIcon name="copy" size={14} />
                    <span className="hidden sm:inline">Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('')
                      setNotice('')
                      setEditing({ product, isNew: false, originalId: product.id })
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#c8a45c]/70 bg-[#1a150e] text-xs font-semibold text-[#e2c585] hover:bg-[#261f14] inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <AdminIcon name="edit" size={14} />
                    <span>Editar</span>
                  </button>
                </div>
              </div>

              {inlinePrice?.id === product.id && (
                <div className="rounded-xl border border-[#c8a45c]/45 bg-[#0c0b0a] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#e2c585]">Edición rápida de precio</span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#b8ad98] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inlinePrice.consultar_precio === 'SI'}
                        onChange={e =>
                          setInlinePrice(prev => ({
                            ...prev,
                            consultar_precio: e.target.checked ? 'SI' : 'NO',
                            en_oferta: e.target.checked ? 'NO' : prev.en_oferta,
                            precio_oferta: e.target.checked ? '' : prev.precio_oferta,
                          }))
                        }
                        className="w-3.5 h-3.5 accent-[#c8a45c]"
                      />
                      <span>Por cotizar</span>
                    </label>
                  </div>

                  {inlinePrice.consultar_precio !== 'SI' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-1">
                          <span className="text-[10px] text-[#8f8574]">Normal (S/)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={inlinePrice.precio}
                            onChange={e => setInlinePrice(prev => ({ ...prev, precio: e.target.value }))}
                            placeholder="90.00"
                            className="admin-input w-full min-h-[38px] rounded-lg px-2.5 text-xs admin-num"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-[#8f8574]">Oferta (S/)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            disabled={inlinePrice.en_oferta !== 'SI'}
                            value={inlinePrice.precio_oferta}
                            onChange={e => setInlinePrice(prev => ({ ...prev, precio_oferta: e.target.value }))}
                            placeholder="75.00"
                            className="admin-input w-full min-h-[38px] rounded-lg px-2.5 text-xs admin-num disabled:opacity-40"
                          />
                        </label>
                      </div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-[#b8ad98] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={inlinePrice.en_oferta === 'SI'}
                          onChange={e =>
                            setInlinePrice(prev => ({
                              ...prev,
                              en_oferta: e.target.checked ? 'SI' : 'NO',
                              precio_oferta: e.target.checked ? prev.precio_oferta : '',
                            }))
                          }
                          className="w-3.5 h-3.5 accent-[#c8a45c]"
                        />
                        <span>Activar oferta</span>
                      </label>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setInlinePrice(null)}
                      className="min-h-[36px] px-3.5 rounded-full border border-[#383127] text-[11px] text-[#b8ad98] hover:text-[#efe7d6] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveInlinePrice}
                      className="admin-pill-save min-h-[36px] px-4 rounded-full text-[11px] cursor-pointer"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="admin-card rounded-2xl p-8 text-center text-sm text-[#b8ad98]">
          No hay arreglos que coincidan con los filtros actuales.
        </div>
      )}
    </div>
  )
}
