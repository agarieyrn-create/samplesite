# ゆいまーるレンタカー 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名で保存し、GitHub で `rentacar/images/` にアップロードする
4. JPG で、長辺1920px以下・1枚500KB以下にすると表示が速くなります

仮の写真には、日本の車ではないもの(car-compact、car-wagon)や、日本人に見えない人物(owner)が入っています。同じ写真を2か所で使っているもの(flow-3 と shop)もあります。この4枚から優先して差し替えてください。実際のお店で使うなら、車の写真はお店の実車を撮影するのがいちばんです。

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。沖縄。明るい日差し、青い空とエメラルドグリーンの海、南国の植物。人物はすべて日本人。ナンバープレートの文字・ロゴ・看板は入れない。

**English**: Photorealistic photo in Okinawa, Japan. Bright sunshine, clear blue sky, emerald-green sea, tropical plants. All people are Japanese. Shot on a full-frame camera. No readable license plates, no logos, no text, no signage.

## トップの動く映像(コマ送りのループ)
トップは写真の切り替えをやめて、海沿いの道を走る車を上空から撮った映像を、48枚のコマ送りで自動でくり返す形にしました(2026-12-20)。
- 中身: `frames/f000.webp`〜`f047.webp`(800×450、合計約1.6MB)と、読み込み前に出す `frames/poster.jpg`
- 1秒25コマで約2秒のループ。最後の24コマと最初の24コマを少しずつ重ねてあるので、つなぎ目で景色が跳ねません。車の位置もそろえてあります
- 元の映像: Pexels の動画 ID 4115657(海沿いの道路を走る黒い車をドローンで横から追った映像)の 12.6〜15.4秒あたり。沖縄と同じ左側通行に見えるよう、左右を反転しています
- ライセンス: Pexels License(商用利用可・クレジット表記不要・加工可。素材のまま再販売すること、写っている人や物が商品を推薦しているように見せることは不可)。2026-12-20 に確認
- 画面の外に出たとき・タブを切り替えたときは止まります。右下の「一時停止」ボタンでも止められます。「動きを減らす」設定の端末では1枚目の静止画だけを表示します
- 文字は海の上(画面の上側)に置き、車が隠れないようにしています

### 映像を差し替えるとき
1. 横から車を追いかけた、カメラがあまり揺れない映像を選ぶ(車が画面の下の方にいるもの)
2. 2〜3秒分を1コマずつ書き出し、最後の数コマと最初の数コマを重ねてなじませる(この作業はClaudeに頼めます)
3. `frames/` のファイルを同じ名前で置き換える。枚数が変わるときは index.html の `const N=48` を合わせる

もとの `images/hero-1.jpg`〜`hero-5.jpg` は残してありますが、いまは使っていません。

## 特長・店主
- `owner.jpg`(正方形): A smiling Japanese couple in their 50s wearing polo shirts, the owners of a small rental car shop, standing in front of a white car.

## 車種(横長 3:2、1200×800。白っぽい背景か、お店の駐車場で)
- `car-kei.jpg` 軽自動車: A white Japanese kei car (Daihatsu Mira style) parked in a sunny parking lot with palm trees.
- `car-compact.jpg` コンパクト: A white Toyota Yaris-style compact hatchback, three-quarter front view.
- `car-suv.jpg` SUV: A white Toyota RAV4-style SUV parked by palm trees.
- `car-minivan.jpg` ミニバン: A silver Toyota Noah-style minivan with the sliding door open, child seat visible inside.
- `car-wagon.jpg` 大型ワゴン: A black Toyota Alphard-style large luxury minivan in front of a resort hotel entrance.

## ご利用の流れ(横長 16:9、1920×1080、主役は右寄り)
- `flow-1.jpg` 到着: An airplane landing at Naha Airport with the sea in the background, late afternoon.
- `flow-2.jpg` 送迎: A white shuttle van driving along a palm-lined road near the airport.
- `flow-3.jpg` 手続き: A Japanese staff member handing car keys to a Japanese family at a small rental car counter, smiling.
- `flow-4.jpg` 出発: A car driving along a seaside road at sunset, golden light.

## ドライブコース
- `drive-1.jpg`(縦長 3:4): A white sand beach with clear water and a long bridge in the distance.
- `drive-2.jpg`(横長 3:2): The west coast of Okinawa at sunset, calm sea.
- `drive-3.jpg`(横長 3:2): A quiet beach in southern Okinawa with few people.

## アクセス
- `shop.jpg`(横長 3:2): A small rental car shop office with a parking lot of about 15 clean white cars, palm trees, sunny day.
