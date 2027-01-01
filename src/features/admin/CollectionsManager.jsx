import { useEffect, useMemo, useState } from 'react'
import { imageFor } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { uploadImageToCloudinary } from '../../lib/cloudinaryUpload.js'
import { generalCatalogUrl } from '../../utils/navigation.js'
import AdminIcon from './AdminIcons.jsx'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import { slugifyId } from './productModel.js'
import {
  countCategoriesByCollection,
  createEmptyMainCategory,
  createEmptySubcategory,
  deleteOrderedRow,
  moveItem,
  reorderItem,
  upsertOrderedRow,
} from './sectionsModel.js'

const COLLECTION_SWATCH = {
  princesa: '#f0ccd5',
  'princesa-premium': '#ebc5d5',
  detalles: '#c7ad87',
  reyna: '#650f1b',
  'reyna-premium': '#420e17',
  'sorpresa-premium': '#1e1718',
  suspiros: '#6e5644',
  'face-to-face': '#26331f',
  'abrazos-de-flor': '#8a1426',
  'todo-de-mi': '#f2c6dc',
  'luna-de-rosa': '#2a1518',
  'orbitas-doradas': '#8fbac9',
}

export default function CollectionsManager({ mainCategories = [], categories = [], user, onNotify, onDirtyChange }) {
  const [subTab, setSubTab] = useState('colecciones')
  const [collectionFilter, setCollectionFilter] = useState('todas')
  const [editing, setEditing] = useState(null) // { section, row, isNew, originalId, initialSnapshot }
  const [unlockId, setUnlockId] = useState(false)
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

  useEffect(() => {
    setUnlockId(false)
  }, [editing?.originalId, editing?.isNew, editing?.section])

  const sortedMain = [...mainCategories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const sortedSubs = [...categories].sort((a, b) => Number(a.orden) - Number(b.orden))
  const activeSection = subTab === 'colecciones' ? 'categorias_principales' : 'categorias'
  const categoryCounts = countCategoriesByCollection(sortedSubs)
  const collectionNameById = new Map(sortedMain.map(col => [col.id, col.nombre]))
  const visibleSubs =
    collectionFilter === 'todas'
      ? sortedSubs
      : sortedSubs.filter(cat => (cat.categoria_padre || 'colecciones') === collectionFilter)
  const activeRows = subTab === 'colecciones' ? sortedMain : sortedSubs
  const displayRows = subTab === 'colecciones' ? sortedMain : visibleSubs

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

  async function handleMoveDisplay(displayIndex, direction) {
    if (activeSection === 'categorias_principales' || collectionFilter === 'todas') {
      const next = moveItem(activeRows, displayIndex, direction)
      await persist(activeSection, next, 'Orden actualizado.')
      return
    }
    const current = displayRows[displayIndex]
    const neighbor = displayRows[displayIndex + direction]
    if (!current || !neighbor) return
    const fromIdx = sortedSubs.findIndex(r => r.id === current.id)
    const toIdx = sortedSubs.findIndex(r => r.id === neighbor.id)
    if (fromIdx < 0 || toIdx < 0) return
    const next = reorderItem(sortedSubs, fromIdx, toIdx)
    await persist('categorias', next, 'Orden actualizado.')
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
      const isCol = editing.section === 'categorias_principales'
      const source = isCol ? sortedMain : sortedSubs
      const next = upsertOrderedRow(editing.section, source, editing.row, editing.isNew ? '' : editing.originalId)
      const label = isCol ? 'Categoría' : 'Subcategoría'
      const ok = await persist(
        editing.section,
        next,
        editing.isNew ? `${label} creada.` : `${label} actualizada.`,
      )
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'Revisa los campos obligatorios.')
    }
  }

  async function handleDelete(row) {
    try {
      const isCol = activeSection === 'categorias_principales'
      const next = deleteOrderedRow(activeSection, activeRows, row.id)
      const ok = await persist(activeSection, next, isCol ? 'Categoría eliminada.' : 'Subcategoría eliminada.')
      if (ok) setEditing(null)
    } catch (err) {
      setError(err.message || 'No se pudo eliminar.')
    }
  }

  function openNewForm(forcedParentId = '') {
    setError('')
    setNotice('')
    const isCol = activeSection === 'categorias_principales'
    const parentId =
      forcedParentId ||
      (collectionFilter !== 'todas' ? collectionFilter : sortedMain[0]?.id || 'colecciones')
    const row = isCol
      ? createEmptyMainCategory(sortedMain)
      : createEmptySubcategory(sortedSubs, parentId)
    setEditing({
      section: activeSection,
      row,
      isNew: true,
      originalId: '',
      initialSnapshot: JSON.stringify(row),
    })
  }

  function renderEditorForm() {
    if (!editing) return null
    return (
      <div className="admin-card rounded-2xl !border-[#c8a45c]/60 p-4 sm:p-5 space-y-4">
        <h3 className="admin-heading text-base text-[#e2c585]">
          {editing.isNew ? 'Crear' : 'Editar'} {editing.section === 'categorias_principales' ? 'categoría' : 'subcategoría'}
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

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`col-id-${editing.originalId || 'new'}`} className="text-xs text-[#b8ad98]">
                Identificador (slug)
              </label>
              {!editing.isNew && (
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
              id={`col-id-${editing.originalId || 'new'}`}
              type="text"
              disabled={!editing.isNew && !unlockId}
              value={editing.row.id}
              onChange={e =>
                setEditing(prev => ({ ...prev, row: { ...prev.row, id: slugifyId(e.target.value) } }))
              }
              className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6] font-mono disabled:opacity-60 disabled:cursor-not-allowed"
            />
            {!editing.isNew && unlockId && (
              <p role="alert" className="text-[11px] text-amber-300 leading-snug pt-0.5">
                {editing.section === 'categorias_principales'
                  ? 'Cambiar este identificador puede desvincular las subcategorías que pertenecen a esta categoría.'
                  : 'Cambiar este identificador puede romper enlaces compartidos o productos vinculados a esta subcategoría.'}
              </p>
            )}
          </div>
        </div>

        {editing.section === 'categorias' && (
          <>
            <label className="block space-y-1">
              <span className="text-xs text-[#b8ad98]">Categoría a la que pertenece *</span>
              <select
                value={editing.row.categoria_padre || sortedMain[0]?.id || 'colecciones'}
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
          {editing.row.imagen && (
            <div className="flex items-center gap-3">
              <img
                src={imageFor(editing.row.imagen)}
                alt="Vista previa de portada"
                className="w-24 h-24 rounded-xl object-cover bg-[#0c0b0a] border border-[#2c271f] shrink-0"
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
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex gap-1 bg-[#16130f] border border-[#2c271f] p-1 rounded-full w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setSubTab('colecciones')
              setEditing(null)
            }}
            className={`min-h-[38px] px-4 rounded-full text-xs font-medium cursor-pointer transition ${
              subTab === 'colecciones'
                ? 'bg-[#efe7d6] text-[#0c0b0a] font-semibold shadow-sm'
                : 'text-[#b8ad98] hover:text-[#efe7d6]'
            }`}
          >
            Categorías ({sortedMain.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('categorias')
              setEditing(null)
            }}
            className={`min-h-[38px] px-4 rounded-full text-xs font-medium cursor-pointer transition ${
              subTab === 'categorias'
                ? 'bg-[#efe7d6] text-[#0c0b0a] font-semibold shadow-sm'
                : 'text-[#b8ad98] hover:text-[#efe7d6]'
            }`}
          >
            Subcategorías ({sortedSubs.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => openNewForm()}
          className="admin-btn-gold min-h-[44px] px-4 sm:px-5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <AdminIcon name="plus" size={16} />
          <span>Nueva {subTab === 'colecciones' ? 'categoría' : 'subcategoría'}</span>
        </button>
      </div>

      {subTab === 'categorias' && sortedMain.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCollectionFilter('todas')}
            className={`min-h-[34px] px-3.5 rounded-full text-xs border cursor-pointer transition ${
              collectionFilter === 'todas'
                ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold'
                : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/50 hover:text-[#efe7d6]'
            }`}
          >
            Todas ({sortedSubs.length})
          </button>
          {sortedMain.map(col => {
            const active = collectionFilter === col.id
            const count = categoryCounts[col.id] || 0
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setCollectionFilter(col.id)}
                className={`min-h-[34px] px-3.5 rounded-full text-xs border cursor-pointer transition ${
                  active
                    ? 'bg-[#efe7d6] text-[#0c0b0a] border-[#efe7d6] font-semibold'
                    : 'bg-[#0c0b0a] text-[#b8ad98] border-[#2c271f] hover:border-[#c8a45c]/50 hover:text-[#efe7d6]'
                }`}
              >
                {col.nombre} ({count})
              </button>
            )
          })}
        </div>
      )}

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
        {displayRows.map((row, index) => {
          const isCollectionRow = activeSection === 'categorias_principales'
          const isVisible = (isCollectionRow ? row.activo : row.visible) === 'SI'
          const countInCollection = isCollectionRow ? categoryCounts[row.id] || 0 : 0
          const parentName = !isCollectionRow
            ? collectionNameById.get(row.categoria_padre || 'colecciones') || row.categoria_padre || 'Colecciones'
            : ''
          const isEditingThis = Boolean(editing && !editing.isNew && editing.originalId === row.id)
          return (
            <div key={row.id} className="space-y-2">
              <div
                draggable={!saving}
                onDragStart={() => setDragIndex(index)}
                onDragOver={e => e.preventDefault()}
                onDrop={async () => {
                  if (dragIndex === null || dragIndex === index) return
                  const fromRow = displayRows[dragIndex]
                  const toRow = displayRows[index]
                  setDragIndex(null)
                  if (!fromRow || !toRow) return
                  const fromIdx = activeRows.findIndex(item => item.id === fromRow.id)
                  const toIdx = activeRows.findIndex(item => item.id === toRow.id)
                  if (fromIdx < 0 || toIdx < 0) return
                  const next = reorderItem(activeRows, fromIdx, toIdx)
                  await persist(activeSection, next, 'Orden actualizado.')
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
                {row.imagen ? (
                  <img
                    src={imageFor(row.imagen)}
                    alt={row.nombre}
                    className="w-12 h-12 rounded-xl object-cover bg-[#0c0b0a] border border-[#2c271f] shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-12 h-12 rounded-xl border border-[#3c3429] shrink-0"
                    style={{ background: COLLECTION_SWATCH[row.id] || '#2c271f' }}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#0c0b0a] border border-[#2c271f] text-[10px] font-semibold text-[#c8a45c] admin-num shrink-0">
                      #{row.orden}
                    </span>
                    <p className="admin-heading text-sm text-[#efe7d6] truncate">
                      {row.nombre}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {isCollectionRow ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectionFilter(row.id)
                          setSubTab('categorias')
                          setEditing(null)
                        }}
                        className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#0c0b0a] border border-[#2c271f] text-[#e2c585] hover:border-[#c8a45c]/60 cursor-pointer transition admin-num"
                      >
                        {countInCollection} {countInCollection === 1 ? 'subcategoría' : 'subcategorías'} →
                      </button>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#0c0b0a] border border-[#2c271f] text-[#b8ad98]">
                        Categoría: <strong className="text-[#e2c585] font-medium">{parentName}</strong>
                      </span>
                    )}
                    <span className="text-[10px] text-[#8f8574] truncate font-mono">{row.id}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#2c271f]/80 sm:pt-0 sm:border-t-0 flex items-center justify-between sm:justify-end gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving || index === 0}
                    onClick={() => handleMoveDisplay(index, -1)}
                    aria-label="Subir"
                    className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={saving || index === displayRows.length - 1}
                    onClick={() => handleMoveDisplay(index, 1)}
                    aria-label="Bajar"
                    className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                  >
                    ↓
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {isVisible && (
                    <a
                      href={
                        isCollectionRow
                          ? generalCatalogUrl({ category: row.id })
                          : generalCatalogUrl({
                              category: row.categoria_padre || 'colecciones',
                              subcategory: row.id,
                            })
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Ver en la tienda"
                      aria-label={`Ver ${row.nombre} en la tienda`}
                      className="w-[34px] h-[34px] rounded-full border border-[#2c271f] bg-[#0c0b0a] text-[#b8ad98] hover:text-[#e2c585] hover:border-[#c8a45c]/50 flex items-center justify-center transition"
                    >
                      <AdminIcon name="external" size={13} />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggle(row)}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      isVisible
                        ? 'bg-[#10382a] border-[#246b50] text-[#9be7c7]'
                        : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574] hover:text-[#efe7d6]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isVisible ? 'bg-[#34d399]' : 'bg-[#6f6657]'
                      }`}
                    />
                    {isVisible ? 'Activa' : 'Oculta'}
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
                          section: activeSection,
                          row,
                          isNew: false,
                          originalId: row.id,
                          initialSnapshot: JSON.stringify(row),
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

        {displayRows.length === 0 && (
          <div className="admin-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-[#b8ad98]">
              {subTab === 'categorias' && collectionFilter !== 'todas'
                ? `Aún no hay subcategorías dentro de «${collectionNameById.get(collectionFilter) || collectionFilter}».`
                : 'No hay elementos registrados todavía.'}
            </p>
            {subTab === 'categorias' && collectionFilter !== 'todas' && (
              <button
                type="button"
                onClick={() => openNewForm(collectionFilter)}
                className="admin-btn-gold min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <AdminIcon name="plus" size={15} />
                <span>Crear subcategoría aquí</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
