# Webサイト制作サンプル

公開URL: https://agarieyrn-create.github.io/samplesite/

| フォルダ | 内容 |
|---|---|
| `clinic/` | そらいろ内科こどもクリニック(クリニックのHP) |
| `zeirishi/` | 汐見税理士事務所(士業のHP) |
| `kaitori/` | かるがる回収便(不用品回収のLP) |
| `patisserie/` | こもれび菓子店(洋菓子店のHP。写真の自動切り替え・スクロールで背景が変わる演出) |

すべて架空のサンプルです。各ページに `noindex` を入れてあり、検索結果には出ません。

## 写真の差し替え方

1. 差し替えたいサイトのフォルダにある `prompts.md` を開く(例: `clinic/prompts.md`)
2. 「共通の指定」と画像ごとのプロンプトをつなげて GPT Image で生成する(比率も書いてあります)
3. できた画像を、指定のファイル名(例: `hero.jpg`)で保存する
4. GitHub でそのフォルダの `images/` を開き、「Add file → Upload files」で同じ名前の画像をアップロードして「Commit changes」
5. 1〜2分ほどで公開ページに反映されます(反映されないときはブラウザを再読み込み)

ファイル名は変えずに上書きしてください。名前を変えるとページ側の指定とずれて表示されません。

## サンプルを追加するとき

新しいフォルダ(例: `salon/`)を作り、`index.html` と `images/` を入れます。トップの `index.html` にカードを1つ足せば一覧に並びます。新しいページにも `<meta name="robots" content="noindex,nofollow">` を入れてください。
