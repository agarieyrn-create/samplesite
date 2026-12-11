# こもれび菓子店 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります(仮の写真は表示されなくなります)。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名(例: `hero-1.jpg`)で保存し、GitHub で `patisserie/images/` にアップロードする
4. JPG で、長辺1920px以下・1枚500KB以下にすると表示が速くなります

人物が写る写真(hero-4、story-1、cafe-1、exterior)は、仮の写真だと日本人に見えないものがあります。また exterior の仮写真には実在の商店会の看板が写っています。この4枚は優先して差し替えてください。

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。沖縄・浦添の住宅街にある小さな洋菓子店。白い壁、明るい木目、くすんだピンクとピスタチオグリーンの差し色。窓からのやわらかい自然光。暖かく上品な色味。人物はすべて日本人。文字・ロゴ・看板は入れない。

**English**: Photorealistic photo. A small neighborhood pâtisserie in Urasoe, Okinawa, Japan. White walls, light oak wood, dusty pink and pistachio green accents, soft natural daylight, warm and elegant color grading, shot on a full-frame camera, 50mm lens, shallow depth of field. All people are Japanese. No text, no logos, no signage.

## トップの自動切り替え写真(横長 16:9、1920×1080)

### `hero-1.jpg` — ショーケースのタルト
- English: A glass display case filled with fresh fruit tarts and strawberry cakes, morning light, close-up from a slight angle.

### `hero-2.jpg` — ショートケーキ
- English: A slice of Japanese strawberry shortcake on a white plate on a wooden table by the window, soft backlight.

### `hero-3.jpg` — 焼き菓子の棚
- English: Freshly baked pastries and croissants lined up on a wooden shelf in the pâtisserie, morning light.

### `hero-4.jpg` — 仕上げをするパティシエ
- English: A Japanese female pastry chef in a white chef coat carefully placing strawberries on a cake in a bright small kitchen, hands in focus.

### `hero-5.jpg` — イートイン
- English: An empty eat-in corner of the pâtisserie with a few small wooden tables by a large window, plants, calm afternoon light.

## ごあいさつ

### `intro.jpg` — 朝届いたいちご(縦長 4:5、1080×1350)
- English: A wooden crate of fresh Japanese strawberries on a stainless kitchen counter, early morning light.

### `intro-sub.jpg` — 小さく重ねる写真(正方形 1:1、800×800)
- English: Two squares of strawberry shortcake on a white plate, top-down angle.

## スクロールで切り替わる背景(横長 16:9、1920×1080)
文字が左側(スマホでは下側)に重なるので、主役は右寄り・上寄りに置いてください。

### `story-1.jpg` — 5:30 仕込み
- English: Before dawn in a pâtisserie kitchen, a Japanese pastry chef piping cream, warm task light, dark surroundings, subject on the right side.

### `story-2.jpg` — 7:00 果物が届く
- English: Fresh strawberries, tankan oranges and mango on a marble counter next to a cardboard delivery box, subject on the right.

### `story-3.jpg` — 10:00 開店
- English: The pâtisserie interior at opening time, a long glass showcase full of cakes, a Japanese staff member arranging them in the background.

### `story-4.jpg` — 持ち帰り
- English: A Japanese customer's hands receiving a white cake box with a ribbon across the counter, close-up, soft light.

## 今日のケーキ(正方形 1:1、1000×1000)
- `cake-1.jpg` 苺のショートケーキ: A slice of Japanese strawberry shortcake on a white plate, front view.
- `cake-2.jpg` フレジエ: A fraisier cake with whole strawberries visible on the side and pistachio cream, on a white plate.
- `cake-3.jpg` 季節のフルーツタルト: A fruit tart with strawberries, kiwi and blueberries, top-down.
- `cake-4.jpg` 苺のシュー: Choux cream puffs filled with custard and topped with a strawberry, in a row.
- `cake-5.jpg` マカロン: Six pastel macarons (pink, purple, yellow, green) stacked, light background.
- `cake-6.jpg` ネイキッドケーキ: A two-layer naked cake decorated with strawberries and small flowers on a cake stand.

## ホールケーキ予約

### `order.jpg` — ホールケーキ(横長 3:2、1536×1024)
- English: A whole strawberry decoration cake with a blank white message plate and a few candles, on a wooden table, a knife cutting the first slice.

## イートイン
- `cafe-1.jpg` 窓際の席(縦長 3:4): A Japanese mother and daughter enjoying cake and tea at a window table in the pâtisserie, seen from behind at an angle.
- `cafe-2.jpg` お皿のケーキ(横長 3:2): A slice of strawberry cake with a cup of tea on a small wooden table.
- `cafe-3.jpg` 小さなタルト(横長 3:2): Mini fruit tarts with colorful fruits arranged in rows, top-down.

## アクセス

### `exterior.jpg` — 外観(横長 3:2、1536×1024)
- English: Exterior of a small one-story pâtisserie on a quiet residential street in Okinawa, white walls, wooden door, a bench and potted plants in front, a Japanese customer looking at the window display.
