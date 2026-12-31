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
      className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,420px)] rounded-2xl border px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs backdrop-blur ${
        isError
          ? 'bg-red-950/95 border-red-500/50 text-red-100'
          : 'bg-[#16130f]/95 border-[#c8a45c]/70 text-[#efe7d6]'
      }`}
    >
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar aviso"
        className="min-w-[32px] min-h-[32px] rounded-lg text-[#b8ad98] hover:text-[#efe7d6] shrink-0 cursor-pointer"
      >
        ✕
      </button>
    </div>
  )
}
