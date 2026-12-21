import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_LOGO_BYTES, logoDataUrlFormat, readLogoFile, validateLogoFile } from '../lib/logo-file.ts'

test('S5: el límite del logo es 512 KB', () => {
  assert.equal(MAX_LOGO_BYTES, 512 * 1024)
})

test('S5: acepta PNG, JPEG y WebP hasta el límite inclusive', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    assert.equal(validateLogoFile({ type, size: 1 }), null, `${type} pequeño se acepta`)
    assert.equal(validateLogoFile({ type, size: MAX_LOGO_BYTES }), null, `${type} en el límite se acepta`)
  }
})

test('S5: rechaza un logo que supera 512 KB con el mensaje exacto', () => {
  assert.equal(validateLogoFile({ type: 'image/png', size: MAX_LOGO_BYTES + 1 }), 'El logo no puede superar 512 KB.')
  assert.equal(validateLogoFile({ type: 'image/jpeg', size: MAX_LOGO_BYTES + 1 }), 'El logo no puede superar 512 KB.')
  assert.equal(validateLogoFile({ type: 'image/webp', size: MAX_LOGO_BYTES + 1 }), 'El logo no puede superar 512 KB.')
})

test('S5: rechaza formatos no admitidos con el mensaje exacto', () => {
  for (const type of ['image/gif', 'image/svg+xml', 'image/bmp', 'application/pdf', '']) {
    assert.equal(validateLogoFile({ type, size: 100 }), 'Formato no admitido: usá PNG, JPEG o WebP.', `rechaza ${type || 'sin tipo'}`)
  }
})

test('S5: el formato de addImage se deriva del data URL', () => {
  assert.equal(logoDataUrlFormat('data:image/png;base64,AAAA'), 'PNG')
  assert.equal(logoDataUrlFormat('data:image/jpeg;base64,AAAA'), 'JPEG')
  assert.equal(logoDataUrlFormat('data:image/jpg;base64,AAAA'), 'JPEG')
  assert.equal(logoDataUrlFormat('data:image/webp;base64,AAAA'), 'WEBP')
})

test('S5: un data URL desconocido o que no es imagen devuelve null', () => {
  assert.equal(logoDataUrlFormat('data:image/svg+xml;base64,AAAA'), null)
  assert.equal(logoDataUrlFormat('data:image/gif;base64,AAAA'), null)
  assert.equal(logoDataUrlFormat('data:text/plain;base64,AAAA'), null)
  assert.equal(logoDataUrlFormat('no-es-un-data-url'), null)
  assert.equal(logoDataUrlFormat(''), null)
})

test('S5: readLogoFile valida antes de leer y devuelve el error del helper', async () => {
  assert.deepEqual(await readLogoFile(new Blob(['x'], { type: 'image/gif' })), {
    ok: false,
    error: 'Formato no admitido: usá PNG, JPEG o WebP.',
  })
  assert.deepEqual(await readLogoFile(new Blob([new Uint8Array(MAX_LOGO_BYTES + 1)], { type: 'image/png' })), {
    ok: false,
    error: 'El logo no puede superar 512 KB.',
  })
})

test('S5: sin FileReader la lectura falla con un error controlado, nunca revienta', async () => {
  if (typeof FileReader !== 'undefined') return
  const result = await readLogoFile(new Blob(['x'], { type: 'image/png' }))
  assert.equal(result.ok, false)
  assert.match(result.error, /No se pudo leer/)
})
