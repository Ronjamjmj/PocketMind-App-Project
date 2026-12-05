import type { AppDataState } from '../types/finance';

export interface EncryptedBackupEnvelope {
  format: 'pocketmint-encrypted-v1';
  algorithm: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltBuf = new Uint8Array(salt).buffer;
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuf,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function validateImportedState(raw: unknown): AppDataState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file is not a valid JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.transactions) || typeof obj.primaryCurrency !== 'string' || !obj.budgets) {
    throw new Error('Backup file is missing required PocketMint fields.');
  }
  return obj as unknown as AppDataState;
}

export async function encryptBackupData(state: AppDataState, password: string): Promise<string> {
  if (!password || password.trim().length < 4) {
    throw new Error('Passphrase must be at least 4 characters long.');
  }
  const iterations = 100_000;
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, iterations);
  const plaintext = new TextEncoder().encode(JSON.stringify(state));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
    key,
    plaintext
  );
  const envelope: EncryptedBackupEnvelope = {
    format: 'pocketmint-encrypted-v1',
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupData(rawContent: string, password: string): Promise<AppDataState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const maybeEnvelope = parsed as Partial<EncryptedBackupEnvelope>;
  if (maybeEnvelope.format === 'pocketmint-encrypted-v1') {
    if (!password) {
      throw new Error('Please enter the passphrase to decrypt this backup.');
    }
    if (!maybeEnvelope.salt || !maybeEnvelope.iv || !maybeEnvelope.ciphertext) {
      throw new Error('Encrypted backup is corrupted.');
    }
    const salt = base64ToBytes(maybeEnvelope.salt);
    const iv = base64ToBytes(maybeEnvelope.iv);
    const ciphertext = base64ToBytes(maybeEnvelope.ciphertext);
    const iterations = maybeEnvelope.iterations || 100_000;

    try {
      const key = await deriveAesKey(password, salt, iterations);
      const decrypted = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
        key,
        new Uint8Array(ciphertext).buffer
      );
      const jsonText = new TextDecoder().decode(decrypted);
      return validateImportedState(JSON.parse(jsonText));
    } catch {
      throw new Error('Incorrect passphrase or corrupted encrypted backup.');
    }
  }

  // Allow plain JSON PocketMint backups as well
  return validateImportedState(parsed);
}
