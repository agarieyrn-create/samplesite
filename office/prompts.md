# みなとオフィスサポート 画像の差し替え用プロンプト(GPT Image)

いまは仮の写真として、Unsplash(商用利用可・クレジット不要)の写真をページ上で読み込んでいます。
このフォルダに `images/` を作り、下のファイル名で写真を入れると、自動でそちらに切り替わります。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名で保存し、GitHub で `office/images/` にアップロードする
4. JPG で、長辺1920px以下・1枚500KB以下にすると表示が速くなります

仮の写真は数が限られているため、同じ写真を2か所で使っているものがあります(hero-2 と team、flow-1 と recruit)。また、人物が写る写真には日本人に見えないものがあります。人物の写真(hero-2、flow-1、case-2、case-3、team、recruit)から優先して差し替えてください。

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。沖縄・那覇の社員30名ほどの会社。清潔で明るいオフィス、白い壁と明るい木目、ネイビーとティールの差し色。自然光。人物はすべて日本人で、ビジネスカジュアル(沖縄なのでかりゆしウェアの人がいてもよい)。文字・ロゴ・看板は入れない。

**English**: Photorealistic photo. A mid-sized Japanese company of about 30 employees in Naha, Okinawa. Clean, bright office with white walls and light wood, navy and teal accents, natural daylight. All people are Japanese, in business casual (some may wear kariyushi shirts). Shot on a full-frame camera, 35mm lens. No text, no logos, no signage.

## トップの自動切り替え写真(横長 16:9、1920×1080)
左側に文字が重なるので、主役は右寄りに置いてください。
- `hero-1.jpg`: A bright, modern open office with large windows and plants, empty desks, morning light, subject on the right.
- `hero-2.jpg`: Two Japanese staff members in a meeting with a client, reviewing an office layout drawing on the table.
- `hero-3.jpg`: A Japanese IT support technician setting up a laptop and network equipment at a client's desk.
- `hero-4.jpg`: A small glass-walled meeting room with a monitor, Japanese employees having an online meeting.
- `hero-5.jpg`: A newly renovated spacious office with neat rows of desks, Japanese employees working.

## 事業内容(横長 4:3、1200×900)
- `svc-1.jpg` 複合機・ビジネスフォン: A Japanese technician explaining the touch panel of a multifunction printer to an office worker.
- `svc-2.jpg` ネットワーク・PC保守: Hands of a Japanese engineer connecting LAN cables to a network switch in an office rack.
- `svc-3.jpg` レイアウト・内装: A Japanese designer and client looking at an office floor plan and fabric samples on a table.
- `svc-4.jpg` オフィス移転: Japanese movers carrying cardboard boxes into an empty, bright new office.

## オフィス移転の流れ(横長 16:9、1920×1080、主役は右寄り)
- `flow-1.jpg` ご相談: A Japanese sales representative listening to a client and taking notes in a meeting room.
- `flow-2.jpg` 現地調査: An empty new office space with concrete floor and large windows, a Japanese staff member measuring with a tape measure.
- `flow-3.jpg` 工事・準備: Interior construction in progress in an office, workers installing desks and floor wiring.
- `flow-4.jpg` 稼働: The finished office on a Monday morning, Japanese employees starting work, bright and calm.

## 導入事例(横長 3:2、1536×1024)
- `case-1.jpg`: A small architecture office with large monitors and a wide-format printer.
- `case-2.jpg`: Japanese care-facility office staff answering phones at a reception desk, smiling.
- `case-3.jpg`: A Japanese real-estate agent holding an online meeting on a laptop in a bright office.

## 会社案内・採用
- `team.jpg`(4:3): Japanese employees of the company standing together in their office, relaxed and smiling.
- `office.jpg`(正方形): Exterior of a four-story white office building in Naha on a sunny day.
- `recruit.jpg`(4:3): A young Japanese employee and a senior colleague talking cheerfully next to a company car.
