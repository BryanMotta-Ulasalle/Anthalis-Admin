import { useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import { slugifyId } from './productModel.js'
import {
  createEmptyMainCategory,
  createEmptySubcategory,
  deleteOrderedRow,
  moveItem,
  reorderItem,
  upsertOrderedRow,
} from './sectionsModel.js'

const COLLECTION_SWATCH = {
  suspiros: '#6e5644',
  'face-to-face': '#26331f',
  'abrazos-de-flor': '#8a1426',
  'todo-de-mi': '#f2c6dc',
  'luna-de-rosa': '#2a1518',
  'orbitas-doradas': '#8fbac9',
  reyna: '#2a1518',
}

export default function CollectionsManager({ mainCategories = [], categories = [], user, onNotify }) {
  const [subTab, setSubTab] = useState('subcategorias')
  const [editing, setEditing] = useState(null) // { section, row, isNew, originalId }
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [squareCrop, setSquareCrop] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const sortedMain = [...mainCategories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const sortedSubs = [...categories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const activeSection = subTab === 'principales' ? 'categorias_principales' : 'categorias'
  const activeRows = subTab === 'principales' ? sortedMain : sortedSubs

  async function persist(section, rows, message) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore(section, rows)
      setNotice(message)
      onNotify?.(message, 'success')
      return true
    } catch (err) {
      const errMsg = err.message || 'No se pudieron guardar los cambios.'
      setError(errMsg)
      onNotify?.(errMsg, 'error')
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleMove(index, direction) {
    const next = moveItem(activeRows, index, direction)
    await persist(activeSection, next, 'Orden actualizado.')
  }

  async function handleToggle(row) {
    const flag = activeSection === 'categorias_principales' ? 'activo' : 'visible'
    const next = activeRows.map(item =>
      item.id === row.id ? { ...item, [flag]: item[flag] === 'SI' ? 'NO' : 'SI' } : item,
    )
    await persist(activeSection, next, 'Visibilidad actualizada.')
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !editing) return
    setUploading(true)
    setError('')
    try {
      const url = await uploadImageToCloudinary(file, {
        folder: 'anthalis/colecciones',
        getIdToken: () => user.getIdToken(),
        squareCrop,
      })
      setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: url } }))
    } catch (err) {
      setError(err.message || 'No se pudo subir la imagen.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSave() {
    if (!editing) return
    try {
      const source = editing.section === 'categorias_principales' ? sortedMain : sortedSubs
      const next = upsertOrderedRow(editing.section, source, editing.row, editing.isNew ? '' : editing.originalId)
      const ok = await persist(
        editing.section,
        next,
        editing.isNew ? 'Colección creada.' : 'Colección actualizada.',
      )
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'Revisa los campos obligatorios.')
    }
  }

  async function handleDelete(row) {
    try {
      const next = deleteOrderedRow(activeSection, activeRows, row.id)
      const ok = await persist(activeSection, next, 'Elemento eliminado.')
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'No se pudo eliminar.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-[#16130f] border border-[#2c271f] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setSubTab('subcategorias')
              setEditing(null)
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs cursor-pointer ${
              subTab === 'subcategorias' ? 'bg-[#d8d2c7] text-[#2b241c] font-bold' : 'text-[#b8ad98]'
            }`}
          >
            Colecciones ({sortedSubs.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('principales')
              setEditing(null)
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs cursor-pointer ${
              subTab === 'principales' ? 'bg-[#d8d2c7] text-[#2b241c] font-bold' : 'text-[#b8ad98]'
            }`}
          >
            Principales ({sortedMain.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('')
            setNotice('')
            setEditing({
              section: activeSection,
              row:
                activeSection === 'categorias_principales'
                  ? createEmptyMainCategory(sortedMain)
                  : createEmptySubcategory(sortedSubs, sortedMain[0]?.id || 'colecciones'),
              isNew: true,
              originalId: '',
            })
          }}
          className="admin-btn-gold min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
        >
          + Nueva {subTab === 'principales' ? 'categoría' : 'colección'}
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
        <div className="admin-card rounded-2xl !border-[#c8a45c]/50 p-4 sm:p-5 space-y-4">
          <h3 className="admin-heading text-base text-[#e2c585]">
            {editing.isNew ? 'Crear' : 'Editar'} {editing.section === 'categorias_principales' ? 'categoría principal' : 'colección'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Nombre *</span>
              <input
                type="text"
                value={editing.row.nombre}
                onChange={e => {
                  const nombre = e.target.value
                  setEditing(prev => ({
                    ...prev,
                    row: {
                      ...prev.row,
                      nombre,
                      id: prev.isNew ? slugifyId(nombre) || prev.row.id : prev.row.id,
                    },
                  }))
                }}
                className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Identificador (slug)</span>
              <input
                type="text"
                value={editing.row.id}
                onChange={e =>
                  setEditing(prev => ({ ...prev, row: { ...prev.row, id: slugifyId(e.target.value) } }))
                }
                className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6] font-mono"
              />
            </label>
          </div>

          {editing.section === 'categorias' && (
            <>
              <label className="block space-y-1">
                <span className="text-xs text-[#b8ad98]">Categoría padre</span>
                <select
                  value={editing.row.categoria_padre || 'colecciones'}
                  onChange={e =>
                    setEditing(prev => ({ ...prev, row: { ...prev.row, categoria_padre: e.target.value } }))
                  }
                  className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                >
                  {sortedMain.map(mc => (
                    <option key={mc.id} value={mc.id}>
                      {mc.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[#b8ad98]">
                  <span>Descripción (opcional)</span>
                  <span className="tabular-nums text-[11px] text-[#8f8574]">
                    {String(editing.row.descripcion || '').length} / 300
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={editing.row.descripcion || ''}
                  onChange={e =>
                    setEditing(prev => ({ ...prev, row: { ...prev.row, descripcion: e.target.value } }))
                  }
                  className="admin-input w-full rounded-xl p-3 text-sm"
                />
              </label>
            </>
          )}

          <div className="rounded-xl border border-[#2c271f] bg-[#0c0b0a] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#e2c585]">Imagen de portada (opcional)</span>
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
            <label className="inline-flex items-center gap-2 text-[11px] text-[#b8ad98] cursor-pointer">
              <input
                type="checkbox"
                checked={squareCrop}
                onChange={e => setSquareCrop(e.target.checked)}
                className="w-4 h-4 accent-[#c8a45c]"
              />
              <span>Recorte cuadrado 1:1</span>
            </label>
            <input
              type="text"
              value={editing.row.imagen || ''}
              onChange={e => setEditing(prev => ({ ...prev, row: { ...prev.row, imagen: e.target.value } }))}
              placeholder="Clave local o URL de Cloudinary"
              className="w-full min-h-[40px] rounded-xl bg-[#16130f] border border-[#2c271f] px-3 text-xs text-[#efe7d6]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {!editing.isNew ? (
              <ConfirmDeleteButton disabled={saving} onConfirm={() => handleDelete(editing.row)} />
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
      )}

      <div className="space-y-2.5">
        {activeRows.map((row, index) => {
          const isVisible = (activeSection === 'categorias_principales' ? row.activo : row.visible) === 'SI'
          return (
            <div
              key={row.id}
              draggable={!saving}
              onDragStart={() => setDragIndex(index)}
              onDragOver={e => e.preventDefault()}
              onDrop={async () => {
                if (dragIndex === null || dragIndex === index) return
                const next = reorderItem(activeRows, dragIndex, index)
                setDragIndex(null)
                await persist(activeSection, next, 'Orden actualizado.')
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`admin-card admin-card-interactive rounded-2xl p-3.5 flex items-center gap-3 ${
                dragIndex === index ? '!border-[#c8a45c] opacity-75' : ''
              }`}
            >
              <span
                aria-hidden="true"
                title="Arrastrar para reordenar"
                className="text-[#8f8574] cursor-grab select-none shrink-0 text-sm leading-none"
              >
                ⋮⋮
              </span>
              {row.imagen ? (
                <img
                  src={imageFor(row.imagen)}
                  alt={row.nombre}
                  className="w-11 h-11 rounded-xl object-cover bg-[#0c0b0a] border border-[#2c271f] shrink-0"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl border border-[#3c3429] shrink-0"
                  style={{ background: COLLECTION_SWATCH[row.id] || '#2c271f' }}
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="admin-heading text-sm text-[#efe7d6] truncate">
                  {row.orden}. {row.nombre}
                </p>
                <p className="text-[11px] text-[#8f8574] truncate font-mono">
                  {row.id}
                  {row.categoria_padre ? ` · padre: ${row.categoria_padre}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={saving || index === 0}
                  onClick={() => handleMove(index, -1)}
                  aria-label="Subir"
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#efe7d6] disabled:opacity-30 cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={saving || index === activeRows.length - 1}
                  onClick={() => handleMove(index, 1)}
                  aria-label="Bajar"
                  className="min-w-[36px] min-h-[36px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs text-[#efe7d6] disabled:opacity-30 cursor-pointer"
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggle(row)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-[11px] border cursor-pointer ${
                    isVisible
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574]'
                  }`}
                >
                  {isVisible ? 'Activa' : 'Oculta'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setNotice('')
                    setEditing({ section: activeSection, row, isNew: false, originalId: row.id })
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
