import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

test('the three photo crop dialogs share the same corners', () => {
  assert.match(read('src/components/ImageCropper.jsx'), /rounded-\[28px\] bg-white/)
  assert.match(read('src/pages/SettingsPage.jsx'), /bg-white rounded-\[28px\] p-4/)
  const registration = read('src/pages/RegistrationPage.jsx')
  assert.match(registration, /cropModal: \{[^}]*borderRadius: '28px'/)
  assert.match(registration, /cropFrame: \{[^}]*borderRadius: '12px'/)
})

test('the legal text dialog looks the same in sign-up, consent and settings', () => {
  assert.match(read('src/pages/RegistrationPage.jsx'), /legalModal: \{[^}]*backgroundColor: 'var\(--reg-dialog-bg\)'[^}]*borderRadius: '16px'/)
  for (const page of ['LegalConsentPage', 'SettingsPage']) {
    assert.match(read(`src/pages/${page}.jsx`), /flex-col overflow-hidden rounded-2xl bg-white [^"]*shadow-2xl dark:bg-\[#1c1c1e\]/)
  }
})

test('category icons are one currentColor set', () => {
  assert.doesNotMatch(read('src/lib/mapCategories.js'), /CATEGORY_ICONS_(ORANGE|WHITE|BLACK)/)
})

test('admin controls use icons instead of text symbols', () => {
  assert.doesNotMatch(read('src/pages/AdminPage.jsx'), /[✕✂🎨←★💡📁]/u)
})

test('the install banner follows dark mode', () => {
  assert.doesNotMatch(read('src/components/InstallBanner.jsx'), /#[0-9a-f]{3,6}\b/i)
  assert.match(read('src/index.css'), /\.dark \.install-banner \{/)
})

test('admin edit forms open as a centred block, not a sheet from the bottom', () => {
  const popup = read('src/components/EditPopup.jsx')
  assert.match(popup, /admin-edit-popup fixed inset-0 flex items-center justify-center/)
  assert.doesNotMatch(popup, /translateY|rounded-t-3xl|bottom-0/)
  // A transform at rest would misplace the photo cropper inside the form.
  assert.match(popup, /transform: shown \? undefined :/)
})

test('admin section tabs scroll sideways without a visible scrollbar', () => {
  assert.match(read('src/pages/AdminPage.jsx'), /flex gap-1 overflow-x-auto scrollbar-hidden"/)
})

test('the admin popup button bar spans the popup so its corners are clipped to the curve', () => {
  // 37px = 16px scroller + 1px border + 20px padding of the form box.
  assert.match(read('src/index.css'), /\.admin-edit-popup \.admin-edit-actions \{[^}]*margin: 0 -37px -21px;[^}]*padding: 12px 37px;/)
  assert.match(read('src/components/EditPopup.jsx'), /admin-edit-scroll scrollbar-hidden [^"]*px-4/)
  assert.equal(read('src/pages/AdminPage.jsx').match(/bg-white rounded-2xl border border-gray-100 p-5 space-y-[34] mt-2/g).length, 3)
})
