export const HOST_SNAPSHOT_ENCRYPTED_MARK = "encrypted-v1" as const;

export type HostSnapshotEnvelope = {
  pawdeckHostSnapshot: typeof HOST_SNAPSHOT_ENCRYPTED_MARK;
  salt: string;
  iv: string;
  ciphertext: string;
};

const PBKDF2_ITERATIONS = 310_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const fromB64 = (text: string) => {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
};

export const isHostSnapshotEnvelope = (value: unknown): value is HostSnapshotEnvelope =>
  typeof value === "object" &&
  value !== null &&
  (value as HostSnapshotEnvelope).pawdeckHostSnapshot ===
    HOST_SNAPSHOT_ENCRYPTED_MARK &&
  typeof (value as HostSnapshotEnvelope).ciphertext === "string" &&
  typeof (value as HostSnapshotEnvelope).salt === "string" &&
  typeof (value as HostSnapshotEnvelope).iv === "string";

const deriveKey = async (passphrase: string, salt: Uint8Array) => {
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
};

export const encryptHostSnapshot = async (
  settings: object,
  passphrase: string,
): Promise<HostSnapshotEnvelope> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const plaintext = enc.encode(JSON.stringify(settings));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  return {
    pawdeckHostSnapshot: HOST_SNAPSHOT_ENCRYPTED_MARK,
    salt: toB64(salt),
    iv: toB64(iv),
    ciphertext: toB64(new Uint8Array(ciphertext)),
  };
};

export const decryptHostSnapshot = async (
  envelope: HostSnapshotEnvelope,
  passphrase: string,
): Promise<object> => {
  const salt = fromB64(envelope.salt);
  const iv = fromB64(envelope.iv);
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    fromB64(envelope.ciphertext),
  );
  const parsed: unknown = JSON.parse(dec.decode(plain));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Decrypted host snapshot is not a JSON object");
  }
  return parsed;
};