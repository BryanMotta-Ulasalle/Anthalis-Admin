import { useEffect, useMemo, useState } from 'react'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import AdminIcon from './AdminIcons.jsx'
import ConfirmDeleteButton from './ConfirmDeleteButton.jsx'
import {
  createEmptyFaq,
  deleteOrderedRow,
  moveItem,
  updateKeyValueRows,
  upsertOrderedRow,
} from './sectionsModel.js'

const BUSINESS_LABELS = {
  nombre: 'Nombre de la florería',
  descriptor: 'Subtítulo / descriptor',
  presentacion: 'Presentación breve',
  whatsapp: 'WhatsApp (formato 519XXXXXXXX)',
  mensaje_inicial: 'Mensaje inicial de WhatsApp',
  instagram: 'Enlace de Instagram (https://instagram.com/...)',
  direccion: 'Dirección del local',
  ciudad: 'Ciudad',
}

const INFO_LABELS = {
  horario: 'Horario de atención',
  reparto: 'Reparto y entregas',
  anticipacion: 'Anticipación de pedidos',
  personalizacion: 'Personalización de arreglos',
  pagos: 'Medios de pago',
}

export default function BusinessFaqManager({ businessRows = [], infoRows = [], faqRows = [], onNotify, onDirtyChange }) {
  const [subTab, setSubTab] = useState('negocio')
  const [businessDraft, setBusinessDraft] = useState(businessRows)
  const [infoDraft, setInfoDraft] = useState(infoRows)
  const [editingFaq, setEditingFaq] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => setBusinessDraft(businessRows), [businessRows])
  useEffect(() => setInfoDraft(infoRows), [infoRows])

  const isDirty = useMemo(
    () =>
      JSON.stringify(businessDraft) !== JSON.stringify(businessRows) ||
      JSON.stringify(infoDraft) !== JSON.stringify(infoRows) ||
      Boolean(editingFaq && JSON.stringify(editingFaq.row) !== editingFaq.initialSnapshot),
    [businessDraft, businessRows, infoDraft, infoRows, editingFaq],
  )

  useEffect(() => {
    onDirtyChange?.(isDirty)
    return () => onDirtyChange?.(false)
  }, [isDirty, onDirtyChange])

  const sortedFaq = [...faqRows].sort((a, b) => Number(a.orden) - Number(b.orden))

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

  function renderFaqEditor() {
    if (!editingFaq) return null
    return (
      <div className="admin-card rounded-2xl !border-[#c8a45c]/60 p-4 space-y-3">
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs text-[#b8ad98]">
            <span>Pregunta *</span>
            <span className="tabular-nums text-[11px] text-[#8f8574]">
              {String(editingFaq.row.pregunta || '').length} / 140
            </span>
          </div>
          <input
            type="text"
            maxLength={140}
            value={editingFaq.row.pregunta}
            onChange={e =>
              setEditingFaq(prev => ({ ...prev, row: { ...prev.row, pregunta: e.target.value } }))
            }
            className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-[#b8ad98]">Respuesta *</span>
          <textarea
            rows={3}
            value={editingFaq.row.respuesta}
            onChange={e =>
              setEditingFaq(prev => ({ ...prev, row: { ...prev.row, respuesta: e.target.value } }))
            }
            className="admin-input w-full rounded-xl p-3 text-sm"
          />
        </label>

        <div className="flex justify-between gap-2 pt-1">
          {!editingFaq.isNew ? (
            <ConfirmDeleteButton
              disabled={saving}
              onConfirm={async () => {
                const next = deleteOrderedRow('preguntas', sortedFaq, editingFaq.row.id)
                const ok = await persist('preguntas', next, 'Pregunta eliminada.')
                if (ok) setEditingFaq(null)
              }}
            />
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingFaq(null)}
              className="min-h-[40px] px-4 rounded-xl border border-[#2c271f] text-xs text-[#b8ad98] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                try {
                  const next = upsertOrderedRow(
                    'preguntas',
                    sortedFaq,
                    editingFaq.row,
                    editingFaq.isNew ? '' : editingFaq.originalId,
                  )
                  const ok = await persist('preguntas', next, 'Pregunta guardada.')
                  if (ok) setEditingFaq(null)
                } catch (err) {
                  setError(err.message || 'Completa pregunta y respuesta.')
                }
              }}
              className="admin-btn-gold min-h-[40px] px-5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 sm:inline-flex gap-1 bg-[#16130f] border border-[#2c271f] p-1 rounded-full w-full sm:w-auto">
        {[
          { id: 'negocio', label: 'Negocio' },
          { id: 'informacion', label: 'Información' },
          { id: 'preguntas', label: `FAQ (${sortedFaq.length})` },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSubTab(tab.id)
              setError('')
              setNotice('')
            }}
            className={`min-h-[38px] px-3 sm:px-4 rounded-full text-xs font-medium cursor-pointer transition ${
              subTab === tab.id
                ? 'bg-[#efe7d6] text-[#0c0b0a] font-semibold shadow-sm'
                : 'text-[#b8ad98] hover:text-[#efe7d6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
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

      {subTab === 'negocio' && (
        <form
          onSubmit={e => {
            e.preventDefault()
            void persist('negocio', businessDraft, 'Datos del negocio guardados.')
          }}
          className="admin-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {businessDraft.map(row => {
              const isLong = ['presentacion', 'mensaje_inicial', 'direccion'].includes(row.clave)
              return (
                <label key={row.clave} className={`block space-y-1 ${isLong ? 'sm:col-span-2' : ''}`}>
                  <span className="text-xs font-medium text-[#b8ad98]">
                    {BUSINESS_LABELS[row.clave] || row.clave}
                  </span>
                  {isLong ? (
                    <textarea
                      rows={2}
                      value={row.valor}
                      onChange={e => setBusinessDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                      className="admin-input w-full rounded-xl p-3 text-sm"
                    />
                  ) : (
                    <input
                      type="text"
                      value={row.valor}
                      onChange={e => setBusinessDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                      className="admin-input w-full min-h-[44px] rounded-xl px-3 text-sm"
                    />
                  )}
                </label>
              )
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="admin-btn-gold min-h-[48px] px-6 rounded-xl text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Guardando…' : 'Guardar negocio'}
            </button>
          </div>
        </form>
      )}

      {subTab === 'informacion' && (
        <form
          onSubmit={e => {
            e.preventDefault()
            void persist('informacion', infoDraft, 'Bloques informativos guardados.')
          }}
          className="admin-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          {infoDraft.map(row => (
            <label key={row.clave} className="block space-y-1">
              <span className="text-xs font-medium text-[#e2c585]">{INFO_LABELS[row.clave] || row.clave}</span>
              {row.ayuda && <span className="block text-[11px] text-[#8f8574]">{row.ayuda}</span>}
              <textarea
                rows={3}
                value={row.valor}
                onChange={e => setInfoDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                className="admin-input w-full rounded-xl p-3 text-sm"
              />
            </label>
          ))}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="admin-btn-gold min-h-[48px] px-6 rounded-xl text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Guardando…' : 'Guardar información'}
            </button>
          </div>
        </form>
      )}

      {subTab === 'preguntas' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const row = createEmptyFaq(sortedFaq)
                setEditingFaq({ row, isNew: true, originalId: '', initialSnapshot: JSON.stringify(row) })
              }}
              className="admin-btn-gold min-h-[44px] px-4 sm:px-5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <AdminIcon name="plus" size={16} />
              <span>Nueva pregunta</span>
            </button>
          </div>

          {editingFaq?.isNew && renderFaqEditor()}

          <div className="space-y-2.5">
            {sortedFaq.map((item, index) => {
              const isEditingThis = Boolean(editingFaq && !editingFaq.isNew && editingFaq.originalId === item.id)
              return (
                <div key={item.id} className="space-y-2">
                  <div className={`admin-card admin-card-interactive rounded-2xl p-4 space-y-3 ${isEditingThis ? '!border-[#c8a45c]' : ''}`}>
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#0c0b0a] border border-[#2c271f] text-[10px] font-semibold text-[#c8a45c] admin-num shrink-0 mt-0.5">
                      #{item.orden}
                    </span>
                    <p className="text-sm font-medium text-[#efe7d6] leading-snug">{item.pregunta}</p>
                  </div>
                  <p className="text-xs text-[#b8ad98] leading-relaxed">{item.respuesta}</p>
                </div>

                <div className="pt-3 border-t border-[#2c271f]/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving || index === 0}
                      onClick={() => persist('preguntas', moveItem(sortedFaq, index, -1), 'Orden actualizado.')}
                      aria-label="Subir"
                      className="w-9 h-9 rounded-full border border-[#2c271f] bg-[#0c0b0a] text-sm font-semibold text-[#efe7d6] hover:border-[#c8a45c]/50 disabled:opacity-30 cursor-pointer transition flex items-center justify-center"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={saving || index === sortedFaq.length - 1}
                      onClick={() => persist('preguntas', moveItem(sortedFaq, index, 1), 'Orden actualizado.')}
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
                          'preguntas',
                          sortedFaq.map(q =>
                            q.id === item.id ? { ...q, visible: q.visible === 'SI' ? 'NO' : 'SI' } : q,
                          ),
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
                      {item.visible === 'SI' ? 'Visible' : 'Oculta'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingFaq(
                          isEditingThis
                            ? null
                            : {
                                row: item,
                                isNew: false,
                                originalId: item.id,
                                initialSnapshot: JSON.stringify(item),
                              },
                        )
                      }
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
                  {isEditingThis && renderFaqEditor()}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
