/**
 * セキュリティユーティリティ
 * APIキーや機密情報の管理、localStorageデータの暗号化など
 * Web Crypto API (AES-GCM) による強力な暗号化を実装
 */

/** ストレージキーの正規表現（英数字、アンダースコア、ハイフンのみ許可） */
const STORAGE_KEY_PATTERN = /^[a-zA-Z0-9_-]+$/;

/**
 * ストレージキーを検証・サニタイズ
 * @param {string} key - ストレージキー
 * @returns {string} サニタイズされたキー
 * @throws {Error} 無効なキーの場合
 */
function validateStorageKey(key) {
  if (typeof key !== 'string' || key.length === 0) {
    throw new Error('ストレージキーは空にできません');
  }
  if (key.length > 128) {
    throw new Error('ストレージキーが長すぎます');
  }
  if (!STORAGE_KEY_PATTERN.test(key)) {
    throw new Error('ストレージキーは英数字、アンダースコア、ハイフンのみ使用できます');
  }
  return key;
}

/**
 * 環境変数を安全に取得
 * Viteでは環境変数は VITE_ プレフィックスが必要
 * @param {string} key - 環境変数のキー（VITE_プレフィックスなし）
 * @param {string} defaultValue - デフォルト値
 * @returns {string} 環境変数の値
 */
export function getEnv(key, defaultValue = '') {
  const fullKey = key.startsWith('VITE_') ? key : `VITE_${key}`;
  const value = import.meta.env[fullKey];

  if (value === undefined || value === null) {
    if (defaultValue === '') {
      console.warn(`環境変数 ${fullKey} が設定されていません`);
    }
    return defaultValue;
  }

  return value;
}

/**
 * 環境変数が設定されているかチェック
 * @param {string} key - 環境変数のキー
 * @returns {boolean}
 */
export function hasEnv(key) {
  const fullKey = key.startsWith('VITE_') ? key : `VITE_${key}`;
  const value = import.meta.env[fullKey];
  return value !== undefined && value !== null && value !== '';
}

/**
 * 暗号化キー（パスワード）を取得
 * @returns {string} 暗号化に使用するパスワード文字列
 */
function getEncryptionKey() {
  const envKey = getEnv('ENCRYPTION_KEY', '');
  if (envKey && envKey.length >= 16) {
    return envKey;
  }
  const userAgent = navigator.userAgent || '';
  const language = navigator.language || '';
  const platform = navigator.platform || '';
  const defaultKey = `${userAgent}-${language}-${platform}`;
  return defaultKey.substring(0, 64);
}

/**
 * PBKDF2でパスワードからAESキーを導出
 * @param {string} password - パスワード
 * @param {Uint8Array} salt - ソルト（16バイト推奨）
 * @returns {Promise<CryptoKey>}
 */
async function deriveKey(password, salt) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Web Crypto API (AES-GCM) で暗号化
 * @param {string} plaintext - 平文
 * @param {string} password - パスワード
 * @returns {Promise<string>} Base64エンコードされた iv:ciphertext
 */
async function encryptAesGcm(plaintext, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const encoder = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    encoder.encode(plaintext)
  );
  const combined = new Uint8Array(salt.length + iv.length + ciphertext.byteLength);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(ciphertext), salt.length + iv.length);
  return btoa(String.fromCharCode(...combined));
}

/**
 * Web Crypto API (AES-GCM) で復号化
 * @param {string} encryptedBase64 - Base64エンコードされた iv:ciphertext
 * @param {string} password - パスワード
 * @returns {Promise<string>} 復号化された平文
 */
async function decryptAesGcm(encryptedBase64, password) {
  const combined = Uint8Array.from(atob(encryptedBase64), (c) => c.charCodeAt(0));
  const salt = combined.slice(0, 16);
  const iv = combined.slice(16, 28);
  const ciphertext = combined.slice(28);
  const key = await deriveKey(password, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    ciphertext
  );
  return new TextDecoder().decode(decrypted);
}

/**
 * 旧XOR形式の暗号化（後方互換用、新規保存では使用しない）
 */
function simpleEncrypt(text, key) {
  if (!text || !key) return text;
  let result = '';
  const keyLength = key.length;
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const keyCharCode = key.charCodeAt(i % keyLength);
    result += String.fromCharCode(charCode ^ keyCharCode);
  }
  return btoa(result);
}

function simpleDecrypt(encryptedText, key) {
  if (!encryptedText || !key) return encryptedText;
  try {
    const decoded = atob(encryptedText);
    let result = '';
    const keyLength = key.length;
    for (let i = 0; i < decoded.length; i++) {
      const charCode = decoded.charCodeAt(i);
      const keyCharCode = key.charCodeAt(i % keyLength);
      result += String.fromCharCode(charCode ^ keyCharCode);
    }
    return result;
  } catch {
    return encryptedText;
  }
}

/**
 * localStorageに暗号化して保存（非同期）
 * @param {string} key - ストレージキー
 * @param {string} value - 保存する値
 * @returns {Promise<void>}
 */
export async function setEncryptedStorage(key, value) {
  validateStorageKey(key);
  try {
    const password = getEncryptionKey();
    const encrypted = await encryptAesGcm(value, password);
    localStorage.setItem(key, encrypted);
  } catch (e) {
    console.error('暗号化保存エラー:', e);
    throw e;
  }
}

/**
 * localStorageから復号化して取得（非同期）
 * 旧XOR形式のデータも自動的に読み取り可能
 * @param {string} key - ストレージキー
 * @param {string} defaultValue - デフォルト値
 * @returns {Promise<string>} 復号化された値
 */
export async function getEncryptedStorage(key, defaultValue = '') {
  validateStorageKey(key);
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return defaultValue;

    const password = getEncryptionKey();

    try {
      return await decryptAesGcm(stored, password) || defaultValue;
    } catch {
      const legacy = simpleDecrypt(stored, password);
      if (legacy !== stored) return legacy || defaultValue;
      return defaultValue;
    }
  } catch (e) {
    console.error('復号化取得エラー:', e);
    return defaultValue;
  }
}

/**
 * localStorageから暗号化データを削除
 * @param {string} key - ストレージキー
 */
export function removeEncryptedStorage(key) {
  validateStorageKey(key);
  localStorage.removeItem(key);
}

/**
 * 機密情報をマスク（ログ出力用）
 * @param {string} value - マスクする値
 * @param {number} visibleChars - 表示する文字数（前後）
 * @returns {string} マスクされた値
 */
export function maskSensitiveData(value, visibleChars = 4) {
  if (!value || value.length <= visibleChars * 2) {
    return '***';
  }
  const start = value.substring(0, visibleChars);
  const end = value.substring(value.length - visibleChars);
  return `${start}${'*'.repeat(value.length - visibleChars * 2)}${end}`;
}

/**
 * APIキーを安全に取得
 * @param {string} keyName - APIキーの名前
 * @returns {string} APIキーの値
 * @throws {Error} APIキーが設定されていない場合
 */
export function getApiKey(keyName) {
  const apiKey = getEnv(keyName, '');

  if (!apiKey) {
    throw new Error(`APIキー ${keyName} が設定されていません。環境変数を確認してください。`);
  }

  return apiKey;
}
