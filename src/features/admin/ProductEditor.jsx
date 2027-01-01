import { useEffect, useMemo, useState } from 'react'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import ProductCardPreview from './ProductCardPreview.jsx'
import { groupCategoriesByCollection } from './sectionsModel.js'
import {
  AVAILABILITY_OPTIONS,
  COLOR_OPTIONS,
  FLOWER_OPTIONS,
  PRODUCT_TYPES,
  SIZE_OPTIONS,
  WRAPPING_OPTIONS,
  parseFlowerQuantities,
  parseFlowersAndColors,
  serializeFlowerQuantities,
  serializeFlowersAndColors,
  slugifyId,
  validateProductDraftTabs,
} from './productModel.js'

const TABS = [
  { id: 'basico', label: 'Básico' },
  { id: 'precios', label: 'Precios' },
  { id: 'flores', label: 'Flores' },
  { id: 'personalizacion', label: 'Extras' },
]

function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-[#0c0b0a] border border-[#2c271f] hover:border-[#3c3429] transition cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm text-[#efe7d6]">{label}</span>
        {hint && <span className="block text-[11px] text-[#8f8574]">{hint}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="sr-only"
      />
      <span className="admin-switch" data-checked={checked} aria-hidden="true" />
    </label>
  )
}

export default function ProductEditor({
  initialProduct,
  isNew,
  mainCategories = [],
  categories,
  user,
  saving,
  error,
  onSave,
  onDelete,
  onCancel,
  onDirtyChange,
}) {
  const [draft, setDraft] = useState(initialProduct)
  const [tab, setTab] = useState('basico')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [customFlower, setCustomFlower] = useState('')
  const [qtyFlower, setQtyFlower] = useState('Rosas')
  const [qtyAmount, setQtyAmount] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showMobilePreview, setShowMobilePreview] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [squareCrop, setSquareCrop] = useState(true)
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [unlockId, setUnlockId] = useState(false)

  useEffect(() => {
    setUnlockId(false)
  }, [initialProduct?.id, isNew])

  const initialSnapshot = useMemo(() => JSON.stringify(initialProduct), [initialProduct])
  const isDirty = useMemo(() => {
    const { _idTouched, ...cleanDraft } = draft
    return JSON.stringify(cleanDraft) !== initialSnapshot
  }, [draft, initialSnapshot])
  const tabErrors = useMemo(() => validateProductDraftTabs(draft), [draft])
  const showTabDot = tabId => {
    if (tabId === 'basico' && isNew && !attemptedSave && !String(draft.nombre || '').trim()) {
      return tabErrors.basico.some(msg => !msg.includes('Falta el nombre'))
    }
    return (tabErrors[tabId] || []).length > 0
  }
  const activeTabError = (() => {
    const list = tabErrors[tab] || []
    if (!list.length) return ''
    if (tab === 'basico' && isNew && !attemptedSave && !String(draft.nombre || '').trim()) {
      return list.find(msg => !msg.includes('Falta el nombre')) || ''
    }
    return list[0]
  })()

  useEffect(() => {
    onDirtyChange?.(isDirty)
    return () => onDirtyChange?.(false)
  }, [isDirty, onDirtyChange])

  function handleRequestCancel() {
    if (isDirty) {
      setConfirmExit(true)
      return
    }
    onCancel()
  }

  const setField = (key, value) => setDraft(prev => ({ ...prev, [key]: value }))
  const flowerEntries = parseFlowersAndColors(draft.flores_y_colores)
  const quantityEntries = parseFlowerQuantities(draft.flores_cantidades)

  const activeCategoryName = categories.find(c => c.id === draft.categoria)?.nombre || draft.categoria
  const categoryGroups = useMemo(
    () => groupCategoriesByCollection(mainCategories, categories),
    [mainCategories, categories],
  )
  const additionalCategoryGroups = useMemo(
    () => groupCategoriesByCollection(mainCategories, categories.filter(cat => cat.id !== draft.categoria)),
    [mainCategories, categories, draft.categoria],
  )
  const selectedSubs = new Set(
    String(draft.subcategorias || '')
      .split(/[|,]/)
      .map(s => s.trim())
      .filter(Boolean),
  )

  function toggleSubcategory(subId) {
    const next = new Set(selectedSubs)
    if (next.has(subId)) next.delete(subId)
    else next.add(subId)
    setField('subcategorias', [...next].join('|'))
  }

  function toggleFlower(flowerName) {
    const exists = flowerEntries.some(f => f.flower.toLowerCase() === flowerName.toLowerCase())
    const next = exists
      ? flowerEntries.filter(f => f.flower.toLowerCase() !== flowerName.toLowerCase())
      : [...flowerEntries, { flower: flowerName, colors: [] }]
    setField('flores_y_colores', serializeFlowersAndColors(next))
  }

  function toggleFlowerColor(flowerName, color) {
    const next = flowerEntries.map(entry => {
      if (entry.flower.toLowerCase() !== flowerName.toLowerCase()) return entry
      const hasColor = entry.colors.includes(color)
      return {
        ...entry,
        colors: hasColor ? entry.colors.filter(c => c !== color) : [...entry.colors, color],
      }
    })
    setField('flores_y_colores', serializeFlowersAndColors(next))
  }

  function addCustomFlower() {
    const clean = customFlower.trim()
    if (!clean) return
    if (!flowerEntries.some(f => f.flower.toLowerCase() === clean.toLowerCase())) {
      setField('flores_y_colores', serializeFlowersAndColors([...flowerEntries, { flower: clean, colors: [] }]))
    }
    setCustomFlower('')
  }

  function addQuantityRow() {
    if (!qtyFlower.trim() || !qtyAmount.trim()) return
    const next = [...quantityEntries, { flower: qtyFlower.trim(), amount: qtyAmount.trim() }]
    setField('flores_cantidades', serializeFlowerQuantities(next))
    setQtyAmount('')
  }

  function removeQuantityRow(index) {
    const next = quantityEntries.filter((_, idx) => idx !== index)
    setField('flores_cantidades', serializeFlowerQuantities(next))
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setUploadError('')
    try {
      const url = await uploadImageToCloudinary(file, {
        folder: 'anthalis/productos',
        getIdToken: () => user.getIdToken(),
        squareCrop,
      })
      setField('imagen', url)
    } catch (err) {
      setUploadError(err.message || 'No se pudo subir la imagen')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Cabecera de edición */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={handleRequestCancel}
          className="min-h-[40px] px-4 rounded-full border border-[#2c271f] bg-[#16130f] text-xs font-medium text-[#efe7d6] hover:border-[#c8a45c] cursor-pointer transition"
        >
          ← Volver
        </button>

        <div className="flex items-center gap-2 min-w-0">
          {isDirty && (
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#c97a16] text-[#0c0b0a] shrink-0">
              Sin guardar
            </span>
          )}
          <h2 className="hidden sm:block admin-heading text-base sm:text-lg text-[#e2c585] truncate">
            {isNew ? 'Nuevo arreglo' : draft.nombre || 'Editar arreglo'}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowMobilePreview(prev => !prev)}
            className="lg:hidden min-h-[40px] px-4 rounded-full border border-[#2c271f] bg-[#16130f] text-xs font-medium text-[#efe7d6] hover:border-[#c8a45c] cursor-pointer transition"
          >
            {showMobilePreview ? 'Ocultar tarjeta' : 'Ver tarjeta'}
          </button>
          {(isDirty || isNew) && (
            <button
              type="button"
              disabled={saving || uploading}
              onClick={() => {
                setAttemptedSave(true)
                onSave(draft)
              }}
              className="admin-pill-save min-h-[38px] px-4 rounded-full text-xs cursor-pointer"
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          )}
        </div>
      </div>

      {confirmExit && (
        <div
          role="alert"
          className="rounded-2xl border border-[#c8a45c]/60 bg-[#1d170f] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
        >
          <span className="text-[#efe7d6]">Tienes cambios sin guardar en este arreglo.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-3.5 rounded-xl bg-red-600 text-white font-semibold cursor-pointer"
            >
              Salir sin guardar
            </button>
            <button
              type="button"
              onClick={() => setConfirmExit(false)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#2c271f] bg-[#0c0b0a] text-[#efe7d6] cursor-pointer"
            >
              Seguir editando
            </button>
          </div>
        </div>
      )}

      {showMobilePreview && (
        <div className="lg:hidden">
          <ProductCardPreview compact product={draft} categoryName={activeCategoryName} />
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-3.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Formulario por pestañas */}
        <div className="admin-card lg:col-span-8 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-4 gap-1.5 bg-[#0c0b0a] p-1.5 rounded-xl border border-[#2c271f]">
            {TABS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  tab === item.id
                    ? 'bg-[#efe7d6] text-[#0c0b0a] font-bold shadow-sm'
                    : 'text-[#b8ad98] hover:text-[#efe7d6] hover:bg-[#1a1510]'
                }`}
              >
                <span>{item.label}</span>
                {showTabDot(item.id) && (
                  <span
                    aria-label="Pestaña con observaciones"
                    className="w-2 h-2 rounded-full bg-red-400 shrink-0"
                  />
                )}
              </button>
            ))}
          </div>

          {activeTabError && (
            <p role="alert" className="rounded-xl border border-red-500/35 bg-red-950/30 px-3 py-2 text-[11px] text-red-200">
              {activeTabError}
            </p>
          )}

          {tab === 'basico' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#b8ad98]">
                    <span>Nombre del arreglo *</span>
                    <span className="tabular-nums text-[11px] text-[#8f8574]">
                      {String(draft.nombre || '').length} / 100
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={100}
                    value={draft.nombre}
                    onChange={e => {
                      const nombre = e.target.value
                      setDraft(prev => ({
                        ...prev,
                        nombre,
                        id: isNew && !prev._idTouched ? slugifyId(nombre) : prev.id,
                      }))
                    }}
                    placeholder="Ej. Suspiros · 05"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  />
                </label>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="product-slug-input" className="text-xs text-[#b8ad98]">
                      Identificador URL (slug)
                    </label>
                    {!isNew && (
                      <button
                        type="button"
                        onClick={() => setUnlockId(prev => !prev)}
                        className="text-[11px] font-medium text-[#e2c585] hover:underline cursor-pointer"
                      >
                        {unlockId ? 'Bloquear' : 'Cambiar URL'}
                      </button>
                    )}
                  </div>
                  <input
                    id="product-slug-input"
                    type="text"
                    disabled={!isNew && !unlockId}
                    value={draft.id}
                    onChange={e => setDraft(prev => ({ ...prev, id: slugifyId(e.target.value), _idTouched: true }))}
                    placeholder="princesa-pm1"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                  {!isNew && unlockId && (
                    <p role="alert" className="text-[11px] text-amber-300 leading-snug pt-0.5">
                      Cambiar este identificador puede romper enlaces compartidos o tarjetas del carrusel vinculadas a este arreglo.
                    </p>
                  )}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#b8ad98]">Código interno (opcional)</span>
                <input
                  type="text"
                  value={draft.codigo || ''}
                  onChange={e => setField('codigo', e.target.value)}
                  placeholder="Ej. PG1, S-01"
                  className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[#b8ad98]">
                  <span>Descripción</span>
                  <span className="tabular-nums text-[11px] text-[#8f8574]">
                    {String(draft.descripcion || '').length} / 300
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={draft.descripcion}
                  onChange={e => setField('descripcion', e.target.value)}
                  placeholder="Describe flores, estilo o detalles incluidos..."
                  className="admin-input w-full rounded-xl p-3 text-sm"
                />
              </label>

              {/* Fotografía + Cloudinary */}
              <div className="rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#e2c585]">Fotografía del producto</span>
                  <label className="min-h-[40px] px-3.5 rounded-xl bg-[#16130f] border border-[#c8a45c] text-xs font-semibold text-[#e2c585] inline-flex items-center cursor-pointer hover:bg-[#1d1810]">
                    {uploading ? 'Subiendo foto…' : 'Subir foto desde dispositivo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] text-[#b8ad98] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={squareCrop}
                    onChange={e => setSquareCrop(e.target.checked)}
                    className="w-4 h-4 accent-[#c8a45c]"
                  />
                  <span>Recorte cuadrado 1:1 (recomendado)</span>
                </label>
                {uploadError && <p className="text-xs text-red-300">{uploadError}</p>}
                <input
                  type="text"
                  value={draft.imagen}
                  onChange={e => setField('imagen', e.target.value)}
                  placeholder="Clave local (ej. suspiros-01) o URL https://res.cloudinary.com/..."
                  className="w-full min-h-[42px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6] focus:outline-none focus:border-[#c8a45c]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Subcategoría principal *</span>
                  <select
                    value={draft.categoria}
                    onChange={e => setField('categoria', e.target.value)}
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  >
                    {categoryGroups.map(group => (
                      <optgroup key={group.collection.id} label={group.collection.nombre}>
                        {group.categories.map(cat => (
                          <option key={cat.id} value={cat.id}>
                            {cat.nombre}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Tipo de producto</span>
                  <select
                    value={draft.tipo_producto || 'ramo'}
                    onChange={e => setField('tipo_producto', e.target.value)}
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  >
                    {PRODUCT_TYPES.map(type => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Talla</span>
                  <select
                    value={draft.talla}
                    onChange={e => setField('talla', e.target.value)}
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  >
                    {SIZE_OPTIONS.map(size => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-[#2c271f] bg-[#0c0b0a]/70 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#e2c585]">
                    También mostrar en otras subcategorías (opcional)
                  </span>
                  {selectedSubs.size > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#c8a45c]/20 text-[#e2c585] admin-num">
                      {selectedSubs.size} {selectedSubs.size === 1 ? 'seleccionada' : 'seleccionadas'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#8f8574] leading-relaxed">
                  Opcional: si este arreglo también encaja en otras subcategorías (por ejemplo, ocasiones, eventos o tipos de arreglo) además de su subcategoría principal, toca los botones para incluirlo allí.
                </p>
                <div className="space-y-3 pt-0.5">
                  {additionalCategoryGroups.map(group => (
                    <div key={group.collection.id} className="space-y-1.5">
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#8f8574]">
                        {group.collection.nombre}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {group.categories.map(cat => {
                          const active = selectedSubs.has(cat.id)
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => toggleSubcategory(cat.id)}
                              aria-pressed={active}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs border inline-flex items-center gap-1.5 cursor-pointer transition ${
                                active
                                  ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold shadow-sm'
                                  : 'bg-[#16130f] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/60 hover:text-[#efe7d6]'
                              }`}
                            >
                              <span aria-hidden="true" className="text-[11px] leading-none">
                                {active ? '✓' : '+'}
                              </span>
                              <span>{cat.nombre}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'precios' && (
            <div className="space-y-4">
              <ToggleRow
                label="Mostrar como «Por cotizar»"
                hint="Oculta el precio numérico y deriva al cliente a cotizar por WhatsApp."
                checked={draft.consultar_precio === 'SI' || draft.precio_tipo !== 'CONFIRMADO'}
                onChange={checked =>
                  setDraft(prev => ({
                    ...prev,
                    consultar_precio: checked ? 'SI' : 'NO',
                    precio_tipo: checked ? 'PENDIENTE' : 'CONFIRMADO',
                    en_oferta: checked ? 'NO' : prev.en_oferta,
                    precio_oferta: checked ? '' : prev.precio_oferta,
                  }))
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Precio normal (S/)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.precio}
                    onChange={e => setField('precio', e.target.value)}
                    placeholder="90.00"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm admin-num"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Disponibilidad</span>
                  <select
                    value={draft.disponible}
                    onChange={e => setField('disponible', e.target.value)}
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  >
                    {AVAILABILITY_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {draft.consultar_precio !== 'SI' && draft.precio_tipo === 'CONFIRMADO' && (
                <div className="space-y-3 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3.5">
                  <ToggleRow
                    label="Activar precio de oferta"
                    checked={draft.en_oferta === 'SI'}
                    onChange={checked =>
                      setDraft(prev => ({
                        ...prev,
                        en_oferta: checked ? 'SI' : 'NO',
                        precio_oferta: checked ? prev.precio_oferta : '',
                      }))
                    }
                  />
                  {draft.en_oferta === 'SI' && (
                    <label className="block space-y-1">
                      <span className="text-xs text-[#e2c585]">Precio de oferta (S/)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.precio_oferta}
                        onChange={e => setField('precio_oferta', e.target.value)}
                        placeholder="75.00"
                        className="w-full min-h-[44px] rounded-xl bg-[#16130f] border border-[#c8a45c]/60 px-3 text-sm text-[#efe7d6] tabular-nums"
                      />
                    </label>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <ToggleRow
                  label="Visible en tienda"
                  checked={draft.visible === 'SI'}
                  onChange={checked => setField('visible', checked ? 'SI' : 'NO')}
                />
                <ToggleRow
                  label="Destacado"
                  checked={draft.destacado === 'SI'}
                  onChange={checked => setField('destacado', checked ? 'SI' : 'NO')}
                />
                <ToggleRow
                  label="Más vendido"
                  checked={draft.mas_vendido === 'SI'}
                  onChange={checked => setField('mas_vendido', checked ? 'SI' : 'NO')}
                />
                <ToggleRow
                  label="Novedad"
                  checked={draft.novedad === 'SI'}
                  onChange={checked => setField('novedad', checked ? 'SI' : 'NO')}
                />
                <ToggleRow
                  label="Etiqueta Premium"
                  checked={draft.premium === 'SI'}
                  onChange={checked => setField('premium', checked ? 'SI' : '')}
                />
                <ToggleRow
                  label="Etiqueta Buchón"
                  checked={draft.buchon === 'SI'}
                  onChange={checked => setField('buchon', checked ? 'SI' : '')}
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Orden en destacados (opcional)</span>
                  <input
                    type="number"
                    min="1"
                    value={draft.orden_destacados}
                    onChange={e => setField('orden_destacados', e.target.value)}
                    placeholder="1"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm admin-num"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Orden en favoritos (opcional)</span>
                  <input
                    type="number"
                    min="1"
                    value={draft.orden_favoritos}
                    onChange={e => setField('orden_favoritos', e.target.value)}
                    placeholder="1"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm admin-num"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#b8ad98]">Fecha de ingreso (para ordenar novedades)</span>
                <input
                  type="date"
                  value={draft.fecha_ingreso || ''}
                  onChange={e => setField('fecha_ingreso', e.target.value)}
                  className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm admin-num"
                />
              </label>
            </div>
          )}

          {tab === 'flores' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#e2c585]">Flores del arreglo (para el buscador)</span>
                <div className="flex flex-wrap gap-1.5">
                  {FLOWER_OPTIONS.map(flower => {
                    const active = flowerEntries.some(f => f.flower.toLowerCase() === flower.toLowerCase())
                    return (
                      <button
                        key={flower}
                        type="button"
                        onClick={() => toggleFlower(flower)}
                        className={`min-h-[38px] px-3.5 rounded-full text-xs border cursor-pointer transition ${
                          active
                            ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold'
                            : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/50'
                        }`}
                      >
                        {flower}
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customFlower}
                    onChange={e => setCustomFlower(e.target.value)}
                    placeholder="Agregar otra flor..."
                    className="flex-1 min-h-[42px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                  />
                  <button
                    type="button"
                    onClick={addCustomFlower}
                    className="min-h-[42px] px-4 rounded-xl border border-[#c8a45c] text-xs text-[#e2c585] cursor-pointer"
                  >
                    Añadir
                  </button>
                </div>
              </div>

              {flowerEntries.length > 0 && (
                <div className="space-y-2.5">
                  <span className="text-xs text-[#b8ad98]">Colores por cada flor seleccionada</span>
                  {flowerEntries.map(entry => (
                    <div key={entry.flower} className="rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <strong className="text-xs text-[#efe7d6]">{entry.flower}</strong>
                        <button
                          type="button"
                          onClick={() => toggleFlower(entry.flower)}
                          className="text-[11px] text-[#b8ad98] hover:text-red-300 cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_OPTIONS.map(color => {
                          const active = entry.colors.includes(color)
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => toggleFlowerColor(entry.flower, color)}
                              className={`min-h-[32px] px-2.5 rounded-full text-[11px] border capitalize cursor-pointer ${
                                active
                                  ? 'bg-[#c8a45c] text-[#0c0b0a] border-[#c8a45c] font-semibold'
                                  : 'bg-[#16130f] text-[#b8ad98] border-[#2c271f]'
                              }`}
                            >
                              {color}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <span className="text-xs text-[#b8ad98]">Color de envoltorio</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setField('color_envoltorio', '')}
                    className={`min-h-[36px] px-3.5 rounded-full text-xs border cursor-pointer transition ${
                      !draft.color_envoltorio
                        ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold'
                        : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/50'
                    }`}
                  >
                    Sin especificar
                  </button>
                  {WRAPPING_OPTIONS.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setField('color_envoltorio', color)}
                      className={`min-h-[36px] px-3.5 rounded-full text-xs border capitalize cursor-pointer transition ${
                        draft.color_envoltorio === color
                          ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold'
                          : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/50'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cantidades por flor */}
              <div className="space-y-2 rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3">
                <span className="text-xs font-medium text-[#e2c585]">Cantidades por flor (opcional)</span>
                <p className="text-[11px] text-[#8f8574]">Ejemplo: Rosas → 12 unidades, Lirios → 3 flores</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={qtyFlower}
                    onChange={e => setQtyFlower(e.target.value)}
                    placeholder="Flor"
                    className="sm:w-1/3 min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                  />
                  <input
                    type="text"
                    value={qtyAmount}
                    onChange={e => setQtyAmount(e.target.value)}
                    placeholder="Ej. 12 unidades"
                    className="flex-1 min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                  />
                  <button
                    type="button"
                    onClick={addQuantityRow}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#c8a45c] text-xs text-[#e2c585] cursor-pointer"
                  >
                    Agregar
                  </button>
                </div>
                {quantityEntries.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {quantityEntries.map((item, idx) => (
                      <li
                        key={`${item.flower}-${idx}`}
                        className="flex items-center justify-between text-xs bg-[#16130f] rounded-lg px-3 py-2"
                      >
                        <span>
                          <strong>{item.flower}:</strong> {item.amount}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeQuantityRow(idx)}
                          className="text-[#b8ad98] hover:text-red-300 cursor-pointer"
                        >
                          Quitar
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === 'personalizacion' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Estilo de ramo</span>
                  <select
                    value={draft.estilo_ramo}
                    onChange={e => setField('estilo_ramo', e.target.value)}
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  >
                    <option value="">Sin especificar</option>
                    <option value="redondo">Redondo</option>
                    <option value="frontal">Frontal</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#b8ad98]">Color de lazo</span>
                  <input
                    type="text"
                    value={draft.color_lazo}
                    onChange={e => setField('color_lazo', e.target.value)}
                    placeholder="Ej. dorado, blanco"
                    className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                  />
                </label>
              </div>

              {/* Cinta */}
              <div className="space-y-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3">
                <ToggleRow
                  label="Incluye cinta personalizada"
                  checked={draft.cinta_incluida === 'SI'}
                  onChange={checked => setField('cinta_incluida', checked ? 'SI' : '')}
                />
                {draft.cinta_incluida === 'SI' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <input
                      type="text"
                      value={draft.cinta_color}
                      onChange={e => setField('cinta_color', e.target.value)}
                      placeholder="Color de cinta"
                      className="min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                    />
                    <input
                      type="text"
                      value={draft.cinta_frase}
                      onChange={e => setField('cinta_frase', e.target.value)}
                      placeholder="Frase sugerida"
                      className="min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                    />
                  </div>
                )}
              </div>

              {/* Corona y Mariposas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3">
                  <ToggleRow
                    label="Incluye corona"
                    checked={draft.corona_incluida === 'SI'}
                    onChange={checked => setField('corona_incluida', checked ? 'SI' : '')}
                  />
                  {draft.corona_incluida === 'SI' && (
                    <input
                      type="text"
                      value={draft.corona_color}
                      onChange={e => setField('corona_color', e.target.value)}
                      placeholder="Color (ej. dorado)"
                      className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                    />
                  )}
                </div>

                <div className="space-y-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3">
                  <ToggleRow
                    label="Incluye mariposas"
                    checked={draft.mariposas_incluidas === 'SI'}
                    onChange={checked => setField('mariposas_incluidas', checked ? 'SI' : '')}
                  />
                  {draft.mariposas_incluidas === 'SI' && (
                    <input
                      type="text"
                      value={draft.mariposas_color}
                      onChange={e => setField('mariposas_color', e.target.value)}
                      placeholder="Color (ej. dorado)"
                      className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                    />
                  )}
                </div>
              </div>

              {/* Chocolates y Peluche */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3">
                  <ToggleRow
                    label="Incluye chocolates"
                    checked={draft.chocolates_incluidos === 'SI'}
                    onChange={checked => setField('chocolates_incluidos', checked ? 'SI' : '')}
                  />
                  {draft.chocolates_incluidos === 'SI' && (
                    <div className="space-y-2">
                      <select
                        value={draft.chocolates_presentacion}
                        onChange={e => setField('chocolates_presentacion', e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                      >
                        <option value="">Presentación</option>
                        <option value="integrado">Integrado</option>
                        <option value="separado">Separado</option>
                      </select>
                      <input
                        type="text"
                        value={draft.chocolates_modelo}
                        onChange={e => setField('chocolates_modelo', e.target.value)}
                        placeholder="Modelo (ej. Ferrero x8)"
                        className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2 rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3">
                  <ToggleRow
                    label="Incluye peluche"
                    checked={draft.peluche_incluido === 'SI'}
                    onChange={checked => setField('peluche_incluido', checked ? 'SI' : '')}
                  />
                  {draft.peluche_incluido === 'SI' && (
                    <div className="space-y-2">
                      <select
                        value={draft.peluche_presentacion}
                        onChange={e => setField('peluche_presentacion', e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                      >
                        <option value="">Presentación</option>
                        <option value="integrado">Integrado</option>
                        <option value="separado">Separado</option>
                      </select>
                      <input
                        type="text"
                        value={draft.peluche_modelo}
                        onChange={e => setField('peluche_modelo', e.target.value)}
                        placeholder="Modelo (ej. Osito crema)"
                        className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Botonera guardar / eliminar */}
          <div className="pt-3 border-t border-[#2c271f] flex flex-wrap items-center justify-between gap-3">
            {!isNew ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(initialProduct.id)}
                    disabled={saving}
                    className="min-h-[44px] px-3.5 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirmar eliminar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#2c271f] text-xs text-[#b8ad98] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={saving}
                  className="admin-danger-btn min-h-[44px] px-4 rounded-full text-xs font-medium cursor-pointer"
                >
                  Eliminar
                </button>
              )
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => {
                setAttemptedSave(true)
                onSave(draft)
              }}
              disabled={saving || uploading}
              className="admin-btn-gold min-h-[48px] px-6 rounded-xl text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </div>

        {/* Vista previa en vivo (escritorio) */}
        <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20">
          <ProductCardPreview product={draft} categoryName={activeCategoryName} />
        </div>
      </div>
    </div>
  )
}
