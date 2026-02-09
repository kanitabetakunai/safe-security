/**
 * セキュリティユーティリティ
 * APIキーや機密情報の管理、localStorageデータの暗号化など
 */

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
 * 簡易的な暗号化/復号化（XORベース）
 * 注意: 本番環境ではより強力な暗号化（AES等）の使用を推奨
 * @param {string} text - 暗号化/復号化するテキスト
 * @param {string} key - 暗号化キー
 * @returns {string} 暗号化/復号化されたテキスト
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
  
  return btoa(result); // Base64エンコード
}

/**
 * 簡易的な復号化
 * @param {string} encryptedText - 暗号化されたテキスト
 * @param {string} key - 暗号化キー
 * @returns {string} 復号化されたテキスト
 */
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
  } catch (e) {
    console.error('復号化エラー:', e);
    return encryptedText;
  }
}

/**
 * 暗号化キーを生成（デバイス固有のキーを使用）
 * @returns {string} 暗号化キー
 */
function getEncryptionKey() {
  // デバイス固有の情報を組み合わせてキーを生成
  // 注意: これは簡易的な実装です。より強力な方法が必要な場合は改善してください
  const userAgent = navigator.userAgent || '';
  const language = navigator.language || '';
  const platform = navigator.platform || '';
  
  // 環境変数からキーを取得（設定されている場合）
  const envKey = getEnv('ENCRYPTION_KEY', '');
  if (envKey) {
    return envKey;
  }
  
  // デフォルトキー（本番環境では環境変数を使用すべき）
  const defaultKey = `${userAgent}-${language}-${platform}`;
  return defaultKey.substring(0, 32); // 32文字に制限
}

/**
 * localStorageに暗号化して保存
 * @param {string} key - ストレージキー
 * @param {string} value - 保存する値
 */
export function setEncryptedStorage(key, value) {
  try {
    const encryptionKey = getEncryptionKey();
    const encrypted = simpleEncrypt(value, encryptionKey);
    localStorage.setItem(key, encrypted);
  } catch (e) {
    console.error('暗号化保存エラー:', e);
    // エラー時は平文で保存（フォールバック）
    localStorage.setItem(key, value);
  }
}

/**
 * localStorageから復号化して取得
 * @param {string} key - ストレージキー
 * @param {string} defaultValue - デフォルト値
 * @returns {string} 復号化された値
 */
export function getEncryptedStorage(key, defaultValue = '') {
  try {
    const encrypted = localStorage.getItem(key);
    if (encrypted === null) return defaultValue;
    
    const encryptionKey = getEncryptionKey();
    const decrypted = simpleDecrypt(encrypted, encryptionKey);
    return decrypted || defaultValue;
  } catch (e) {
    console.error('復号化取得エラー:', e);
    // エラー時は平文で取得を試みる（後方互換性）
    return localStorage.getItem(key) || defaultValue;
  }
}

/**
 * localStorageから暗号化データを削除
 * @param {string} key - ストレージキー
 */
export function removeEncryptedStorage(key) {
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
