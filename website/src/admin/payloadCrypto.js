// Frontend Web Crypto API envelope encryption helper for /admin write payloads.
// Encrypts JSON body with a one-time AES-256-GCM key, then wraps that AES key
// with the backend's RSA-OAEP-SHA256 public key (VITE_PAYLOAD_PUBLIC_KEY_PEM).

const PUBLIC_KEY_PEM = (import.meta.env.VITE_PAYLOAD_PUBLIC_KEY_PEM || '').replace(/\\n/g, '\n').trim()

let cachedPublicKeyPromise = null

function pemToArrayBuffer(pem) {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '')
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

function bytesToBase64(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

async function getRsaPublicKey() {
  if (!PUBLIC_KEY_PEM) {
    throw new Error('Missing VITE_PAYLOAD_PUBLIC_KEY_PEM configuration.')
  }
  if (!cachedPublicKeyPromise) {
    cachedPublicKeyPromise = crypto.subtle.importKey(
      'spki',
      pemToArrayBuffer(PUBLIC_KEY_PEM),
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt']
    )
  }
  return cachedPublicKeyPromise
}

export function isEnvelopeEncryptionConfigured() {
  return Boolean(PUBLIC_KEY_PEM)
}

/**
 * Encrypt a JSON-serializable payload as { encryptedKey, iv, ciphertext }.
 * Pass this object as the JSON body of PUT /api/content or POST /api/content/undo.
 */
export async function encryptWritePayload(payload) {
  const rsaKey = await getRsaPublicKey()
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt']
  )
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))

  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plaintext
  )
  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey)
  const encryptedKeyBuf = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaKey,
    rawAesKey
  )

  return {
    encryptedKey: bytesToBase64(new Uint8Array(encryptedKeyBuf)),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuf))
  }
}