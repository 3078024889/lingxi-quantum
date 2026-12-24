// Shared key handling for burn-after-read notes.
//
// The note text is encrypted in the browser with AES-GCM-256. The random
// 32-byte key travels only in the link fragment (#k=...), which browsers
// never send to the server, so the server stores ciphertext only.
//
// Optional access password: the actual AES key is derived with
// PBKDF2-SHA256(password, salt = random link key, 210k iterations).
// The link alone is then not enough to decrypt the text; the recipient
// must also know the password, which the sender should share through a
// different channel. A wrong password fails AES-GCM authentication
// locally, before any view is counted on the server.

export function b64url(bytes: Uint8Array) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64url(s: string) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const b = atob(s);
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export async function deriveBurnKey(
  rawKey: Uint8Array,
  password: string,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  if (!password) {
    return crypto.subtle.importKey("raw", rawKey as BufferSource, { name: "AES-GCM" }, false, usage);
  }
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: rawKey as BufferSource, iterations: 210000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    usage,
  );
}

export async function encryptBurnText(text: string, password: string) {
  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const key = await deriveBurnKey(rawKey, password, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)),
  );
  return { key: b64url(rawKey), iv: b64url(iv), ciphertext: b64url(cipher), hasPassword: Boolean(password) };
}
