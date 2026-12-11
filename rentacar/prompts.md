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
下側に文字が重なるので、空や海を上半分に入れてください。
- `hero-1.jpg`: A long bridge over turquoise sea leading to a small island, a white compact car driving on it, seen from a beach.
- `hero-2.jpg`: A straight coastal road with the ocean on one side, a white rental car driving away, summer afternoon.
- `hero-3.jpg`: A small cove with clear turquoise water and rocky cliffs in northern Okinawa.
- `hero-4.jpg`: A rural road between sugarcane fields with the ocean in the distance.
- `hero-5.jpg`: A road lined with palm trees and fukugi trees, dappled sunlight.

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
