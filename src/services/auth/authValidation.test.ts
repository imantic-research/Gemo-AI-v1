import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyDeviceWidth,
  formatUnauthorizedDomainHint,
  shouldSkipOnboardingFromSearch,
  validateAuthForm,
} from './authValidation'

test('validateAuthForm rejects empty or malformed emails', () => {
  assert.equal(validateAuthForm('signin', '', '123456').ok, false)
  assert.equal(validateAuthForm('signin', 'not-an-email', '123456').emailError, 'authErrInvalidEmail')
  assert.equal(validateAuthForm('signup', 'a@b', '123456').emailError, 'authErrInvalidEmail')
  assert.equal(validateAuthForm('reset', 'bad', '').emailError, 'authErrInvalidEmail')
})

test('validateAuthForm allows passwordless reset for valid email', () => {
  const res = validateAuthForm('reset', 'user@example.com', '')
  assert.equal(res.ok, true)
  assert.equal(res.formError, null)
})

test('validateAuthForm enforces minimum 6-char password for signin and signup', () => {
  const shortSignup = validateAuthForm('signup', 'user@example.com', '12345')
  assert.equal(shortSignup.ok, false)
  assert.equal(shortSignup.passwordError, 'authErrWeakPassword')

  const validSignup = validateAuthForm('signup', 'user@example.com', 'secret12')
  assert.equal(validSignup.ok, true)
  assert.equal(validSignup.passwordError, null)
})

test('shouldSkipOnboardingFromSearch respects ?autostart=1', () => {
  assert.equal(shouldSkipOnboardingFromSearch('?autostart=1'), true)
  assert.equal(shouldSkipOnboardingFromSearch('?foo=bar&autostart=1'), true)
  assert.equal(shouldSkipOnboardingFromSearch('?autostart=0'), false)
  assert.equal(shouldSkipOnboardingFromSearch(''), false)
})

test('formatUnauthorizedDomainHint falls back cleanly', () => {
  assert.equal(formatUnauthorizedDomainHint('app.example.com'), 'app.example.com')
  assert.equal(formatUnauthorizedDomainHint('   '), 'this domain')
})

test('classifyDeviceWidth matches 2026 responsive breakpoints', () => {
  assert.equal(classifyDeviceWidth(320), 'compact')
  assert.equal(classifyDeviceWidth(390), 'phone')
  assert.equal(classifyDeviceWidth(768), 'foldable')
  assert.equal(classifyDeviceWidth(1024), 'tablet')
  assert.equal(classifyDeviceWidth(1366), 'desktop')
  assert.equal(classifyDeviceWidth(1440), 'wide')
})
