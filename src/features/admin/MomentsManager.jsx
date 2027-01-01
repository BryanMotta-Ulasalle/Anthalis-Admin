import { useEffect, useMemo, useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import AdminIcon from './AdminIcons.jsx'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import {
  createEmptyMoment,
  deleteOrderedRow,
  moveItem,
  reorderItem,
  upsertOrderedRow,
} from './sectionsModel.js'

export default function MomentsManager({ moments = [], user, onNotify, onDirtyChange }) {
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [squareCrop, setSquareCrop] = useState(false)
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

  const sorted = [...moments].sort((a, b) => Number(a.orden) - Number(b.orden))

  async function persist(nextRows, message) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore('momentos', nextRows)
      setNotice(message)
      onNotify?.(message, 'success')
      return true
    } catch (err) {
      const errMsg = err.message || 'No se pudo guardar Momentos.'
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
        folder: 'anthalis/momentos',
        getIdToken: () => user.getIdToken(),
        squareCrop,
      })
      setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: url } }))
    } catch (err) {
      setError(err.message || 'No se pudo subir la foto.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSave() {
    if (!editing) return
    try {
      const next = upsertOrderedRow('momentos', sorted, editing.row, editing.isNew ? '' : editing.originalId)
      const ok = await persist(next, editing.isNew ? 'Momento publicado.' : 'Momento actualizado.')
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'Completa la fotografía y descripción.')
    }
  }

  function renderEditorForm() {
    if (!editing) return null
    return (
      <div className="admin-card rounded-2xl !border-[#c8a45c]/60 p-4 sm:p-5 space-y-4">
        <h3 className="admin-heading text-base text-[#e2c585]">
          {editing.isNew ? 'Nuevo momento de entrega' : 'Editar momento'}
        </h3>

        <div className="rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-xs text-[#e2c585]">Fotografía *</span>
              <span className="block text-[10px] text-[#8f8574]">WebP automático · Recorte 1:1</span>
            </div>
            <label className="min-h-[40px] px-4 rounded-xl border border-[#c8a45c] bg-[#16130f] text-xs font-semibold text-[#e2c585] inline-flex items-center cursor-pointer hover:bg-[#1f1911]">
              {uploading ? 'Subiendo foto…' : 'Elegir o tomar foto'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleUpload}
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
            <span>Recorte cuadrado 1:1</span>
          </label>
          {editing.row.imagen && (
            <div className="flex items-center gap-3">
              <img
                src={imageFor(editing.row.imagen)}
                alt="Vista previa"
                className="w-36 h-36 rounded-xl object-cover border border-[#2c271f] shrink-0"
              />
              <button
                type="button"
                onClick={() => setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: '' } }))}
                className="min-h-[34px] px-3 rounded-full border border-[#2c271f] text-xs text-[#b8ad98] hover:text-red-300 hover:border-red-500/40 cursor-pointer transition"
              >
                Quitar foto
              </button>
            </div>
          )}
          <input
            type="text"
            value={editing.row.imagen}
            onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: e.target.value } }))}
            placeholder="Clave local (ej. momento-01) o URL de Cloudinary"
            className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
          />
        </div>

        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#b8ad98]">
            <span>Descripción de la entrega *</span>
            <span className="tabular-nums text-[11px] text-[#8f8574]">
              {String(editing.row.descripcion || '').length} / 300
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={300}
            value={editing.row.descripcion}
            onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, descripcion: e.target.value } }))}
            placeholder="Ej. Ramo de rosas rojas entregado por aniversario."
            className="admin-input w-full rounded-xl p-3 text-sm"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {!editing.isNew ? (
            <ConfirmDeleteButton
              disabled={saving}
              onConfirm={async () => {
                const next = deleteOrderedRow('momentos', sorted, editing.row.id)
                const ok = await persist(next, 'Momento eliminado.')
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
          <h2 className="admin-heading text-lg text-[#e2c585]">Galería de Momentos</h2>
          <p className="text-xs text-[#b8ad98]">Sube fotos reales de entregas y elige el orden en que aparecen en la web.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setNotice('')
            const row = createEmptyMoment(sorted)
            setEditing({ row, isNew: true, originalId: '', initialSnapshot: JSON.stringify(row) })
          }}
          className="admin-btn-gold min-h-[44px] px-4 sm:px-5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <AdminIcon name="plus" size={16} />
          <span>Subir foto</span>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sorted.map((item, index) => {
          const isEditingThis = Boolean(editing && !editing.isNew && editing.originalId === item.id)
          return (
            <div
              key={item.id}
              className={isEditingThis ? 'space-y-2 sm:col-span-2' : 'space-y-2'}
            >
              <article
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
                className={`admin-card admin-card-interactive rounded-2xl p-4 space-y-3 ${
                  dragIndex === index
                    ? '!border-[#c8a45c] opacity-75'
                    : isEditingThis
                      ? '!border-[#c8a45c]'
                      : ''
                }`}
              >
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                title="Arrastrar para reordenar"
                className="hidden sm:inline text-[#8f8574] cursor-grab select-none shrink-0 text-sm leading-none pt-1"
              >
                ⋮⋮
              </span>
              <img
                src={imageFor(item.imagen)}
                alt={item.descripcion}
                className="w-20 h-20 rounded-xl object-cover bg-[#0c0b0a] border border-[#2c271f] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <span className="inline-flex px-2 py-0.5 rounded-md bg-[#0c0b0a] border border-[#2c271f] text-[10px] font-semibold text-[#c8a45c] admin-num">
                  #{item.orden}
                </span>
                <p className="text-xs text-[#efe7d6] line-clamp-3 leading-relaxed">
                  {item.descripcion}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#2c271f]/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label={`Posición de momento ${index + 1}`}
                  disabled={saving}
                  value={index}
                  onChange={e => persist(reorderItem(sorted, index, Number(e.target.value)), 'Orden actualizado.')}
                  className="admin-input min-h-[34px] rounded-full px-3 text-xs font-medium text-[#efe7d6] admin-num cursor-pointer disabled:opacity-40"
                >
                  {sorted.map((opt, pos) => (
                    <option key={opt.id} value={pos}>
                      Pos. {pos + 1}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={saving || index === 0}
                  onClick={() => persist(moveItem(sorted, index, -1), 'Orden actualizado.')}
                  aria-label="Subir momento"
                  className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={saving || index === sorted.length - 1}
                  onClick={() => persist(moveItem(sorted, index, 1), 'Orden actualizado.')}
                  aria-label="Bajar momento"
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
                      sorted.map(m => (m.id === item.id ? { ...m, visible: m.visible === 'SI' ? 'NO' : 'SI' } : m)),
                      'Visibilidad actualizada.',
                    )
                  }
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                    item.visible === 'SI'
                      ? 'bg-[#10382a] border-[#246b50] text-[#9be7c7]'
                      : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574] hover:text-[#efe7d6]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      item.visible === 'SI' ? 'bg-[#34d399]' : 'bg-[#6f6657]'
                    }`}
                  />
                  {item.visible === 'SI' ? 'Visible' : 'Oculto'}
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
                        row: item,
                        isNew: false,
                        originalId: item.id,
                        initialSnapshot: JSON.stringify(item),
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
              </article>
              {isEditingThis && renderEditorForm()}
            </div>
          )
        })}
      </div>
    </div>
  )
}
