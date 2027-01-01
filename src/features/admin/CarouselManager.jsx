import { useEffect, useMemo, useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import AdminIcon from './AdminIcons.jsx'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import {
  createEmptyCarouselSlide,
  deleteOrderedRow,
  groupCategoriesByCollection,
  moveItem,
  reorderItem,
  upsertOrderedRow,
} from './sectionsModel.js'

export default function CarouselManager({ slides = [], products = [], mainCategories = [], categories = [], user, onNotify, onDirtyChange }) {
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const isDirty = useMemo(
    () => Boolean(editing && JSON.stringify(editing.row) !== editing.initialSnapshot),
    [editing],
  )

  useEffect(() => {
    onDirtyChange?.(isDirty)
    return () => onDirtyChange?.(false)
  }, [isDirty, onDirtyChange])

  const sorted = [...slides].sort((a, b) => Number(a.orden) - Number(b.orden))
  const categoryGroups = groupCategoriesByCollection(mainCategories, categories)
  const liveSlideIds = new Set(
    sorted
      .filter(slide => {
        if (slide.activo !== 'SI') return false
        const linkedProduct = products.find(p => p.id === slide.producto_id)
        const linkedCat = categories.find(c => c.id === slide.subcategoria_id)
        return Boolean(slide.imagen || linkedProduct?.imagen || linkedCat?.imagen)
      })
      .slice(0, 6)
      .map(slide => slide.id),
  )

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

  function renderEditorForm() {
    if (!editing) return null
    return (
      <div className="admin-card rounded-2xl !border-[#c8a45c]/60 p-4 sm:p-5 space-y-4">
        <h3 className="admin-heading text-base text-[#e2c585]">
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
              className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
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
            <span className="text-xs text-[#b8ad98]">O vincular a una subcategoría</span>
            <select
              value={editing.row.subcategoria_id || ''}
              onChange={e =>
                setEditing(prev => ({
                  ...prev,
                  row: { ...prev.row, subcategoria_id: e.target.value, producto_id: e.target.value ? '' : prev.row.producto_id },
                }))
              }
              className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
            >
              <option value="">Ninguna</option>
              {categoryGroups.map(group => (
                <optgroup key={group.collection.id} label={group.collection.nombre}>
                  {group.categories.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </optgroup>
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
              placeholder="Si se deja vacío hereda del producto/subcategoría"
              className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-[#b8ad98]">Enlace interno opcional</span>
            <input
              type="text"
              value={editing.row.enlace || ''}
              onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, enlace: e.target.value } }))}
              placeholder="/colecciones?coleccion=princesa"
              className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#b8ad98]">Descripción personalizada (opcional)</span>
          <textarea
            rows={2}
            value={editing.row.descripcion || ''}
            onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, descripcion: e.target.value } }))}
            className="admin-input w-full rounded-xl p-3 text-sm"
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
          {(() => {
            const linkedProduct = products.find(p => p.id === editing.row.producto_id)
            const linkedCat = categories.find(c => c.id === editing.row.subcategoria_id)
            const effectiveImage = editing.row.imagen || linkedProduct?.imagen || linkedCat?.imagen || ''
            if (!effectiveImage) return null
            return (
              <div className="flex items-center gap-3">
                <img
                  src={imageFor(effectiveImage)}
                  alt="Vista previa de tarjeta"
                  className="w-24 h-24 rounded-xl object-contain bg-[#16130f] border border-[#2c271f] shrink-0"
                />
                <div className="space-y-2">
                  <p className="text-[11px] text-[#8f8574]">
                    {editing.row.imagen ? 'Foto personalizada' : 'Heredada del vínculo'}
                  </p>
                  {editing.row.imagen && (
                    <button
                      type="button"
                      onClick={() => setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: '' } }))}
                      className="min-h-[34px] px-3 rounded-full border border-[#2c271f] text-xs text-[#b8ad98] hover:text-red-300 hover:border-red-500/40 cursor-pointer transition"
                    >
                      Quitar foto
                    </button>
                  )}
                </div>
              </div>
            )
          })()}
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
              className="admin-btn-gold min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="admin-heading text-lg text-[#e2c585]">Carrusel de portada</h2>
          <p className="text-xs text-[#b8ad98]">La portada muestra hasta 6 tarjetas activas en este orden.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setNotice('')
            const row = createEmptyCarouselSlide(sorted)
            setEditing({ row, isNew: true, originalId: '', initialSnapshot: JSON.stringify(row) })
          }}
          className="admin-btn-gold min-h-[44px] px-4 sm:px-5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <AdminIcon name="plus" size={16} />
          <span>Nueva tarjeta</span>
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

      {editing?.isNew && renderEditorForm()}

      <div className="space-y-2.5">
        {sorted.map((slide, index) => {
          const linkedProduct = products.find(p => p.id === slide.producto_id)
          const linkedCat = categories.find(c => c.id === slide.subcategoria_id)
          const previewImage = slide.imagen || linkedProduct?.imagen || linkedCat?.imagen || ''
          const title = slide.titulo || linkedProduct?.nombre || linkedCat?.nombre || slide.id
          const isEditingThis = Boolean(editing && !editing.isNew && editing.originalId === slide.id)

          return (
            <div key={slide.id} className="space-y-2">
              <div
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
                className={`admin-card admin-card-interactive rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${
                  dragIndex === index
                    ? '!border-[#c8a45c] opacity-75'
                    : isEditingThis
                      ? '!border-[#c8a45c]'
                      : ''
                }`}
              >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  aria-hidden="true"
                  title="Arrastrar para reordenar"
                  className="hidden sm:inline text-[#8f8574] cursor-grab select-none shrink-0 text-sm leading-none"
                >
                  ⋮⋮
                </span>
                <img
                  src={imageFor(previewImage)}
                  alt={title}
                  className="w-14 h-14 rounded-xl object-contain bg-[#0c0b0a] border border-[#2c271f] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#0c0b0a] border border-[#2c271f] text-[10px] font-semibold text-[#c8a45c] admin-num shrink-0">
                      #{slide.orden}
                    </span>
                    <p className="admin-heading text-sm text-[#efe7d6] truncate">
                      {title}
                    </p>
                    {liveSlideIds.has(slide.id) && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#c8a45c]/20 border border-[#c8a45c]/50 text-[#e2c585] shrink-0">
                        En portada
                      </span>
                    )}
                    {slide.activo === 'SI' && !previewImage && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-950/60 border border-amber-500/40 text-amber-200 shrink-0">
                        Sin foto
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#8f8574] truncate mt-0.5">
                    {slide.producto_id ? `Producto: ${slide.producto_id}` : slide.subcategoria_id ? `Subcategoría: ${linkedCat?.nombre || slide.subcategoria_id}` : 'Personalizada'}
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-[#2c271f]/80 sm:pt-0 sm:border-t-0 flex items-center justify-between sm:justify-end gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving || index === 0}
                    onClick={() => persist(moveItem(sorted, index, -1), 'Orden actualizado.')}
                    aria-label="Subir"
                    className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={saving || index === sorted.length - 1}
                    onClick={() => persist(moveItem(sorted, index, 1), 'Orden actualizado.')}
                    aria-label="Bajar"
                    className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                  >
                    ↓
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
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
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      slide.activo === 'SI'
                        ? 'bg-[#10382a] border-[#246b50] text-[#9be7c7]'
                        : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574] hover:text-[#efe7d6]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        slide.activo === 'SI' ? 'bg-[#34d399]' : 'bg-[#6f6657]'
                      }`}
                    />
                    {slide.activo === 'SI' ? 'Activa' : 'Oculta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('')
                      setNotice('')
                      if (isEditingThis) {
                        setEditing(null)
                      } else {
                        setEditing({
                          row: slide,
                          isNew: false,
                          originalId: slide.id,
                          initialSnapshot: JSON.stringify(slide),
                        })
                      }
                    }}
                    className={`min-h-[34px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                      isEditingThis
                        ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6]'
                        : 'border-[#c8a45c]/60 bg-[#16130f] text-[#e2c585] hover:bg-[#1f1911] hover:border-[#e2c585]'
                    }`}
                  >
                    {!isEditingThis && <AdminIcon name="edit" size={13} />}
                    <span>{isEditingThis ? 'Cerrar' : 'Editar'}</span>
                  </button>
                </div>
              </div>
              </div>
              {isEditingThis && renderEditorForm()}
            </div>
          )
        })}
      </div>
    </div>
  )
}
