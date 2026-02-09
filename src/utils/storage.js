/**
 * セキュアなlocalStorageユーティリティ
 * ゲームスコアなどのデータを AES-GCM で暗号化して保存
 */

import {
  setEncryptedStorage,
  getEncryptedStorage,
  removeEncryptedStorage,
} from './security.js';

/**
 * 数値を暗号化して保存
 * @param {string} key - ストレージキー
 * @param {number} value - 保存する数値
 * @returns {Promise<void>}
 */
export async function setSecureNumber(key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    console.warn(`無効な数値: ${value}`);
    return;
  }
  await setEncryptedStorage(key, String(value));
}

/**
 * 数値を復号化して取得
 * @param {string} key - ストレージキー
 * @param {number} defaultValue - デフォルト値
 * @returns {Promise<number>} 取得した数値
 */
export async function getSecureNumber(key, defaultValue = 0) {
  const value = await getEncryptedStorage(key, '');
  if (value === '') return defaultValue;

  const num = Number(value);
  return Number.isFinite(num) ? num : defaultValue;
}

/**
 * 文字列を暗号化して保存
 * @param {string} key - ストレージキー
 * @param {string} value - 保存する文字列
 * @returns {Promise<void>}
 */
export async function setSecureString(key, value) {
  await setEncryptedStorage(key, String(value));
}

/**
 * 文字列を復号化して取得
 * @param {string} key - ストレージキー
 * @param {string} defaultValue - デフォルト値
 * @returns {Promise<string>} 取得した文字列
 */
export async function getSecureString(key, defaultValue = '') {
  return getEncryptedStorage(key, defaultValue);
}

/**
 * オブジェクトを暗号化して保存
 * @param {string} key - ストレージキー
 * @param {object} value - 保存するオブジェクト
 * @returns {Promise<void>}
 */
export async function setSecureObject(key, value) {
  try {
    const json = JSON.stringify(value);
    await setEncryptedStorage(key, json);
  } catch (e) {
    console.error('オブジェクト保存エラー:', e);
    throw e;
  }
}

/**
 * オブジェクトを復号化して取得
 * @param {string} key - ストレージキー
 * @param {object} defaultValue - デフォルト値
 * @returns {Promise<object>} 取得したオブジェクト
 */
export async function getSecureObject(key, defaultValue = null) {
  try {
    const json = await getEncryptedStorage(key, '');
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
 * 既存の平文または旧暗号化データを読み取り、新形式で暗号化して保存し直す
 * @param {string} key - ストレージキー
 * @param {number} defaultValue - デフォルト値
 * @returns {Promise<number>} 取得した数値
 */
export async function migrateToSecureNumber(key, defaultValue = 0) {
  const encrypted = await getEncryptedStorage(key, '');
  if (encrypted !== '') {
    const num = Number(encrypted);
    if (Number.isFinite(num)) return num;
  }

  const plain = localStorage.getItem(key);
  if (plain !== null) {
    const num = Number(plain);
    if (Number.isFinite(num)) {
      await setSecureNumber(key, num);
      return num;
    }
  }

  return defaultValue;
}
