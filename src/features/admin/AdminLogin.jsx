import { useState } from 'react'
import { navigate } from '../../utils/navigation.js'
import {
  friendlyAuthError,
  isFirebaseConfigured,
  loginWithEmail,
  loginWithGoogle,
  sendAdminPasswordReset,
} from './auth.js'

export default function AdminLogin({ externalError = '' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const configured = isFirebaseConfigured()
  const activeError = error || externalError

  async function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await loginWithEmail(email, password)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await loginWithGoogle()
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setError('Escribe tu correo arriba para enviarte el enlace de recuperación.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await sendAdminPasswordReset(email)
      setNotice('Si el correo está registrado, recibirás un enlace para restablecer tu clave.')
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#0c0b0a] text-[#efe7d6] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-md mx-auto bg-[#16130f] border border-[#2c271f] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/media/logo.webp"
            alt="Anthalis"
            className="w-20 h-20 object-contain mx-auto mix-blend-lighten"
          />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#c8a45c]">Panel Administrativo</p>
          <h1 className="text-2xl font-serif text-[#efe7d6] tracking-wide">Iniciar sesión</h1>
          <p className="text-xs text-[#b8ad98]">
            Administra productos, colecciones, portada y momentos en tiempo real.
          </p>
        </div>

        {!configured && (
          <div className="rounded-xl border border-[#7a5f2c] bg-[#1e170d] p-3 text-xs text-[#e2c585]">
            Falta configurar las variables <code>VITE_FIREBASE_*</code> en <code>.env.local</code>.
          </div>
        )}

        {activeError && (
          <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {activeError}
          </div>
        )}

        {notice && (
          <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#b8ad98]">Correo electrónico</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="admin@anthalis.pe"
              disabled={busy || !configured}
              className="w-full min-h-[46px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3.5 text-sm text-[#efe7d6] placeholder:text-[#6f6657] focus:outline-none focus:border-[#c8a45c]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#b8ad98]">Contraseña</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={busy || !configured}
              className="w-full min-h-[46px] rounded-xl bg-[#0c0b0a] border border-[#2c271f] px-3.5 text-sm text-[#efe7d6] placeholder:text-[#6f6657] focus:outline-none focus:border-[#c8a45c]"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !configured}
            className="w-full min-h-[48px] rounded-xl bg-[#0c0b0a] border border-[#c8a45c] text-[#e2c585] text-sm font-semibold tracking-wide hover:bg-[#1d1810] transition disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Ingresando…' : 'Entrar al panel'}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-[#2c271f] w-full" />
          <span className="px-3 text-[11px] uppercase tracking-widest text-[#b8ad98] bg-[#16130f]">o</span>
          <div className="border-t border-[#2c271f] w-full" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy || !configured}
          className="w-full min-h-[46px] rounded-xl bg-[#efe7d6] text-[#2b241c] text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-[#e5dcc9] transition disabled:opacity-50 cursor-pointer"
        >
          <span>Continuar con Google</span>
        </button>

        <div className="flex items-center justify-between pt-1 text-xs">
          <button
            type="button"
            onClick={handleReset}
            disabled={busy || !configured}
            className="text-[#c8a45c] hover:text-[#e2c585] py-2 cursor-pointer"
          >
            Olvidé mi contraseña
          </button>
          <a
            href="/"
            onClick={e => {
              e.preventDefault()
              navigate('/')
            }}
            className="text-[#b8ad98] hover:text-[#efe7d6] py-2"
          >
            ← Volver a la tienda
          </a>
        </div>
      </div>
    </main>
  )
}
