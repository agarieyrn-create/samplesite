# そらいろ内科こどもクリニック 画像の差し替え用プロンプト(GPT Image)

このフォルダの `images/` にある画像を、同じファイル名で上書きすると、サイトの写真が差し替わります。

## 使い方
1. 下の「共通の指定」と、各画像のプロンプトをつなげて GPT Image に入れる(日本語・英語どちらでも可。英語のほうが指示が通りやすいです)
2. サイズは各画像に書いた比率で生成する
3. できた画像を、書いてあるファイル名(例: `hero.jpg`)で保存し、`images/` の同名ファイルに上書きする
4. JPG で、長辺1600px以下・1枚500KB以下にすると表示が速くなります(PNGで出た場合はJPGに変換)

## 今の写真と、先に替えたい写真
- サイトは写真が `images/` に無いとき、その枠を自動で隠します。`exterior.jpg`(外観)と `kids.jpg`(キッズスペース)は**まだ置いていません**。生成して置くと、「アクセス」と「はじめての方へ」に表示されます。
- 今入っている写真は仮のものです。院内の写真(`exam.jpg` `treatment.jpg` `rest.jpg` `isolation.jpg` `waiting.jpg`)はAIで作ったような質感のものがあり、`doctor.jpg` は白背景のスタジオ写真です。この順で替えると見栄えが大きく変わります。
- 1枚の写真はページの1か所だけで使っています。同じ写真を2つのファイル名で置かないでください。
- 文字の入った看板・ポスターが写っている写真は使わないでください。
- 動きとの関係:
  - トップの自動切り替え: `hero.jpg` → `waiting.jpg` → `exam.jpg`(横長、左側に文字が重なるので、人物や主役は右寄りに)
  - 「受診の流れ」のスクロール演出(画面いっぱいに表示): `reception.jpg` → `first-visit.jpg` → `treatment.jpg` → `rest.jpg`(左側に文字が重なる)

## 共通の指定(毎回、先頭に付ける)

**日本語**: 写真のようにリアルな画像。沖縄・那覇の新しい内科小児科クリニック。白い壁、明るい木目、淡い水色のアクセント。窓からのやわらかい自然光。落ち着いた暖かい色味。人物はすべて日本人。文字・ロゴ・看板は入れない。

**English**: Photorealistic photo. A newly built family clinic (internal medicine and pediatrics) in Naha, Okinawa, Japan. White walls, light oak wood, soft pale sky-blue accents, gentle natural daylight from large windows, warm and calm color grading, shot on a full-frame camera, 35mm lens, shallow depth of field. All people are Japanese. No text, no logos, no signage.

## 画像ごとのプロンプト

### `hero.jpg` — トップの大きな写真
- 比率: 横長 3:2(1536×1024)
- 日本語: 明るい待合室。窓際のソファに日本人の母親と3歳くらいの子どもが座り、絵本を見ている。手前は広く空けて奥に人物。
- English: A bright clinic waiting room. A Japanese mother and her 3-year-old child sit on a sofa by the window looking at a picture book, placed off-center in the background with open space in the foreground.

### `exterior.jpg` — 外観
- 比率: 横長 3:2(1536×1024)
- 日本語: 2階建ての白いクリニックの外観。入口の前に駐車場、植栽と小さなヤシの木。青空、昼。看板の文字は入れない。
- English: Exterior of a modern two-story white clinic building in Okinawa, small parking lot in front, tropical plants, clear blue sky, midday. Blank sign without any text.

### `reception.jpg` — 受付
- 比率: 横長 3:2(1536×1024)
- 日本語: 木目の受付カウンター。日本人の女性受付スタッフ(淡い水色の制服)が笑顔で患者を迎えている。
- English: A light-wood reception counter. A smiling Japanese female receptionist in a pale blue uniform greets a patient.

### `waiting.jpg` — 待合室(院内ギャラリーの大きな写真)
- 比率: 横長 3:2(1536×1024)
- 日本語: 人のいない広い待合室。ソファ席、観葉植物、大きな窓、床はやさしいベージュ。
- English: An empty, spacious clinic waiting room with sofa seating, potted plants, large windows and a soft beige floor.

### `kids.jpg` — キッズスペース
- 比率: 正方形 1:1(1024×1024)
- 日本語: 待合室の一角のキッズスペース。やわらかいマット、木のおもちゃ、低い本棚。2歳くらいの日本人の子どもが積み木で遊んでいる。
- English: A kids' corner in a clinic waiting room: soft play mat, wooden toys, low bookshelf. A Japanese toddler plays with wooden blocks.

### `isolation.jpg` — 発熱の方の待合
- 比率: 横長 3:2(1536×1024)
- 日本語: 発熱の患者用の個室の待合。ガラスの仕切り、1人掛けの椅子、換気のための窓。清潔で落ち着いた雰囲気。人はいない。
- English: A separate small waiting room for patients with fever: glass partition, single chairs, a window for ventilation. Clean and calm, no people.

### `exam.jpg` — 診察室
- 比率: 横長 3:2(1536×1024)
- 日本語: 診察室。机とモニター、患者用の丸椅子、診察ベッド。窓からの光。人はいない。
- English: A doctor's examination room with desk and monitor, a round patient stool and an examination bed, daylight from a window, no people.

### `treatment.jpg` — 処置室
- 比率: 横長 3:2(1536×1024)
- 日本語: 処置室。ステンレスのワゴン、処置用ベッド、整理された棚。明るく清潔。
- English: A clean, bright treatment room with a stainless trolley, treatment bed and neatly organized shelves.

### `rest.jpg` — 点滴・休養室
- 比率: 横長 3:2(1536×1024)
- 日本語: 点滴用のリクライニングチェアが2台並ぶ休養室。カーテンで仕切れる。やわらかい光。
- English: A rest room with two reclining chairs for IV drips, separated by curtains, soft light.

### `doctor.jpg` — 院長の写真
- 比率: 縦長 2:3(1024×1536)
- 日本語: 40代の日本人女性医師。白衣、首に聴診器、やさしい笑顔、診察室を背景に上半身。カメラ目線。
- English: Portrait of a Japanese female doctor in her 40s, white coat, stethoscope around her neck, gentle smile, upper body, examination room softly blurred behind her, looking at the camera.

### `dept-internal.jpg` — 内科
- 比率: 横長 3:2(1536×1024)
- 日本語: 日本人の女性医師が、60代の日本人男性患者にモニターを見せながら説明している診察の場面。
- English: A Japanese female doctor explains results on a monitor to a Japanese male patient in his 60s during a consultation.

### `dept-pediatrics.jpg` — 小児科
- 比率: 横長 3:2(1536×1024)
- 日本語: 日本人の女性医師が、母親のひざの上の1歳くらいの赤ちゃんに聴診器をあてている。赤ちゃんは落ち着いている。
- English: A Japanese female doctor gently places a stethoscope on a calm 1-year-old baby sitting on the mother's lap.

### `dept-vaccine.jpg` — 予防接種
- 比率: 横長 3:2(1536×1024)
- 日本語: 日本人の看護師が、小学生の子どもの腕に絆創膏を貼っている。子どもは少し誇らしげ。
- English: A Japanese nurse puts a small bandage on the arm of an elementary school child after a vaccination; the child looks a little proud.

### `dept-checkup.jpg` — 健康診断
- 比率: 横長 3:2(1536×1024)
- 日本語: 健康診断。日本人の看護師が30代の日本人女性の血圧を測っている。
- English: A health checkup: a Japanese nurse measures the blood pressure of a Japanese woman in her 30s.

### `staff.jpg` — スタッフ集合
- 比率: 横長 3:2(1536×1024)
- 日本語: クリニックのスタッフ6人(女性医師1人、看護師3人、受付2人)が待合室に並んだ集合写真。全員日本人、自然な笑顔。
- English: Group photo of six Japanese clinic staff (one female doctor, three nurses, two receptionists) standing in the waiting room, natural smiles.

### `first-visit.jpg` — はじめての方へ
- 比率: 横長 3:2(1536×1024)
- 日本語: 受付で、日本人の受付スタッフが若い母親にタブレットの問診画面の使い方を説明している。
- English: At the reception, a Japanese receptionist shows a young mother how to fill in a medical questionnaire on a tablet.
