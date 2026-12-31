import { useEffect, useState } from 'react'
import '../features/admin/admin.css'
import AdminLogin from '../features/admin/AdminLogin.jsx'
import AdminShell from '../features/admin/AdminShell.jsx'
import { subscribeToAdminAuth } from '../features/admin/auth.js'

export default function Admin({ content }) {
  const [authState, setAuthState] = useState({ loading: true, user: null, error: '' })

  useEffect(() => subscribeToAdminAuth(setAuthState), [])

  if (authState.loading) {
    return (
      <main className="min-h-screen bg-[#0c0b0a] text-[#efe7d6] flex items-center justify-center p-6">
        <p className="text-sm text-[#b8ad98]">Verificando sesión…</p>
      </main>
    )
  }

  if (!authState.user) {
    return <AdminLogin externalError={authState.error} />
  }

  return <AdminShell user={authState.user} content={content} />
}
