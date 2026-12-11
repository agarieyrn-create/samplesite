# まんぷく食堂 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `shokudo/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

仮の写真は、Unsplash の説明文をもとに選んでいて、まだ目で確認していないものがあります。ラーメンや和食の写真で代用しているので、沖縄そばやちゃんぷるーとは見た目が違います。**飲食店は、料理の写真は実物を撮るのがいちばんです。** 生成した料理写真をメニューに載せると、実物と違って苦情になることがあるので、メニュー写真は実物に替えてください。外観(exterior)の仮写真には文字の入った看板が写っています。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。沖縄の昔ながらの大衆食堂。あたたかい光、木のテーブル、使い込んだ器。人物はすべて日本人。ロゴ・文字・看板は入れない。
**English**: Photorealistic photo of a traditional Okinawan local diner (shokudo). Warm light, wooden tables, well-used tableware. All people are Japanese. No logos, no readable text, no signage.

## トップの写真(横 5:4、1300×1040)
- `hero-1.jpg`: A bowl of Okinawa soba with thick wheat noodles, braised pork belly and fish cake, steam rising.
- `hero-2.jpg`: A goya champuru set meal on a tray with rice and miso soup.
- `hero-3.jpg`: The wooden counter of a small diner with stacked bowls.
- `hero-4.jpg`: Several Okinawan side dishes on a table.
- `hero-5.jpg`: Diner interior in the evening with paper lanterns.

## 日替わり(横 4:3。曜日の番号 0=日〜6=土)
- `today-1.jpg` ゴーヤーちゃんぷるー定食 / `today-2.jpg` ふーちゃんぷるー定食 / `today-3.jpg` 魚の天ぷら定食 / `today-5.jpg` 中味汁定食 / `today-6.jpg` ラフテー定食 / `today-0.jpg` ポーク卵とそばのセット

## メニュー(横 4:3)
- `menu-1.jpg` 沖縄そば / `menu-2.jpg` ソーキそば / `menu-3.jpg` ゆし豆腐定食 / `menu-4.jpg` まんぷく定食 / `menu-5.jpg` 魚の煮付け定食 / `menu-6.jpg` 小鉢(もずく酢・島らっきょう・ジーマーミ豆腐)

## 食堂の一日(横長 16:9)
- `day-1.jpg`: Early morning kitchen, a big pot of broth simmering.
- `day-2.jpg`: The diner entrance with a navy noren curtain being hung.
- `day-3.jpg`: A busy lunchtime with local workers eating.
- `day-4.jpg`: Evening, people having beer and small dishes.

## その他
- `owner.jpg`(横 4:3): A Japanese man in his 50s in a white cook's outfit, smiling in the kitchen.
- `exterior.jpg`(横 3:2): The front of an old local diner in Okinawa with a navy noren curtain.
