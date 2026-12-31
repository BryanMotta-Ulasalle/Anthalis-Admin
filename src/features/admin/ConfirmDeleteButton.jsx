import { useState } from 'react'

export default function ConfirmDeleteButton({ disabled = false, onConfirm, label = 'Eliminar' }) {
  const [confirming, setConfirming] = useState(false)

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setConfirming(false)
            onConfirm()
          }}
          className="min-h-[42px] px-3.5 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          Confirmar
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setConfirming(false)}
          className="min-h-[42px] px-3 rounded-xl border border-[#2c271f] text-xs text-[#b8ad98] cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setConfirming(true)}
      className="min-h-[42px] px-3.5 rounded-xl border border-red-500/40 text-xs text-red-300 hover:bg-red-950/30 cursor-pointer disabled:opacity-50"
    >
      {label}
    </button>
  )
}
