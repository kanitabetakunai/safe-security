# SlideGames

React + Viteで構築されたスワイプゲームコレクションです。

## セットアップ

```bash
# 依存関係のインストール
npm install

# 開発サーバーの起動
npm run dev

# ビルド
npm run build
```

## セキュリティ

このプロジェクトでは、セキュリティベストプラクティスを実装しています：

- **環境変数の管理**: APIキーなどの機密情報は環境変数で管理
- **データの暗号化**: localStorageに保存されるゲームスコアなどのデータは暗号化
- **セキュアなストレージ**: 専用のユーティリティ関数を使用した安全なデータ保存

詳細については、[SECURITY.md](./SECURITY.md) を参照してください。

### 環境変数の設定

1. `.env.example` をコピーして `.env` を作成
2. 必要な環境変数を設定（APIキーなど）

```bash
cp .env.example .env
```

## プロジェクト構成

- `src/` - アプリケーションのメインソースコード
- `Games/` - 各ゲームコンポーネント
- `src/utils/` - ユーティリティ関数（セキュリティ、ストレージなど）

## 開発

### ゲームの追加

`Games/` ディレクトリに新しいゲームコンポーネントを追加してください。

### セキュアなストレージの使用

ゲームスコアなどのデータを保存する際は、`src/utils/storage.js` の関数を使用してください：

```javascript
import { setSecureNumber, getSecureNumber } from '../src/utils/storage.js';

// 数値の保存
setSecureNumber('game_score', 100);

// 数値の取得
const score = getSecureNumber('game_score', 0);
```

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。
