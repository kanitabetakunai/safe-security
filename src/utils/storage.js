/**
 * セキュアなlocalStorageユーティリティ
 * ゲームスコアなどのデータを暗号化して保存
 */

import { 
  setEncryptedStorage, 
  getEncryptedStorage, 
  removeEncryptedStorage 
} from './security.js';

/**
 * 数値を暗号化して保存
 * @param {string} key - ストレージキー
 * @param {number} value - 保存する数値
 */
export function setSecureNumber(key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    console.warn(`無効な数値: ${value}`);
    return;
  }
  setEncryptedStorage(key, String(value));
}

/**
 * 数値を復号化して取得
 * @param {string} key - ストレージキー
 * @param {number} defaultValue - デフォルト値
 * @returns {number} 取得した数値
 */
export function getSecureNumber(key, defaultValue = 0) {
  const value = getEncryptedStorage(key, '');
  if (value === '') return defaultValue;
  
  const num = Number(value);
  return Number.isFinite(num) ? num : defaultValue;
}

/**
 * 文字列を暗号化して保存
 * @param {string} key - ストレージキー
 * @param {string} value - 保存する文字列
 */
export function setSecureString(key, value) {
  setEncryptedStorage(key, String(value));
}

/**
 * 文字列を復号化して取得
 * @param {string} key - ストレージキー
 * @param {string} defaultValue - デフォルト値
 * @returns {string} 取得した文字列
 */
export function getSecureString(key, defaultValue = '') {
  return getEncryptedStorage(key, defaultValue);
}

/**
 * オブジェクトを暗号化して保存
 * @param {string} key - ストレージキー
 * @param {object} value - 保存するオブジェクト
 */
export function setSecureObject(key, value) {
  try {
    const json = JSON.stringify(value);
    setEncryptedStorage(key, json);
  } catch (e) {
    console.error('オブジェクト保存エラー:', e);
  }
}

/**
 * オブジェクトを復号化して取得
 * @param {string} key - ストレージキー
 * @param {object} defaultValue - デフォルト値
 * @returns {object} 取得したオブジェクト
 */
export function getSecureObject(key, defaultValue = null) {
  try {
    const json = getEncryptedStorage(key, '');
    if (json === '') return defaultValue;
    return JSON.parse(json);
  } catch (e) {
    console.error('オブジェクト取得エラー:', e);
    return defaultValue;
  }
}

/**
 * セキュアなストレージから削除
 * @param {string} key - ストレージキー
 */
export function removeSecureStorage(key) {
  removeEncryptedStorage(key);
}

/**
 * 後方互換性のため、既存のlocalStorageから移行
 * 既存のデータを読み取り、暗号化して保存し直す
 * @param {string} key - ストレージキー
 * @param {number} defaultValue - デフォルト値
 * @returns {number} 取得した数値
 */
export function migrateToSecureNumber(key, defaultValue = 0) {
  // まず暗号化されたデータを確認
  const encrypted = getEncryptedStorage(key, '');
  if (encrypted !== '') {
    return getSecureNumber(key, defaultValue);
  }
  
  // 暗号化されていないデータがあれば移行
  const plain = localStorage.getItem(key);
  if (plain !== null) {
    const num = Number(plain);
    if (Number.isFinite(num)) {
      setSecureNumber(key, num);
      // 古いデータは削除しない（念のため）
      return num;
    }
  }
  
  return defaultValue;
}
