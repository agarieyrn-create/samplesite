# 海辺の宿 ゆくい 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `guesthouse/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

仮の写真は、Unsplash の説明文をもとに選んでいて、まだ目で確認していないものがあります。部屋の写真は沖縄の宿らしくないものもあるので、実際の宿で使うなら、部屋・朝ごはん・外観は実物を撮るのがいちばんです。同じ写真を2か所で使っているもの(hero-2 と day-3、hero-3 と spot-3、about-2 と day-1、food-1 と day-5)もあります。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。沖縄本島北部(本部町)。明るい自然光、エメラルドグリーンの海、フクギや南国の植物。人物はすべて日本人。ロゴ・文字・看板は入れない。
**English**: Photorealistic photo in Motobu, northern Okinawa. Natural light, emerald-green sea, fukugi trees and tropical plants. All people are Japanese. No logos, no text, no signage.

## トップ(横長 16:9、1920×1080。中央に文字が重なります)
- `hero-1.jpg`: A calm white-sand beach with clear turquoise water and a long bridge in the distance.
- `hero-2.jpg`: A small wooden pier at sunset, a Japanese couple sitting at the end.
- `hero-3.jpg`: A path through a fukugi tree-lined village leading to the sea.
- `hero-4.jpg`: A quiet cove with turquoise water surrounded by rocks.

## 宿について(縦 3:4)
- `about-1.jpg`: A renovated old Okinawan house room with tatami, an engawa veranda and the sea visible through the open doors.
- `about-2.jpg`: The red-tiled roof Okinawan guesthouse with shisa on the roof, garden with hibiscus.

## 島での一日(縦 4:5)
- `day-1.jpg`: A glass of iced jasmine tea on a wooden table at a guesthouse reception.
- `day-2.jpg`: A Japanese family walking on a calm beach in the afternoon.
- `day-3.jpg`: Sunset over the sea seen from a small pier.
- `day-4.jpg`: The Milky Way above a dark garden with a hammock.
- `day-5.jpg`: An Okinawan breakfast (yushi tofu, island vegetables, jushi rice) on a tray on the engawa.

## お部屋(横 4:3)
- `room-a1.jpg` / `room-a2.jpg`: Tatami room with futons, sea view from the veranda (2 angles).
- `room-b1.jpg` / `room-b2.jpg`: Simple twin room with wooden beds, window facing a tropical garden.
- `room-c1.jpg` / `room-c2.jpg`: A detached cottage living room and its small kitchen.

## 朝ごはん
- `food-1.jpg`(横 4:3): Okinawan home-style breakfast on a wooden table, top-down.
- `food-2.jpg`(正方形): A bowl of yushi tofu soup.

## まわりの楽しみ(縦 3:4)
- `spot-1.jpg`〜`spot-4.jpg`: The beach in front / stand-up paddleboarding / a forest path / a starry sky.
