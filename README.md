# PROJECT HYPERBOREA // RELICT-0

スヴァールバル低温文化保存庫アーカイブ端末（`78°14'N / -18.4°C`）。ビルド不要・ルート直下フラット配置で、そのまま GitHub Pages に公開して PWA として利用できます。

## ファイル構成（機能別・フラット配置）
- `index.html` — アプリ本体シェル（PWA / OGP メタタグ・全モジュール読込）
- `relict-theme.css` — 白×UV-C（254nm）カラー設計・フォント定義・基礎トークン
- `relict-layout.css` — 上下統一コンソール・50-BAY・プレパラート表紙・硬質リキッドガラス標本プレート・印刷用CSS
- `relict-bedrock.js` — 3D小六角地盤とUV波紋エンジン
- `relict-core.js` — 6分類定義・初期標本データ
- `relict-crypto.js` — Web Crypto API＋純JSフォールバック SHA-256 / AES-256-GCM 暗号・ハッシュ連鎖
- `relict-storage.js` — IndexedDB（タイムアウト保護＋localStorageフォールバック）
- `relict-alice-audio.js` — ALice 決定論的英語走り書き生成・Web Audio 音響合成
- `relict-vault.js` — 状態管理・ライブ検索・50-BAY＆カセット描画
- `relict-cassette.js` — SIDE A/B 反転・光学キャリブレーション目盛り・行番号マーカー・REDACT伏せ字・`[[#ID]]` リンク＆RESONANCE被参照
- `relict-app.js` — PRTS 管理パネル・Private Gist 同期・起動初期化・Service Worker 登録
- `manifest.json` / `sw.js` — PWA マニフェスト＆オフラインキャッシュ（更新時は `sw.js` の `CACHE_NAME` を上げてください）
- `favicon.svg` / `icon-192.png` / `icon-512.png` / `apple-touch-icon.png` / `ogp-card.png` — アプリアイコン＆OGP画像

## GitHub Pages 公開手順
1. GitHub で新しいリポジトリ（例: `relict-0`）を作成します（Public 推奨）。
2. このフォルダ内のすべてのファイルをそのままリポジトリのルート直下へアップロード（または `git push`）します。
3. リポジトリの **Settings → Pages** を開き、**Build and deployment → Source** を `Deploy from a branch`、**Branch** を `main` / `/ (root)` にして **Save** を押します。
4. 1〜2分後に `https://<ユーザー名>.github.io/<リポジトリ名>/` で公開されます。スマホのブラウザで開き「ホーム画面に追加」すると、専用アイコン付きPWAアプリとして起動できます。
