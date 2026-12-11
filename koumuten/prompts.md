# なんじょう工務店 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `koumuten/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

仮の写真は、Unsplash の説明文をもとに選んでいて、まだ目で確認していないものがあります。また、本土や海外の家も混ざっています。**工務店のサイトは、施工事例が「本当にその会社が建てた家」であることが大切です。** 実際に使うときは、施工事例(works)・ビフォーアフター(before/after)・職人(crew)は必ず自社の写真にしてください。生成した画像を施工事例として載せるのは避けてください。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。沖縄の木造住宅。深い軒、明るい木の床と梁、白い壁。人物はすべて日本人。ロゴ・文字は入れない。
**English**: Photorealistic photo of a wooden house in Okinawa. Deep eaves, light wood floors and beams, white walls. All people are Japanese. No logos, no text.

## トップ(横長 16:9、1920×1080。左下に文字が重なります)
- `hero-1.jpg`: A one-story wooden house with deep eaves and a grey tiled roof, green lawn, blue sky.
- `hero-2.jpg`: A living room with exposed wooden beams and a large window.
- `hero-3.jpg`: A wooden engawa veranda facing a small tropical garden.
- `hero-4.jpg`: A small wooden house with a lawn and a family's bicycles.
- `hero-5.jpg`: A custom-made wooden kitchen with an island counter.

## 大切にしていること(縦 4:5)
- `value-1.jpg`: A Japanese carpenter's hands marking a wooden beam with an ink line.
- `value-2.jpg`: Wind blowing curtains through open windows in a wooden house.
- `value-3.jpg`: A carpenter checking a house with the owner family.

## 家ができるまで(横 4:3)
- `build-1.jpg`: House plans and a small wooden model on a meeting table.
- `build-2.jpg`: A carpenter cutting joints into a wooden pillar in a workshop.
- `build-3.jpg`: Concrete foundation and the first wooden pillars on a building site.
- `build-4.jpg`: The wooden frame and roof structure of a house on raising day.
- `build-5.jpg`: A finished empty room with wooden floor and sliding glass doors.

## 職人
- `crew-1.jpg`(縦 3:4): A Japanese carpenter in his 40s planing a board in a workshop.
- `crew-2.jpg`(正方形): Japanese carpentry tools (saw, chisel, plane) on a wooden bench.

## 施工事例・ビフォーアフター
自社の写真を使ってください(works-1〜6 は横 4:3、before / after は横 16:9 で同じ角度から)。
