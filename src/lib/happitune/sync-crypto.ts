/**
 * Cifratura della sincronizzazione (Web Crypto, logica pura).
 * Dal codice segreto (128 bit) si derivano con HKDF:
 * - syncId: identifica la copia sul server;
 * - authKey: autorizza letture/scritture (il server ne conserva solo l'hash);
 * - chiave AES-GCM 256: cifra i dati, non lascia mai il dispositivo.
 */

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ0123456789"; // 32 simboli, senza I L O U
const CODE_BYTES = 16;
const SALT = new TextEncoder().encode("moodtask-sync-v1");

function toBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function fromBase32(text: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(new ArrayBuffer(out.length)).map((_, i) => out[i] ?? 0);
}

/** Nuovo codice segreto, es. "K7QF-2M9X-...". */
export function generateSyncCode(): string {
  const bytes = new Uint8Array(CODE_BYTES);
  crypto.getRandomValues(bytes);
  return formatSyncCode(toBase32(bytes));
}

export function formatSyncCode(raw: string): string {
  return raw.match(/.{1,4}/g)?.join("-") ?? raw;
}

/** Normalizza ciò che l'utente digita (minuscole, spazi, trattini). Null se non valido. */
export function normalizeSyncCode(input: string): string | null {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const bytes = fromBase32(clean);
  if (!bytes || bytes.length !== CODE_BYTES || clean.length !== 26) return null;
  return formatSyncCode(clean);
}

const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

export type SyncKeys = { syncId: string; authKey: string; key: CryptoKey };

export async function deriveSyncKeys(code: string): Promise<SyncKeys> {
  const normalized = normalizeSyncCode(code);
  if (!normalized) throw new Error("Codice di sincronizzazione non valido");
  const raw = fromBase32(normalized.replace(/-/g, ""))!;
  const base = await crypto.subtle.importKey("raw", raw as BufferSource, "HKDF", false, [
    "deriveBits",
    "deriveKey",
  ]);
  const params = (info: string) => ({
    name: "HKDF",
    hash: "SHA-256",
    salt: SALT,
    info: new TextEncoder().encode(info),
  });
  const [idBits, authBits, key] = await Promise.all([
    crypto.subtle.deriveBits(params("id"), base, 128),
    crypto.subtle.deriveBits(params("auth"), base, 256),
    crypto.subtle.deriveKey(params("enc"), base, { name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]),
  ]);
  return { syncId: hex(idBits), authKey: hex(authBits), key };
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Cifra un oggetto: base64(IV 12 byte || testo cifrato). */
export async function encryptJson(key: CryptoKey, value: unknown): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const out = new Uint8Array(iv.length + cipher.length);
  out.set(iv);
  out.set(cipher, iv.length);
  return toBase64(out);
}

/** Decifra; lancia un errore se la chiave è sbagliata o i dati sono stati alterati. */
export async function decryptJson<T>(key: CryptoKey, data: string): Promise<T> {
  const bytes = fromBase64(data);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) as BufferSource },
    key,
    bytes.slice(12) as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
