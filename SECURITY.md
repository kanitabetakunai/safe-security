# セキュリティガイドライン

このドキュメントでは、SlideGamesプロジェクトのセキュリティベストプラクティスについて説明します。

## 実装済みセキュリティ機能

- **AES-GCM 暗号化**: Web Crypto API による強力な暗号化（PBKDF2 キー導出、100,000 イテレーション）
- **ストレージキー検証**: 英数字・アンダースコア・ハイフンのみ許可、インジェクション防止
- **CSP (Content Security Policy)**: XSS 攻撃の軽減
- **開発モード制限**: 本番ビルドでは `?dev=1` による DevGameRunner が無効化
- **平文フォールバック廃止**: 暗号化エラー時は保存せず例外をスロー

## 環境変数の管理

### 設定方法

1. `.env.example` をコピーして `.env` を作成
2. `.env` ファイルに実際の値を設定
3. `.env` ファイルはGitにコミットされません（`.gitignore`に含まれています）

```bash
# .env.exampleをコピー
cp .env.example .env

# .envファイルを編集して実際の値を設定
```

### 環境変数の命名規則

Viteプロジェクトでは、環境変数は `VITE_` プレフィックスが必要です。

```env
# 暗号化キー（本番環境推奨、16文字以上）
VITE_ENCRYPTION_KEY=your_secure_random_key_min_16_chars

# API Keys (例)
VITE_API_KEY=your_api_key_here
VITE_API_SECRET=your_api_secret_here
```

### 環境変数の取得

`src/utils/security.js` の `getEnv()` 関数を使用してください。

```javascript
import { getEnv } from './utils/security.js';

// VITE_プレフィックスは自動的に追加されます
const apiKey = getEnv('API_KEY', 'default_value');
```

## APIキーの管理

### APIキーの取得

`src/utils/security.js` の `getApiKey()` 関数を使用してください。

```javascript
import { getApiKey } from './utils/security.js';

try {
  const apiKey = getApiKey('API_KEY');
  // APIキーを使用
} catch (error) {
  console.error('APIキーが設定されていません');
}
```

### ベストプラクティス

1. **APIキーをコードに直接書かない**
   - ❌ 悪い例: `const apiKey = "sk-1234567890";`
   - ✅ 良い例: `const apiKey = getApiKey('API_KEY');`

2. **APIキーをログに出力しない**
   - デバッグ時は `maskSensitiveData()` を使用
   ```javascript
   import { maskSensitiveData } from './utils/security.js';
   console.log('API Key:', maskSensitiveData(apiKey));
   ```

3. **環境ごとに異なるキーを使用**
   - 開発環境と本番環境で異なるAPIキーを使用
   - `.env.development.local` と `.env.production.local` を分ける

## localStorageデータの暗号化

### 暗号化方式

Web Crypto API の **AES-GCM** を使用しています。

- キー導出: PBKDF2 + SHA-256、100,000 イテレーション
- 各暗号化にランダムなソルト・IV を使用
- 旧 XOR 形式のデータは読み取り時に自動的に新形式へ移行

### 使用方法（非同期 API）

`src/utils/storage.js` の関数は非同期です。

```javascript
import { 
  setSecureNumber, 
  getSecureNumber,
  setSecureString,
  getSecureString,
  setSecureObject,
  getSecureObject
} from './utils/storage.js';

// 数値の保存と取得
await setSecureNumber('score', 100);
const score = await getSecureNumber('score', 0);

// React での使用例
const [pb, setPb] = useState(0);
useEffect(() => {
  migrateToSecureNumber('game_pb', 0).then(setPb);
}, []);
// 保存時は fire-and-forget で OK
void setSecureNumber('game_pb', newBest);
```

### ストレージキーの制約

- 英数字、アンダースコア `_`、ハイフン `-` のみ使用可能
- 最大 128 文字
- 無効なキーは `Error` をスロー

### 既存コードからの移行

`migrateToSecureNumber()` は非同期です。既存の平文データを自動的に新形式で暗号化して保存し直します。

```javascript
import { migrateToSecureNumber } from './utils/storage.js';

useEffect(() => {
  migrateToSecureNumber('game_pb', 0).then(setPb);
}, []);
```

## セキュリティチェックリスト

- [x] `.env` ファイルが `.gitignore` に含まれている
- [x] `.env.example` にサンプル値が記載されている（実際のキーは含まれていない）
- [ ] APIキーがコードに直接書かれていない
- [ ] 機密情報がログに出力されていない
- [x] localStorageに保存されるデータが AES-GCM で暗号化されている
- [ ] 本番環境で `VITE_ENCRYPTION_KEY` を設定している

## 開発モード

開発モード（`?dev=1`）で DevGameRunner を表示する機能は、**本番ビルドでは無効**です。

- 開発: `npm run dev` で `http://localhost:5173/?dev=1` にアクセスすると DevGameRunner が表示される
- 本番: `npm run build` でビルドした場合、`?dev=1` は無視され常にメインアプリが表示される

## 注意事項

### 本番環境での推奨事項

1. **暗号化キーの設定**
   - `VITE_ENCRYPTION_KEY` に 16 文字以上のランダムな文字列を設定
   - 未設定の場合はデバイス情報からキーを生成（ブラウザ変更でデータ復号不可）

2. **環境変数の管理**
   - CI/CDパイプラインで環境変数を設定
   - シークレット管理サービス（AWS Secrets Manager、Azure Key Vault等）の使用を検討

3. **HTTPSの使用**
   - 本番環境では必ずHTTPSを使用
   - 通信の暗号化を確保

4. **定期的なセキュリティ監査**
   - 依存関係の脆弱性チェック: `npm audit`
   - 定期的に `npm audit fix` を実行

## トラブルシューティング

### 環境変数が読み込まれない

1. `.env` ファイルがプロジェクトルートにあることを確認
2. 環境変数名に `VITE_` プレフィックスがあることを確認
3. 開発サーバーを再起動

### 暗号化データが読み込めない

1. ブラウザの開発者ツールでlocalStorageを確認
2. `VITE_ENCRYPTION_KEY` を変更していないか確認
3. 旧 XOR 形式のデータは自動的に読み取り可能（新形式での再保存は次回保存時）

### ストレージキーエラー

「ストレージキーは英数字、アンダースコア、ハイフンのみ使用できます」というエラーが出る場合、キーに不正な文字が含まれています。`game_score` のように `_` や `-` のみを使用してください。

## 参考資料

- [Vite環境変数とモード](https://vitejs.dev/guide/env-and-mode.html)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Web Crypto API](https://developer.mozilla.org/ja/docs/Web/API/Web_Crypto_API)
