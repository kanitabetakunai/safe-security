# セキュリティガイドライン

このドキュメントでは、SlideGamesプロジェクトのセキュリティベストプラクティスについて説明します。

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
# 正しい例
VITE_API_KEY=your_api_key_here
VITE_API_SECRET=your_api_secret_here

# 間違った例（VITE_プレフィックスなし）
API_KEY=your_api_key_here  # これは動作しません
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

### 使用方法

`src/utils/storage.js` の関数を使用してください。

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
setSecureNumber('score', 100);
const score = getSecureNumber('score', 0);

// 文字列の保存と取得
setSecureString('username', 'player1');
const username = getSecureString('username', '');

// オブジェクトの保存と取得
setSecureObject('settings', { theme: 'dark', sound: true });
const settings = getSecureObject('settings', {});
```

### 既存コードからの移行

既存の `localStorage` を使用しているコードは、`migrateToSecureNumber()` を使用して移行できます。

```javascript
import { migrateToSecureNumber } from './utils/storage.js';

// 既存のデータを自動的に移行
const pb = migrateToSecureNumber('game_pb', 0);
```

## セキュリティチェックリスト

- [ ] `.env` ファイルが `.gitignore` に含まれている
- [ ] `.env.example` にサンプル値が記載されている（実際のキーは含まれていない）
- [ ] APIキーがコードに直接書かれていない
- [ ] 機密情報がログに出力されていない
- [ ] localStorageに保存されるデータが暗号化されている
- [ ] 環境変数が適切に設定されている

## 注意事項

### 暗号化について

現在の実装では簡易的なXORベースの暗号化を使用しています。これは以下の理由からです：

1. **ブラウザ環境の制約**: クライアントサイドでは完全な暗号化が困難
2. **パフォーマンス**: ゲームのパフォーマンスに影響を与えない
3. **用途**: 主にゲームスコアなどの非機密データの保護

**より高いセキュリティが必要な場合**:
- サーバーサイドでの暗号化を検討
- Web Crypto APIを使用したAES暗号化の実装
- 環境変数 `VITE_ENCRYPTION_KEY` を設定してより強力なキーを使用

### 本番環境での推奨事項

1. **環境変数の管理**
   - CI/CDパイプラインで環境変数を設定
   - シークレット管理サービス（AWS Secrets Manager、Azure Key Vault等）の使用を検討

2. **HTTPSの使用**
   - 本番環境では必ずHTTPSを使用
   - 通信の暗号化を確保

3. **CSP（Content Security Policy）の設定**
   - XSS攻撃を防ぐため、CSPヘッダーを設定

4. **定期的なセキュリティ監査**
   - 依存関係の脆弱性チェック
   - `npm audit` の実行

## トラブルシューティング

### 環境変数が読み込まれない

1. `.env` ファイルがプロジェクトルートにあることを確認
2. 環境変数名に `VITE_` プレフィックスがあることを確認
3. 開発サーバーを再起動

### 暗号化データが読み込めない

1. ブラウザの開発者ツールでlocalStorageを確認
2. 暗号化キーが変更されていないか確認
3. 後方互換性のため、平文データも読み込めるようになっています

## 参考資料

- [Vite環境変数とモード](https://vitejs.dev/guide/env-and-mode.html)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Web Crypto API](https://developer.mozilla.org/ja/docs/Web/API/Web_Crypto_API)
