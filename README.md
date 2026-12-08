# ダイニングバー 52番街 公式サイト（https://52nd.jp）

このリポジトリは、そのまま公開できる静的サイト（HTML・CSS・JavaScript）です。
ビルドなどの作業は不要で、ファイルを直接書き換えて保存（GitHub に反映）すれば、そのままサイトに反映されます。

## フォルダ構成

| パス | 内容 |
| --- | --- |
| `index.html` | トップページ |
| `guide/` `live/` `menu/` `pricing/` `musicians/` | 営業案内・ライブ・メニュー・料金・会員・ミュージシャンの方へ |
| `about/`（`service/` `history/` `gallery/`） | 店舗概要（業務案内・機材リスト／沿革／52番街ギャラリー） |
| `news/` `recruit/` `contact/` | お知らせ・採用情報・お問い合わせ |
| `terms/` `privacy/` `sitemap/` | 会員規約・個人情報保護方針・サイトマップ |
| `assets/css/style.css` | サイト全体のデザイン（色・文字・レイアウト） |
| `assets/js/main.js` | 動き（メニューの開閉、星空、ギャラリーの読み込みなど） |
| `assets/images/` | 写真・ロゴ・チラシなどの画像 |
| `assets/video/` | トップページの背景動画 |
| `assets/gallery/` | 52番街ギャラリーの写真（`thumb/` 一覧用・`large/` 拡大用）と一覧 `gallery.json` |
| `.nojekyll` | GitHub Pages 用の設定ファイル（消さないでください） |

各ページは「フォルダ名/index.html」です（例：ライブページ＝`live/index.html`、URL は `https://52nd.jp/live/`）。

## 編集するときの注意

- **ヘッダー（メニュー）とフッターは、全16ページに同じものが入っています。** メニューの項目や店舗情報を変えるときは、16ページすべてを同じように直してください（エディタの「フォルダ内を検索・置換」を使うと確実です）。
- 画像やリンクのパスは、ページの場所からの相対パスです（トップは `assets/...`、`live/index.html` は `../assets/...`、`about/service/index.html` は `../../assets/...`）。
- 文字コードは UTF-8 のまま保存してください。
- 画像を差し替えるときは `assets/images/` に置き、HTML の `src="..."` のファイル名を書き換えます。`width` `height` も実際の縦横比に合わせてください。

## よくある更新

- **ライブ・お知らせ**：`live/index.html`・`news/index.html` の該当部分を書き換えます。
- **52番街ギャラリーの写真**：Google ドライブの共有フォルダに写真を入れるだけで、トップと52番街ギャラリーに新しい順で表示されます（最大10分ほどで反映）。消すときはフォルダから削除します。ドライブが読み込めないときは `assets/gallery/` の写真と `gallery.json` の一覧を表示します。
- **過去のライブの動画**：ページに書いてある3本を表示します（`live/index.html` の「過去のライブ」）。`data-yt-key` に YouTube Data API v3 のキーを入れると、ページを開くたびに公式チャンネルの最新動画へ自動で入れ替わります。

## 公開について

GitHub の `main` ブランチの中身が、そのまま公開用のファイルです（GitHub Pages：「Deploy from a branch」→ `main` / `/ (root)`）。
編集したファイルをコミットして `main` に反映すると、数分でサイトが更新されます。
