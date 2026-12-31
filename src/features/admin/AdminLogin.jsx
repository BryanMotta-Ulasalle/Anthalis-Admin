import { useState } from 'react'
import { navigate } from '../../utils/navigation.js'
import AdminIcon from './AdminIcons.jsx'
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
    <main className="admin-login-bg min-h-[100dvh] flex flex-col justify-center px-4 py-4">
      <div className="admin-card w-full max-w-md mx-auto rounded-3xl p-5 sm:p-8 space-y-4 sm:space-y-5">
        <div className="text-center space-y-2">
          <div className="admin-logo-halo inline-flex mx-auto">
            <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full border border-[#c8a45c]/55 bg-[#18140f] p-2.5 flex items-center justify-center">
              <img
                src="/media/logo.webp"
                alt="Anthalis"
                className="w-full h-full object-contain mix-blend-lighten"
              />
            </div>
          </div>
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#c8a45c]">
            Panel Administrativo
          </p>
          <h1 className="admin-heading text-xl sm:text-3xl text-[#efe7d6]">
            Bienvenido a Anthalis
          </h1>
          <p className="text-xs text-[#b8ad98] max-w-xs mx-auto leading-relaxed">
            Gestiona arreglos, precios, colecciones, portada y entregas en tiempo real.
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#b8ad98]">Correo electrónico</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="admin@anthalis.pe"
              disabled={busy || !configured}
              className="admin-input w-full min-h-[46px] rounded-xl px-3.5 text-sm"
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
              className="admin-input w-full min-h-[46px] rounded-xl px-3.5 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !configured}
            className="admin-btn-gold w-full min-h-[48px] rounded-xl text-sm font-semibold tracking-wide cursor-pointer"
          >
            {busy ? 'Ingresando…' : 'Entrar al panel'}
          </button>
        </form>

        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-[#2c271f]" />
          <span className="shrink-0 whitespace-nowrap text-[10px] uppercase tracking-[0.18em] text-[#8f8574]">
            o continúa con
          </span>
          <div className="flex-1 border-t border-[#2c271f]" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy || !configured}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[#efe7d6] text-[#2b241c] text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-[#e5dcc9] transition disabled:opacity-50 cursor-pointer shadow-sm"
        >
          <AdminIcon name="google" size={18} />
          <span>Continuar con Google</span>
        </button>

        <div className="flex items-center justify-between pt-1 text-xs border-t border-[#2c271f]/70">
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
            className="text-[#b8ad98] hover:text-[#efe7d6] py-2 inline-flex items-center gap-1.5"
          >
            <span>Volver a la tienda</span>
            <AdminIcon name="external" size={13} />
          </a>
        </div>
      </div>
    </main>
  )
}
