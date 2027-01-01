import test from 'node:test'
import assert from 'node:assert/strict'
import { readRoute } from '../src/utils/navigation.js'
import { friendlyAuthError, isAuthorizedAdminEmail } from '../src/features/admin/auth.js'

test('readRoute reconoce /admin sin romper rutas de catálogo', () => {
  const adminRoute = readRoute(new URL('https://anthalis.pe/admin'))
  assert.equal(adminRoute.admin, true)
  assert.equal(adminRoute.catalog, false)

  const homeRoute = readRoute(new URL('https://anthalis.pe/'))
  assert.equal(homeRoute.admin, false)
})

test('isAuthorizedAdminEmail valida correo administrador sin distinguir mayúsculas', () => {
  assert.equal(isAuthorizedAdminEmail('Admin@Anthalis.pe', 'admin@anthalis.pe'), true)
  assert.equal(isAuthorizedAdminEmail('intruso@gmail.com', 'admin@anthalis.pe'), false)
  assert.equal(isAuthorizedAdminEmail('', 'admin@anthalis.pe'), false)
  assert.equal(isAuthorizedAdminEmail('admin@anthalis.pe', ''), false)
})

test('friendlyAuthError traduce códigos comunes de Firebase Auth', () => {
  assert.match(friendlyAuthError({ code: 'auth/invalid-credential' }), /incorrectos/i)
  assert.match(friendlyAuthError({ code: 'auth/too-many-requests' }), /Demasiados intentos/i)
})
