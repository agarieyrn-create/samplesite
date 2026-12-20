# 海辺のドッグカフェ しおさんぽ:写真とコマ送りの差し替え

店名・住所・電話番号・料金はすべて架空です。

## 1. トップのコマ送り(子犬が走り続ける部分)

### しくみ
- `frames/f000.webp` 〜 `frames/f035.webp` の36枚を、1秒に30枚の速さで canvas に順番に描き、最後の1枚の次は最初に戻ってくり返します(1周1.2秒)。合計約1.6MB。
- 36枚は、子犬の足の運びがちょうど1周する長さです。最初の12枚は、1周後の同じ姿勢のコマと重ねて少しずつ入れ替えてあり、最後から最初へ戻るところで子犬の姿勢と位置がそろいます。
- 背景の岩は撮影中にカメラが進んでいるため、つなぎ目の0.4秒ほどで前後の岩がうっすら入れ替わります(子犬の形は重ならないように合わせています)。
- 画面の外に出たとき、ほかのタブを見ているとき、「一時停止」を押したときは止まります。動きを減らす設定の端末では、止めた1枚(`frames/poster.jpg`)を見せます。
- 速さは `index.html` の `FPS=30` で変えられます(素材はスローモーションなので、24で元の速さ、36でやや速め)。

### 素材
- 動画: 「Side View of a Black Dog Running by the Sea」Kmeel.com Videos(Pexels)
  https://www.pexels.com/video/side-view-of-a-black-dog-running-by-the-sea-11967567/
- ライセンス: Pexels License(商用利用可・クレジット表記は不要・加工可。素材をそのまま再配布・販売するのは不可、映っている人や物が商品を推薦しているように見せるのは不可)。確認日 2026-12-20。
- 使った範囲: 冒頭0〜2秒(24fpsの48コマ)から、足の運び1周分の36コマを作りました。

### 別の動画に替えるとき
1. 商用利用できる動画を用意する(Pexels・Pixabay など。必ず各サイトのライセンスを確認)。
   - 向いている動画: 走る・羽ばたく・泳ぐなど同じ動きをくり返す映像、カメラが動物と一緒に動く横からの映像、背景がすっきりしている。
2. 動きが1周する長さ(同じ姿勢に戻るまで)を探し、その区間をコマに切り出す(例: ffmpeg で `-vf "fps=24,scale=960:-2"`、WebP 品質65〜70)。
3. 最初と最後の姿勢が少しずれる場合は、最後の数コマを最初のコマへ重ねて少しずつ入れ替えると、つなぎ目が目立ちません。
4. 枚数を変えたら `const N=36` を同じ数に、動物の位置が違う場合は `fx=.70`(横の位置)と、スマホで必ず入れる幅 `iw*.56` を調整する。
5. 1枚目を `frames/poster.jpg`(JPG・横960px)として保存する。

### 目安
- 合計2MB以内に収める(横960px・品質65〜70で1枚40〜50KB)。
- 動画ファイル(MP4)をそのまま `<video autoplay muted loop playsinline>` で流す方法もあります。ファイルは1本で軽く(同じ内容なら数百KB)手軽ですが、ループのつなぎ目で一瞬止まる端末があり、低電力モードのiPhoneでは自動再生されないことがあります。この見本は、つなぎ目を確実にそろえるため画像を切り替える方式にしています。

## 2. ページ内の写真

### 差し替え方
- `images/` に、下の表と同じファイル名で写真を入れるだけで差し替わります(JPG・長辺1920px以下・500KB以下)。
- 今は仮の写真としてPexelsの写真を直接読み込んでいます(Pexels License・商用利用可)。
- 実際のお店に渡すときは、外観・席・メニュー・わんこの写真は、お店の実物に替えてください。

### 仮写真の注意点
- `birthday.jpg`: 犬がかぶっている飾りに英語の文字があります。
- `seat-terrace.jpg`: 後ろに人の脚が少し写っています(顔は写っていません)。
- `entrance.jpg`: 玄関マットに「HOME」の文字があります。先に替えたい写真です。
- 人物の顔が写った写真は使っていません。人物を入れるときは日本人のモデル写真にしてください。

### 写真の一覧と生成プロンプト(GPT Image など)
共通の指定: 沖縄の海沿いにある明るい木のドッグカフェ、自然光、やわらかい色、写真風、文字やロゴは入れない / bright wooden dog-friendly cafe by the sea in Okinawa, natural light, soft colors, photorealistic, no text or logos

| ファイル名 | 比率 | 内容 | プロンプト |
|---|---|---|---|
| entrance.jpg | 3:4 | 入口 | 白い板張りの壁と赤い木の扉のカフェの入口、足洗い場とリード用フック、入口で寝そべる柴犬 / cafe entrance with white wooden walls and a red door, dog foot-wash station, shiba inu lying at the doorway |
| view.jpg | 4:3 | 海が見える席 | 窓の外に青い海が見えるカウンター席、木の椅子 / counter seats facing the blue ocean through large windows |
| deck.jpg | 4:3 | テラス | 屋根つきの木のデッキのテラス席、ヤシの木と海 / covered wooden deck terrace with palm trees and sea |
| seat-terrace.jpg | 4:3 | テラス席 | テラスのテーブルの横で伏せるゴールデンレトリバー / golden retriever lying beside a terrace table |
| seat-counter.jpg | 4:3 | パラソル席 | 白いパラソルのある屋外のテーブル席 / outdoor tables under white parasols |
| seat-inside.jpg | 4:3 | 店内席 | すべりにくい木の床でくつろぐ小型犬、店内 / small dog relaxing on a wooden cafe floor |
| menu-iced.jpg | 1:1 | アイスラテ | 木のテーブルの上のアイスカフェラテ / iced latte on a wooden table |
| menu-latte.jpg | 1:1 | カフェラテ | ラテアートのカフェラテ2杯 / two cups of latte with latte art |
| menu-dogbowl.jpg | 1:1 | わんこごはん | 白い器に入ったささみと野菜のわんこごはん / dog meal with chicken and vegetables in a white bowl |
| menu-cookie.jpg | 1:1 | クッキー | 骨の形の手づくりわんこクッキー / homemade bone-shaped dog cookies |
| birthday.jpg | 4:3 | 誕生日プラン | わんこ用ケーキの前でお祝いされる犬、風船、文字なし / dog celebrating with a dog cake and balloons, no text |
| walk-morning.jpg | 3:2 | 朝の散歩 | 朝の浜辺に立つ犬、やわらかい光 / dog standing on a beach in soft morning light |
| walk-evening.jpg | 3:2 | 夕方の散歩 | 夕日の浜辺を走る犬 / dog running on a beach at sunset |
| rule.jpg | 4:5 | ご利用ルール | こちらを見上げる小型犬、明るい背景 / small dog looking up, bright background |

### 仮写真の出典(Pexels の写真ID)
entrance 16664939 / view 18946629 / deck 6567347 / seat-terrace 15175097 / seat-counter 10114820 / seat-inside 21782909 / menu-iced 40461783 / menu-latte 12670701 / menu-dogbowl 8434637 / menu-cookie 13419673 / birthday 26866239 / walk-morning 24860710 / walk-evening 1509237 / rule 24014245
