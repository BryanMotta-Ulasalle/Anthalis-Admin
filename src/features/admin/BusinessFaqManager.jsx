import { useEffect, useState } from 'react'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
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

export default function BusinessFaqManager({ businessRows = [], infoRows = [], faqRows = [] }) {
  const [subTab, setSubTab] = useState('negocio')
  const [businessDraft, setBusinessDraft] = useState(businessRows)
  const [infoDraft, setInfoDraft] = useState(infoRows)
  const [editingFaq, setEditingFaq] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => setBusinessDraft(businessRows), [businessRows])
  useEffect(() => setInfoDraft(infoRows), [infoRows])

  const sortedFaq = [...faqRows].sort((a, b) => Number(a.orden) - Number(b.orden))

  async function persist(section, rows, message) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore(section, rows)
      setNotice(message)
      return true
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los cambios.')
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex bg-[#16130f] border border-[#2c271f] p-1 rounded-xl">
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
            className={`min-h-[38px] px-3.5 rounded-lg text-xs cursor-pointer ${
              subTab === tab.id ? 'bg-[#d8d2c7] text-[#2b241c] font-bold' : 'text-[#b8ad98]'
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
          className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-4 sm:p-5 space-y-4"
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
                      className="w-full rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 text-sm text-[#efe7d6]"
                    />
                  ) : (
                    <input
                      type="text"
                      value={row.valor}
                      onChange={e => setBusinessDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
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
              className="min-h-[48px] px-6 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-sm font-semibold cursor-pointer"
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
          className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-4 sm:p-5 space-y-4"
        >
          {infoDraft.map(row => (
            <label key={row.clave} className="block space-y-1">
              <span className="text-xs font-medium text-[#e2c585]">{row.clave}</span>
              {row.ayuda && <span className="block text-[11px] text-[#8f8574]">{row.ayuda}</span>}
              <textarea
                rows={3}
                value={row.valor}
                onChange={e => setInfoDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                className="w-full rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 text-sm text-[#efe7d6]"
              />
            </label>
          ))}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-6 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-sm font-semibold cursor-pointer"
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
              onClick={() => setEditingFaq({ row: createEmptyFaq(sortedFaq), isNew: true, originalId: '' })}
              className="min-h-[44px] px-4 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-xs font-semibold cursor-pointer"
            >
              + Nueva pregunta
            </button>
          </div>

          {editingFaq && (
            <div className="rounded-2xl border border-[#c8a45c]/50 bg-[#16130f] p-4 space-y-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#b8ad98]">Pregunta * (máx. 140)</span>
                <input
                  type="text"
                  maxLength={140}
                  value={editingFaq.row.pregunta}
                  onChange={e =>
                    setEditingFaq(prev => ({ ...prev, row: { ...prev.row, pregunta: e.target.value } }))
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6]"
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
                  className="w-full rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 text-sm text-[#efe7d6]"
                />
              </label>

              <div className="flex justify-between gap-2 pt-1">
                {!editingFaq.isNew ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const next = deleteOrderedRow('preguntas', sortedFaq, editingFaq.row.id)
                      const ok = await persist('preguntas', next, 'Pregunta eliminada.')
                      if (ok) setEditingFaq(null)
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-red-500/40 text-xs text-red-300 cursor-pointer"
                  >
                    Eliminar
                  </button>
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
                    className="min-h-[40px] px-5 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-xs font-semibold text-[#e2c585] cursor-pointer"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {sortedFaq.map((item, index) => (
              <div key={item.id} className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#efe7d6]">
                    <span className="text-[#c8a45c]">{item.orden}.</span> {item.pregunta}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={saving || index === 0}
                      onClick={() => persist('preguntas', moveItem(sortedFaq, index, -1), 'Orden actualizado.')}
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs disabled:opacity-30 cursor-pointer"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={saving || index === sortedFaq.length - 1}
                      onClick={() => persist('preguntas', moveItem(sortedFaq, index, 1), 'Orden actualizado.')}
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-[#2c271f] bg-[#0c0b0a] text-xs disabled:opacity-30 cursor-pointer"
                    >
                      ↓
                    </button>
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
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] border cursor-pointer ${
                        item.visible === 'SI'
                          ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                          : 'bg-[#0c0b0a] border-[#2c271f] text-[#8f8574]'
                      }`}
                    >
                      {item.visible === 'SI' ? 'Visible' : 'Oculta'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingFaq({ row: item, isNew: false, originalId: item.id })}
                      className="min-h-[34px] px-3 rounded-lg border border-[#c8a45c]/70 text-xs text-[#e2c585] cursor-pointer"
                    >
                      Editar
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#b8ad98]">{item.respuesta}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
