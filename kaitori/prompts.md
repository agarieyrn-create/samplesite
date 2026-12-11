# かるがる回収便 画像の差し替え用プロンプト(GPT Image)

このフォルダの `images/` にある画像を、同じファイル名で上書きすると、サイトの写真が差し替わります。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(日本語・英語どちらでも可。英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名(例: `hero.jpg`)で保存し、`images/` の同名ファイルに上書きする
4. JPG で、長辺1600px以下・1枚500KB以下にすると表示が速くなります(PNGで出た場合はJPGに変換)

## 今の写真と、先に替えたい写真
- サイトは写真が `images/` に無いとき、その枠を自動で隠します。`truck-15t.jpg` と `truck-2t.jpg`(料金表のトラック写真)は**まだ置いていません**。置くまではトラックのイラストだけが出ます。生成して置くと料金表に写真が出ます。
- 今入っている写真は仮のものです。ビフォーアフターは作業前と作業後で**別の部屋の写真**なので、同じ部屋・同じ角度で作り直すのがいちばん効果的です(`before-1`と`after-1`、`before-3`と`after-3`)。白背景の `staff.jpg` も先に替えたい1枚です。
- 1枚の写真はページの1か所だけで使っています。同じ写真を2つのファイル名で置かないでください。
- 動きとの関係:
  - トップの自動切り替え(画面いっぱい、左側に文字が重なる): `hero.jpg` → `worry-sodai.jpg` → `cleaning.jpg`
  - ビフォーアフターのつまみ: `before-1`/`after-1` と `before-3`/`after-3`。2枚は同じ比率・同じ角度で
  - 「回収当日の流れ」のスクロール演出(画面いっぱい): `before-2.jpg` → `truck.jpg` → `window.jpg` → `after-2.jpg`

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。沖縄の住宅街と家の中。明るい日中の光、くっきりした色。スタッフは日本人で、黄色いポロシャツと黒いキャップの制服(ロゴなし)。文字・ロゴ・ナンバープレートは入れない。

**English**: Photorealistic photo. Residential Okinawa, Japan. Bright daylight, clear and vivid colors. Staff are Japanese and wear a uniform of a yellow polo shirt and black cap with no logo. No text, no logos, no license plates.

## 画像ごとのプロンプト

### `hero.jpg` — トップの大きな写真
- 比率: 横長 3:2(1536×1024)
- 日本語: 沖縄の住宅の前で、黄色い制服の日本人スタッフ2人が、白い1.5tトラックにソファを積み込んでいる。笑顔、躍動感。
- English: In front of an Okinawan house, two Japanese staff in yellow uniforms load a sofa onto a white 1.5-ton truck, smiling and energetic.

### `truck.jpg` — 軽トラプラン
- 比率: 横長 3:2(1536×1024)
- 日本語: 白い軽トラックの荷台に、家具や段ボールがきれいに積まれている。住宅街。
- English: A white Japanese kei truck with furniture and boxes neatly loaded on the bed, in a residential street.

### `truck-15t.jpg` — 1.5tプラン
- 比率: 横長 3:2(1536×1024)
- 日本語: 白い1.5tの平ボディトラックに荷物が積まれている。横から見た構図。
- English: A white 1.5-ton flatbed truck loaded with household items, side view.

### `truck-2t.jpg` — 2tプラン
- 比率: 横長 3:2(1536×1024)
- 日本語: 白い2tトラック(箱型でもよい)が家の前に止まり、スタッフが荷物を運び込んでいる。
- English: A white 2-ton truck parked in front of a house while staff carry items into it.

### `before-1.jpg` — 事例1 作業前
- 比率: 横長 3:2(1536×1024)
- 日本語: マンションのリビング(2LDK)。家具、段ボール、衣類、袋が床いっぱいに散らかっている。
- English: A cluttered apartment living room: furniture, cardboard boxes, clothes and bags covering the floor.

### `after-1.jpg` — 事例1 作業後
- 比率: 横長 3:2(1536×1024)
- 日本語: before-1と同じリビングを同じ角度から。物がなくなり、床がきれいに見えている。
- English: The exact same living room from the same angle as before-1, now completely empty and clean.

### `before-2.jpg` — 事例2 作業前
- 比率: 横長 3:2(1536×1024)
- 日本語: 沖縄の古い戸建ての和室。押し入れや畳の上に、古い家具、布団、段ボールが積まれている。
- English: A tatami room in an old Okinawan house, old furniture, futons and boxes piled up.

### `after-2.jpg` — 事例2 作業後
- 比率: 横長 3:2(1536×1024)
- 日本語: before-2と同じ和室を同じ角度から。物がなくなり、畳と障子がきれいに見える。
- English: The exact same tatami room from the same angle as before-2, now empty with clean tatami and shoji.

### `before-3.jpg` — 事例3 作業前
- 比率: 横長 3:2(1536×1024)
- 日本語: アパートの1Kの部屋。冷蔵庫、洗濯機、ベッドが残され、ごみ袋がある。
- English: A small studio apartment with a fridge, washing machine, bed and garbage bags left behind.

### `after-3.jpg` — 事例3 作業後
- 比率: 横長 3:2(1536×1024)
- 日本語: before-3と同じ部屋を同じ角度から。空っぽで、フローリングに日が差している。
- English: The exact same studio from the same angle as before-3, empty with sunlight on the wooden floor.

### `worry-closet.jpg` — お悩み クローゼット
- 比率: 正方形 1:1(1024×1024)
- 日本語: 服があふれて扉が閉まらないクローゼット。
- English: An overflowing closet stuffed with clothes, doors unable to close.

### `worry-papers.jpg` — お悩み 雑誌・書類
- 比率: 正方形 1:1(1024×1024)
- 日本語: 部屋の隅に積み上がった雑誌、新聞、書類の束。
- English: Stacks of magazines, newspapers and papers piled in the corner of a room.

### `worry-moving.jpg` — お悩み 引っ越し
- 比率: 正方形 1:1(1024×1024)
- 日本語: 引っ越しの段ボールと、運べずに残った大きな食器棚。
- English: Moving boxes and a large cupboard left behind after moving.

### `worry-jikka.jpg` — お悩み 実家
- 比率: 正方形 1:1(1024×1024)
- 日本語: 実家の和室に家具や荷物が残っている。窓から夕方の光。
- English: Furniture and belongings left in a tatami room of a parents' home, late afternoon light.

### `worry-sodai.jpg` — お悩み 粗大ごみ
- 比率: 正方形 1:1(1024×1024)
- 日本語: 家の前に置かれた古いマットレス、椅子、自転車。
- English: An old mattress, chairs and a bicycle left in front of a house.

### `staff.jpg` — スタッフ
- 比率: 横長 3:2(1536×1024)
- 日本語: 黄色い制服の日本人スタッフ4人(20〜40代、男性3人と女性1人)が、トラックの前で並んで笑っている。
- English: Four Japanese staff (three men and one woman, 20s to 40s) in yellow uniforms standing and smiling in front of a truck.

### `cleaning.jpg` — 作業後の掃除
- 比率: 横長 3:2(1536×1024)
- 日本語: 空いた部屋で、黄色い制服のスタッフがフローリングに掃除機をかけている。
- English: In an emptied room, a staff member in a yellow uniform vacuums the wooden floor.

### `window.jpg` — 作業後の拭き掃除
- 比率: 横長 3:2(1536×1024)
- 日本語: スタッフが窓のサッシを雑巾で拭いている手元。明るい光。
- English: Close-up of a staff member's hands wiping a window frame with a cloth, bright light.
