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

## トップの自動切り替え写真(横長 16:9、1920×1080)
ドライブで行ける場所の違いが分かるように、7枚を6秒ずつ切り替えています。右下に「01 / 07」と場所の名前・ひとことが出ます。
下側に文字が重なるので、空や海を上半分に入れてください。人物を入れるなら日本人で。

| 順番 | ファイル | 場所 | いまの写真 |
|---|---|---|---|
| 1 | `hero-1.jpg` | 海を渡る橋 | AI生成 |
| 2 | `hero-2.jpg` | 海沿いの一本道 | AI生成 |
| 3 | `hero-6.jpg` | 白い砂浜のビーチ | ぱくたそ(撮影 tkcymd) |
| 4 | `hero-7.jpg` | 高台からの眺め(展望台) | ぱくたそ(撮影 tkcymd) |
| 5 | `hero-8.jpg` | 赤瓦の集落 | ぱくたそ(撮影 x-urara-x、竹富島) |
| 6 | `hero-4.jpg` | 畑の向こうに海が見える道 | AI生成 |
| 7 | `hero-5.jpg` | 木々に囲まれた道(やんばる) | AI生成 |

ぱくたその写真は、商用利用可・クレジット表記不要のフリー素材です(2026-12-20 に配布ページで確認)。仮の写真なので、自分で生成した写真やお店で撮った写真に差し替えてかまいません。

- `hero-1.jpg`: A long bridge over turquoise sea leading to a small island, a white compact car driving on it, seen from a beach.
- `hero-2.jpg`: A straight coastal road with the ocean on one side, a white rental car driving away, summer afternoon.
- `hero-6.jpg`: A white sand beach with emerald-green shallow water and a few kayaks on the sand, wide view, big blue sky.
- `hero-7.jpg`: A panoramic view from a hilltop lookout over a wide turquoise bay and a small seaside town, wide blue sky.
- `hero-8.jpg`: A quiet village lane with coral-stone walls and red-tiled Okinawan houses, white sand road, blue sky.
- `hero-4.jpg`: A rural road between sugarcane fields with the ocean in the distance.
- `hero-5.jpg`: A road lined with palm trees and fukugi trees, dappled sunlight.

`hero-3.jpg`(入り江)はいまは使っていません。切り替えに戻すときは index.html の `.hero .sl` を1行増やしてください。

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
