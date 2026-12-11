# 旬彩 こよみ 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダの `images/` に下のファイル名で写真を入れると、お店のページ・予約画面の両方で自動でそちらに切り替わります。

## 使い方
1. 「共通の指定」と各画像のプロンプトをつなげて GPT Image に入れる
2. 比率は各見出しのとおり
3. 書いてあるファイル名で保存し、GitHub で `yoyaku/images/` にアップロード
4. JPG・長辺1920px以下・1枚500KB以下が目安

## 仮の写真の注意点
- 仮の写真には、日本の和食店で撮ったものではない写真が混ざっています。`table.jpg` は CG のように見えるので、早めの差し替えをおすすめします。
- `chef.jpg` はアジア系の料理人の写真ですが、日本人かどうかは確かめられていません。`chef-counter.jpg` は顔が写っていない写真です。
- お客様(日本人の家族・夫婦)や女将の写真は、まだ入っていません。下の「追加するとよい写真」を作ったら、場所をご相談ください。
- 実際のお店に納品するときは、料理・店内・料理人は必ずそのお店の実物の写真に替えてください。

## 共通の指定(毎回、先頭に付ける)
**日本語**: 写真のようにリアルな画像。沖縄・那覇にある落ち着いた和食店。白木・漆・和紙・石。夕方から夜の、あたたかく暗めの光。人物はすべて日本人。ロゴ・看板・文字は入れない。
**English**: Photorealistic photo of a calm, refined Japanese restaurant in Naha, Okinawa. Hinoki wood, lacquer, washi paper and stone. Warm, dim evening light. All people are Japanese. No logos, no signs, no readable text.

## トップの全面写真(横長 16:9、1920×1080)
左側に文字が重なるので、左側は暗めに。
- `exterior.jpg`: The entrance of a small Japanese restaurant on a quiet alley at dusk, a plain indigo noren curtain with no text, warm light from inside, a stone path.
- `chef-counter.jpg`: A Japanese chef in a white coat behind a long hinoki counter, seen from the guest side, face slightly turned away, knives and a cutting board.
- `noren.jpg`: Close-up of a plain dark noren curtain at the restaurant entrance at night, warm light leaking through, no text.

## 一夜の流れ(横長 16:9、1920×1080)
右側に文字が重なります(スマホでは下側)。
- `sake.jpg`: Two small ceramic sake cups and a tokkuri on the hinoki counter, a small appetizer dish beside them.
- `chef.jpg`: A Japanese chef's hands slicing fresh sashimi on a wooden board, close-up, face not needed.
- `tempura.jpg`: Freshly fried vegetable and shrimp tempura on washi paper on a small plate, steam visible.
- `shime.jpg`: A donabe clay pot of steamed rice with a bowl of miso soup and pickles on a wooden tray.

## お料理(縦 3:4)
- `course-koyomi.jpg`: A refined seasonal sashimi plate on a dark ceramic dish, kaiseki style, top-down at an angle.
- `course-irodori.jpg`: A lacquer tray with a small assortment of sashimi and side dishes, kaiseki style.
- `dessert.jpg`: Japanese wagashi sweets on a black lacquer plate with a cup of matcha.
- `lunch.jpg`: A Japanese lunch set on a tray: grilled fish, two small side dishes, rice, miso soup and pickles.

## お席
- `counter.jpg`(横 4:3): An empty long hinoki counter with eight seats, simple, minimal, warm lighting.
- `room.jpg`(横 4:3): A private tatami room with a low table and sunken seating, shoji screens open to a small garden.
- `table.jpg`(横 4:3): A calm table seating area for four with wooden chairs and soft pendant lights.

## 追加するとよい写真(いまはページに入っていません)
- `guests-couple.jpg`(横 16:9): A Japanese couple in their 30s smiling at the counter, celebrating an anniversary, a small dessert in front of them.
- `guests-family.jpg`(横 16:9): A Japanese family of three generations eating in the private tatami room, warm atmosphere.
- `okami.jpg`(縦 4:5): A Japanese woman in her 50s wearing a simple kimono, greeting guests at the entrance, gentle smile.
