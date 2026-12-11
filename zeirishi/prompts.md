# 汐見税理士事務所 画像の差し替え用プロンプト(GPT Image)

このフォルダの `images/` にある画像を、同じファイル名で上書きすると、サイトの写真が差し替わります。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(日本語・英語どちらでも可。英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名(例: `hero.jpg`)で保存し、`images/` の同名ファイルに上書きする
4. JPG で、長辺1600px以下・1枚500KB以下にすると表示が速くなります(PNGで出た場合はJPGに変換)

## 今の写真と、先に替えたい写真
- サイトは写真が `images/` に無いとき、その枠を自動で隠します。`entrance.jpg`(事務所の入口)は**まだ置いていません**。生成して置くと「事務所のご案内」に表示されます。
- 今入っている写真は仮のものです。人物写真はストックフォト風で、同じモデルが複数の写真に出ています(`case-1` `online` `target-sole`)。この3枚と、白背景の `representative.jpg` を先に替えると、別々のお客様に見えるようになります。
- 1枚の写真はページの1か所だけで使っています。同じ写真を2つのファイル名で置かないでください。
- 動きとの関係:
  - トップの自動切り替え(縦長の枠): `hero.jpg` → `office.jpg` → `seminar.jpg`
  - 「顧問先の1か月」のスクロール演出(画面いっぱいに表示、左側に文字が重なる): `fee.jpg` → `staff.jpg` → `online.jpg`

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。那覇の落ち着いた税理士事務所。白い壁、ウォールナットの木、紺色のアクセント。窓からの自然光、少し落ち着いた上品な色味。人物はすべて日本人。文字・ロゴは入れない(書類の文字は読めないようにぼかす)。

**English**: Photorealistic editorial photo. A calm, refined accounting office in Naha, Japan. White walls, walnut wood, navy accents, natural window light, slightly muted elegant color grading, 50mm lens, shallow depth of field. All people are Japanese. No readable text, no logos.

## 画像ごとのプロンプト

### `hero.jpg` — トップの縦長写真
- 比率: 縦長 2:3(1024×1536)
- 日本語: 打ち合わせテーブルで、40代の日本人女性税理士(紺のジャケット)が、30代の日本人男性経営者に資料を見せながら話している。二人とも穏やかな表情。
- English: At a meeting table, a Japanese female tax accountant in her 40s wearing a navy jacket shows documents to a Japanese male business owner in his 30s; both look relaxed.

### `office.jpg` — 執務スペース
- 比率: 横長 3:2(1536×1024)
- 日本語: 大きな窓のある明るい事務所。木のデスクが並び、日本人のスタッフ数人がパソコンで作業している。奥に観葉植物。
- English: A bright office with large windows, rows of wooden desks, several Japanese staff working on computers, plants in the background.

### `entrance.jpg` — 事務所の入口
- 比率: 横長 3:2(1536×1024)
- 日本語: ビルの5階にある事務所の入口。ガラスの扉、木の壁、小さな受付台と花。文字は入れない。
- English: Entrance of an office on the 5th floor: glass door, wood wall, a small reception table with flowers. No text.

### `seminar.jpg` — セミナールーム
- 比率: 横長 3:2(1536×1024)
- 日本語: 12席ほどの小さなセミナールーム。白いテーブル、正面にモニター、窓から街の景色。人はいない。
- English: A small seminar room with about 12 seats, white tables, a monitor at the front, city view through the window, no people.

### `staff.jpg` — スタッフ
- 比率: 横長 3:2(1536×1024)
- 日本語: 日本人のスタッフ2人(30代の男性と20代の女性)が、デスクで書類を一緒に確認している。
- English: Two Japanese staff (a man in his 30s and a woman in her 20s) review documents together at a desk.

### `representative.jpg` — 代表の写真
- 比率: 縦長 2:3(1024×1536)
- 日本語: 40代の日本人女性税理士。紺のジャケット、白いブラウス、穏やかな笑顔、事務所の本棚を背景に上半身。
- English: Portrait of a Japanese female tax accountant in her 40s, navy jacket, white blouse, calm smile, upper body, office bookshelf softly blurred behind.

### `target-startup.jpg` — 開業する方
- 比率: 横長 3:2(1536×1024)
- 日本語: 20代後半の日本人女性が、開業準備のためにカフェのような明るい部屋でノートパソコンと書類に向かっている。
- English: A Japanese woman in her late 20s prepares to start her business, working on a laptop with papers in a bright café-like room.

### `target-sole.jpg` — 個人事業主の方
- 比率: 横長 3:2(1536×1024)
- 日本語: 30代の日本人男性(カジュアルな服装)が、自宅の仕事机でノートパソコンを見ながら考えている。
- English: A Japanese man in his 30s in casual clothes thinks while looking at a laptop at his home desk.

### `target-company.jpg` — 会社の経営者
- 比率: 横長 3:2(1536×1024)
- 日本語: 会議室で、日本人の経営者2人と税理士が資料を囲んでいる。手元と資料が中心の構図。
- English: In a meeting room, two Japanese executives and a tax accountant gather around documents; composition focused on hands and papers.

### `case-1.jpg` — 事例1 Webデザイナー
- 比率: 横長 3:2(1536×1024)
- 日本語: 30代の日本人男性Webデザイナーが、オンライン面談で説明を聞いて納得した表情をしている。
- English: A Japanese male web designer in his 30s nods with an understanding expression during an online meeting.

### `case-2.jpg` — 事例2 飲食店
- 比率: 横長 3:2(1536×1024)
- 日本語: 沖縄の小さな飲食店の閉店後のカウンターで、日本人の店主がスマホでレシートを撮影している。
- English: After closing at a small Okinawan restaurant counter, a Japanese owner photographs receipts with a smartphone.

### `case-3.jpg` — 事例3 建設業
- 比率: 横長 3:2(1536×1024)
- 日本語: 建設会社の事務所で、50代の日本人男性社長と女性税理士が資金繰り表を見ている。窓の外に重機。
- English: In a construction company office, a Japanese male president in his 50s and a female tax accountant look at a cash-flow sheet; heavy machinery visible outside the window.

### `online.jpg` — オンライン面談
- 比率: 横長 3:2(1536×1024)
- 日本語: 自宅で、日本人の女性がノートパソコンの画面越しに税理士と話している。画面の中の人物はぼかす。
- English: At home, a Japanese woman talks with her tax accountant over a laptop video call; the person on the screen is softly blurred.

### `fee.jpg` — 料金
- 比率: 横長 3:2(1536×1024)
- 日本語: 木の机の上に電卓、万年筆、書類、ノートパソコン。上から少し斜めに見下ろす構図。文字は読めないように。
- English: Calculator, fountain pen, documents and a laptop on a wooden desk, shot from a slightly high angle. Text not readable.
