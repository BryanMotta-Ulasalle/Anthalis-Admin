import { useEffect } from 'react'

export default function AdminToast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onClose, 3800)
    return () => clearTimeout(timer)
  }, [toast, onClose])

  if (!toast?.text) return null

  const isError = toast.type === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`fixed bottom-[76px] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,420px)] rounded-full border px-5 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs backdrop-blur ${
        isError
          ? 'bg-red-950/95 border-red-500/50 text-red-100'
          : 'bg-[#16130f]/95 border-[#c8a45c]/75 text-[#efe7d6]'
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0 leading-snug">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            isError ? 'bg-red-400' : 'bg-[#e2c585]'
          }`}
        />
        <span>{toast.text}</span>
      </span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar aviso"
        className="min-w-[30px] min-h-[30px] rounded-lg text-[#b8ad98] hover:text-[#efe7d6] shrink-0 cursor-pointer"
      >
        ✕
      </button>
    </div>
  )
}
