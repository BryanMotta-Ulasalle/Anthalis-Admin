import { useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import {
  createEmptyCarouselSlide,
  deleteOrderedRow,
  moveItem,
  reorderItem,
  upsertOrderedRow,
} from './sectionsModel.js'

export default function CarouselManager({ slides = [], products = [], categories = [], user, onNotify }) {
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const sorted = [...slides].sort((a, b) => Number(a.orden) - Number(b.orden))

  async function persist(nextRows, message) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore('carrusel', nextRows)
      setNotice(message)
      onNotify?.(message, 'success')
      return true
    } catch (err) {
      const errMsg = err.message || 'No se pudo guardar el carrusel.'
      setError(errMsg)
      onNotify?.(errMsg, 'error')
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !editing) return
    setUploading(true)
    setError('')
    try {
      const url = await uploadImageToCloudinary(file, {
        folder: 'anthalis/carrusel',
        getIdToken: () => user.getIdToken(),
      })
      setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: url } }))
    } catch (err) {
      setError(err.message || 'Error al subir la foto.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSave() {
    if (!editing) return
    try {
      const next = upsertOrderedRow('carrusel', sorted, editing.row, editing.isNew ? '' : editing.originalId)
      const ok = await persist(next, editing.isNew ? 'Diapositiva añadida.' : 'Diapositiva guardada.')
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'Revisa los datos de la diapositiva.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-serif text-[#e2c585]">Carrusel de portada</h2>
          <p className="text-xs text-[#b8ad98]">La portada muestra hasta 6 tarjetas activas en este orden.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setNotice('')
            setEditing({ row: createEmptyCarouselSlide(sorted), isNew: true, originalId: '' })
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-xs font-semibold cursor-pointer"
        >
          + Nueva tarjeta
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

      {editing && (
        <div className="rounded-2xl border border-[#c8a45c]/50 bg-[#16130f] p-4 sm:p-5 space-y-4">
          <h3 className="font-serif text-base text-[#e2c585]">
            {editing.isNew ? 'Nueva tarjeta del carrusel' : 'Editar tarjeta del carrusel'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Vincular a un producto</span>
              <select
                value={editing.row.producto_id || ''}
                onChange={e =>
                  setEditing(prev => ({
                    ...prev,
                    row: { ...prev.row, producto_id: e.target.value, subcategoria_id: e.target.value ? '' : prev.row.subcategoria_id },
                  }))
                }
                className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
              >
                <option value="">Ninguno</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">O vincular a una colección</span>
              <select
                value={editing.row.subcategoria_id || ''}
                onChange={e =>
                  setEditing(prev => ({
                    ...prev,
                    row: { ...prev.row, subcategoria_id: e.target.value, producto_id: e.target.value ? '' : prev.row.producto_id },
                  }))
                }
                className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
              >
                <option value="">Ninguna</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Título personalizado (opcional)</span>
              <input
                type="text"
                value={editing.row.titulo || ''}
                onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, titulo: e.target.value } }))}
                placeholder="Si se deja vacío hereda del producto/colección"
                className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Enlace interno opcional</span>
              <input
                type="text"
                value={editing.row.enlace || ''}
                onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, enlace: e.target.value } }))}
                placeholder="/colecciones?coleccion=suspiros"
                className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[#b8ad98]">Descripción personalizada (opcional)</span>
            <textarea
              rows={2}
              value={editing.row.descripcion || ''}
              onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, descripcion: e.target.value } }))}
              className="w-full rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 text-sm text-[#efe7d6]"
            />
          </label>

          <div className="rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#e2c585]">Foto personalizada (opcional)</span>
              <label className="min-h-[38px] px-3 rounded-xl border border-[#c8a45c] text-xs text-[#e2c585] inline-flex items-center cursor-pointer">
                {uploading ? 'Subiendo…' : 'Subir foto'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              value={editing.row.imagen || ''}
              onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: e.target.value } }))}
              placeholder="Vacío para usar la foto del producto vinculado"
              className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {!editing.isNew ? (
              <ConfirmDeleteButton
                disabled={saving}
                onConfirm={async () => {
                  const next = deleteOrderedRow('carrusel', sorted, editing.row.id)
                  const ok = await persist(next, 'Tarjeta eliminada.')
                  if (ok) setEditing(null)
                }}
              />
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#2c271f] text-xs text-[#b8ad98] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={handleSave}
                className="min-h-[42px] px-5 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-xs font-semibold text-[#e2c585] cursor-pointer"
              >
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {sorted.map((slide, index) => {
          const linkedProduct = products.find(p => p.id === slide.producto_id)
          const linkedCat = categories.find(c => c.id === slide.subcategoria_id)
          const previewImage = slide.imagen || linkedProduct?.imagen || linkedCat?.imagen || ''
          const title = slide.titulo || linkedProduct?.nombre || linkedCat?.nombre || slide.id

          return (
            <div
              key={slide.id}
              draggable={!saving}
              onDragStart={() => setDragIndex(index)}
              onDragOver={e => e.preventDefault()}
              onDrop={async () => {
                if (dragIndex === null || dragIndex === index) return
                const next = reorderItem(sorted, dragIndex, index)
                setDragIndex(null)
                await persist(next, 'Orden actualizado.')
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`rounded-2xl border bg-[#16130f] p-3.5 flex items-center gap-3 transition ${
                dragIndex === index ? 'border-[#c8a45c] opacity-75' : 'border-[#2c271f]'
              }`}
            >
              <span
                aria-hidden="true"
                title="Arrastrar para reordenar"
                className="text-[#8f8574] cursor-grab select-none shrink-0 text-sm leading-none"
              >
                ⋮⋮
              </span>
              <img
                src={imageFor(previewImage)}
                alt={title}
                className="w-14 h-14 rounded-xl object-contain bg-[#0c0b0a] border border-[#2c271f] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-serif text-sm text-[#efe7d6] truncate">
                  {slide.orden}. {title}
                </p>
                <p className="text-[11px] text-[#8f8574] truncate">
                  {slide.producto_id ? `Producto: ${slide.producto_id}` : slide.subcategoria_id ? `Colección: ${slide.subcategoria_id}` : 'Personalizada'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={saving || index === 0}
                  onClick={() => persist(moveItem(sorted, index, -1), 'Orden actualizado.')}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs disabled:opacity-30 cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={saving || index === sorted.length - 1}
                  onClick={() => persist(moveItem(sorted, index, 1), 'Orden actualizado.')}
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs disabled:opacity-30 cursor-pointer"
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    persist(
                      sorted.map(item =>
                        item.id === slide.id ? { ...item, activo: item.activo === 'SI' ? 'NO' : 'SI' } : item,
                      ),
                      'Estado actualizado.',
                    )
                  }
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] border cursor-pointer ${
                    slide.activo === 'SI'
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574]'
                  }`}
                >
                  {slide.activo === 'SI' ? 'Activa' : 'Oculta'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setNotice('')
                    setEditing({ row: slide, isNew: false, originalId: slide.id })
                  }}
                  className="min-h-[36px] px-3 rounded-lg border border-[#c8a45c]/70 text-xs text-[#e2c585] cursor-pointer"
                >
                  Editar
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
