import { useEffect, useMemo, useState } from 'react'
import { valuesOf } from '../../config/data.js'
import { saveSectionToFirestore } from '../../lib/catalogStore.js'
import { updateKeyValueRows } from './sectionsModel.js'

const FIELD_LABELS = {
  etiqueta: 'Etiqueta superior',
  titulo: 'Título principal',
  acento: 'Palabra de acento (cursiva)',
  descripcion: 'Descripción de portada',
  boton: 'Texto del botón principal',
  nota: 'Nota inferior del catálogo',
  historia_titulo: 'Título de historia',
  historia_texto: 'Texto de historia',
  buscador_titulo: 'Buscador: título',
  buscador_acento: 'Buscador: acento',
  buscador_descripcion: 'Buscador: descripción',
  favoritos_titulo: 'Favoritos: título',
  favoritos_acento: 'Favoritos: acento',
  favoritos_descripcion: 'Favoritos: descripción',
  momentos_titulo: 'Momentos: título',
  momentos_acento: 'Momentos: acento (cursiva)',
  momentos_descripcion: 'Momentos: descripción',
}

const FIELD_MAX = {
  etiqueta: 50,
  titulo: 55,
  acento: 35,
  boton: 35,
  descripcion: 220,
  historia_titulo: 90,
  historia_texto: 500,
}

export default function HomeEditor({ rows = [], onNotify, onDirtyChange }) {
  const [draft, setDraft] = useState(rows)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(rows)
  }, [rows])

  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(rows), [draft, rows])

  useEffect(() => {
    onDirtyChange?.(isDirty)
    return () => onDirtyChange?.(false)
  }, [isDirty, onDirtyChange])

  const map = valuesOf(draft)

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await saveSectionToFirestore('portada', draft)
      const message = 'Textos de portada actualizados en la tienda.'
      setNotice(message)
      onNotify?.(message, 'success')
      onDirtyChange?.(false)
    } catch (err) {
      const message = err.message || 'Revisa los límites de texto.'
      setError(message)
      onNotify?.(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Vista previa del Hero */}
      <div className="rounded-2xl border border-[#2c271f] bg-gradient-to-b from-[#1a1510] to-[#0c0b0a] p-5 text-center space-y-2.5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#c8a45c]">
          {map.etiqueta || 'ANTHALIS · FLORERÍA EN AREQUIPA'}
        </p>
        <h2 className="text-2xl sm:text-3xl font-serif text-[#efe7d6]">
          {map.titulo || 'Nuestros'}{' '}
          <span className="italic text-[#e2c585] font-normal">{map.acento || 'trabajos'}</span>
        </h2>
        <p className="text-xs text-[#b8ad98] max-w-md mx-auto leading-relaxed">
          {map.descripcion}
        </p>
        <div className="pt-1">
          <span className="inline-flex items-center px-4 py-2 rounded-full bg-[#c8a45c] text-[#0c0b0a] text-xs font-semibold">
            {map.boton || 'Explorar catálogo'}
          </span>
        </div>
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

      <form onSubmit={handleSave} className="rounded-2xl border border-[#2c271f] bg-[#16130f] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {draft.map(row => {
            const isLong = ['descripcion', 'historia_texto', 'buscador_descripcion', 'favoritos_descripcion', 'momentos_descripcion'].includes(row.clave)
            const max = FIELD_MAX[row.clave]
            return (
              <label key={row.clave} className={`block space-y-1 ${isLong ? 'sm:col-span-2' : ''}`}>
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#b8ad98]">
                  <span>{FIELD_LABELS[row.clave] || row.clave}</span>
                  {max && (
                    <span className="tabular-nums text-[11px] text-[#8f8574]">
                      {String(row.valor || '').length} / {max}
                    </span>
                  )}
                </div>
                {isLong ? (
                  <textarea
                    rows={3}
                    maxLength={max}
                    value={row.valor}
                    onChange={e => setDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                    className="w-full rounded-xl bg-[#0c0b0a] border border-[#2c271f] p-3 text-sm text-[#efe7d6] focus:outline-none focus:border-[#c8a45c]"
                  />
                ) : (
                  <input
                    type="text"
                    maxLength={max}
                    value={row.valor}
                    onChange={e => setDraft(prev => updateKeyValueRows(prev, row.clave, e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3 text-sm text-[#efe7d6] focus:outline-none focus:border-[#c8a45c]"
                  />
                )}
              </label>
            )
          })}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] px-6 rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-sm font-semibold hover:bg-[#1d1810] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Guardando…' : 'Guardar portada'}
          </button>
        </div>
      </form>
    </div>
  )
}
