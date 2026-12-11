# salon 凪 nagi 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `esthe/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

仮の写真には、日本人に見えない人物(flow-4、menu-2)や、同じ写真の使い回し(hero-1 と menu-4、hero-2 と salon-2、flow-2 と staff、flow-5 と menu-3、concept-sub と reserve)があります。特に `staff.jpg` はセラピスト本人の写真に替えるのがおすすめです。顔が出る写真は、実際のお店では本人の許可を取ったものを使ってください。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。落ち着いた雰囲気。ベージュ・グレージュ・木の色・白いリネン。やわらかく暗めの光。人物はすべて日本人の女性。ロゴ・文字は入れない。
**English**: Photorealistic photo, calm and quiet mood, muted beige, greige, natural wood and white linen, soft dim warm light. All people are Japanese women. No logos, no text.

## トップの全面写真(横長 16:9、1920×1080)
左側に文字が重なるので、左側は暗めに。
- `hero-1.jpg`: A candle and reed diffuser on a linen towel, soft window light.
- `hero-2.jpg`: A private treatment room with one massage bed, white linen, wooden walls, warm indirect light.
- `hero-3.jpg`: Warm basalt stones on a woman's back, close-up, face not shown.
- `hero-4.jpg`: Dim spa corridor lit by small candles.

## コンセプト
- `concept.jpg`(縦 3:4): A quiet white waiting area with a linen sofa and a vase of dried pampas grass.
- `concept-sub.jpg`(正方形): A single candle on a wooden tray.

## 施術の流れ(横長 16:9、1920×1080)
右側に文字が重なります。
- `flow-1.jpg`: A folded white gown and towel on a stool in a changing room.
- `flow-2.jpg`: A therapist's hands holding a small amber aroma oil bottle, choosing scents.
- `flow-3.jpg`: A therapist pouring oil onto a client's back on a massage bed, face not shown.
- `flow-4.jpg`: A Japanese woman with closed eyes receiving a gentle facial, top view.
- `flow-5.jpg`: A cup of herbal tea on a small table by a window after a treatment.

## メニュー(縦 4:5)
- `menu-1.jpg`: Close-up of an arm massage with oil.
- `menu-2.jpg`: A gentle head and face massage, Japanese woman, eyes closed.
- `menu-3.jpg`: Hot stones lined up on a client's back.
- `menu-4.jpg`: Treatment room with a candle and towel ready.

## サロン
- `salon-1.jpg`(横 16:11): Waiting area with a sofa, warm wood and plants.
- `salon-2.jpg`(縦 4:5): The treatment room.
- `salon-3.jpg`(正方形): Rolled white towels and an oil bottle.
- `salon-4.jpg`(横 16:10): Skincare jars and oils on a wooden shelf, no brand names.

## その他
- `staff.jpg`(縦 4:5): A Japanese female therapist in her 30s in a beige uniform, standing calmly in the salon, soft smile.
- `reserve.jpg`(横 16:9): A dim, cozy candle scene for a background.
