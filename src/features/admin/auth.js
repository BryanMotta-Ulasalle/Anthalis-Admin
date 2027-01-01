import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { getFirebaseAuth, isFirebaseConfigured } from '../../lib/firebase.js'

const env = import.meta.env ?? {}

export function configuredAdminEmail() {
  return String(env.VITE_ADMIN_EMAIL || '').trim().toLowerCase()
}

export function isAuthorizedAdminEmail(email, expected = configuredAdminEmail()) {
  if (!email) return false
  if (!String(expected || '').trim()) return false
  return String(email).trim().toLowerCase() === expected.trim().toLowerCase()
}

export function friendlyAuthError(error) {
  const code = error?.code || ''
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Correo o contraseña incorrectos.'
  }
  if (code === 'auth/invalid-email') return 'Ingresa un correo electrónico válido.'
  if (code === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos minutos e inténtalo otra vez.'
  if (code === 'auth/popup-closed-by-user') return 'Se cerró la ventana de Google antes de completar el acceso.'
  if (code === 'auth/unauthorized-domain') return 'Este dominio aún no está autorizado en Firebase Authentication.'
  return error?.message || 'No se pudo iniciar sesión.'
}

export function subscribeToAdminAuth(callback) {
  const auth = getFirebaseAuth()
  if (!auth) {
    callback({ loading: false, user: null, error: 'Firebase no está configurado en .env.local.' })
    return () => {}
  }

  return onAuthStateChanged(auth, async user => {
    if (!user) {
      callback({ loading: false, user: null, error: '' })
      return
    }
    if (!isAuthorizedAdminEmail(user.email)) {
      await signOut(auth)
      callback({
        loading: false,
        user: null,
        error: `La cuenta ${user.email} no está autorizada para administrar Anthalis.`,
      })
      return
    }
    callback({ loading: false, user, error: '' })
  })
}

export async function loginWithEmail(email, password) {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase no está configurado.')
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password)
  if (!isAuthorizedAdminEmail(credential.user.email)) {
    await signOut(auth)
    throw new Error(`La cuenta ${credential.user.email} no está autorizada.`)
  }
  return credential.user
}

export async function loginWithGoogle() {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase no está configurado.')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const credential = await signInWithPopup(auth, provider)
  if (!isAuthorizedAdminEmail(credential.user.email)) {
    await signOut(auth)
    throw new Error(`La cuenta ${credential.user.email} no está autorizada.`)
  }
  return credential.user
}

export async function sendAdminPasswordReset(email) {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase no está configurado.')
  await sendPasswordResetEmail(auth, email.trim())
}

export async function logoutAdmin() {
  const auth = getFirebaseAuth()
  if (auth) await signOut(auth)
}

export { isFirebaseConfigured }
