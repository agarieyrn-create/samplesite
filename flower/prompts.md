# ことりフラワー 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `flower/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

仮の写真には、日本人に見えない人物(about、story-3、lesson)や、海外の店先(story-2、exterior)が入っています。同じ写真を2か所で使っているもの(hero-4 と story-1、strip と scene の一部)もあります。人物と店先の写真から優先して差し替えてください。実際のお店なら、花束と店内は実物を撮るのがいちばんです。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。パステルカラー(淡いピンク・ラベンダー・ミント・クリーム)。やわらかい自然光。人物はすべて日本人。ロゴ・文字・看板は入れない。
**English**: Photorealistic photo, soft pastel palette (pale pink, lavender, mint, cream), soft natural daylight, shallow depth of field. All people are Japanese. No logos, no text, no signage.

## トップの丸い枠の写真(正方形 1:1、1200×1200)
- `hero-1.jpg`: A bouquet of pale pink roses and lisianthus wrapped in blush-pink paper with a satin ribbon, held in hands, plain cream background.
- `hero-2.jpg`: Buckets of pink and white flowers lined up in front of a small Japanese flower shop in the morning.
- `hero-3.jpg`: Close-up of pink and white garden roses with baby's breath.
- `hero-4.jpg`: Pastel tulips (pink, cream, lilac) in zinc buckets on a wooden shelf.
- `hero-5.jpg`: Inside a small, bright flower shop with wooden shelves full of pastel flowers.

## 流れる帯(横長 4:3、各 800×600)
- `strip-1.jpg`〜`strip-7.jpg`: Small pastel bouquets, each different (sweet peas / ranunculus / tulips / roses / hydrangea / anemones / mimosa), on a cream table.

## お店について
- `about.jpg`(縦 4:5): A Japanese woman florist in her 30s wearing a linen apron, arranging flowers at a wooden counter in her small shop, smiling naturally.
- `about-sub.jpg`(正方形): A small round bouquet of pink roses, top view.

## 花束ができるまで(縦 4:5、1000×1250)
- `story-1.jpg`: Early morning at a Japanese flower market, boxes of fresh pastel flowers.
- `story-2.jpg`: Freshly trimmed flowers in water buckets in a shop backroom, morning light.
- `story-3.jpg`: Hands of a Japanese florist tying a bouquet, close-up.
- `story-4.jpg`: A finished bouquet wrapped in pale pink paper being handed over the counter.

## シーンで選ぶ(正方形 1:1)
- `scene-1.jpg`: A pink birthday bouquet with a small blank message card.
- `scene-2.jpg`: A large farewell bouquet in white, yellow and pink.
- `scene-3.jpg`: A small bunch of pink flowers in a glass vase on a kitchen table.
- `scene-4.jpg`: A flower arrangement in a woven basket with roses and hydrangea, for a shop opening.
- `scene-5.jpg`: A white and pale blue bridal bouquet.
- `scene-6.jpg`: A bouquet in grey paper ready for delivery, in a paper bag.

## その他
- `subscription.jpg`(横 4:3): Seasonal flowers in a small vase on a dining table, morning sunlight.
- `lesson.jpg`(横 4:3): Four Japanese women making small bouquets together at a workshop table.
- `exterior.jpg`(横 3:2): The front of a small, white, cozy flower shop in an Okinawa residential area, flowers displayed outside.
