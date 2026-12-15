# 金庫演出 絵コンテ たたき台（v3）

全体 約33秒＋発表。動画は金庫の中が見えるところまで（約26秒）、そのあとは three.js。Flow で作るのは3本（A・B・C）、約60クレジット。

v3 の変更: 扉を開けると、中で小さな司会者がはしゃいでいる（ここは three.js）。セリフは Flow、ナレーションと司会者は AI Studio。
v2 の変更: 男性は電話を**自分の工房**で受け、そのあと金庫室へ向かう。女性は**金庫室から**電話していて、男性が着いたときもそこにいる。

## 登場人物（全カット共通の設定）

- **金庫開けの名人（男性）**: 30代の黒人男性。背が高くがっしり。短く刈った髪に整えたあごひげ。黒の細身スーツに黒のタートルネック。落ち着いていて、自信のある表情。
- **依頼人（女性）**: 20代半ばの白人女性。明るい茶色の長い髪、ナチュラルなメイク。白いブラウスにクリーム色のコート、小さな真珠のピアス。上品でやさしい雰囲気。
- **ナレーター**: 画面には出ない。低く渋い男性の声。

## 舞台

- **金庫室**: 青紫のネオンの地下室。中央に丸い鋼鉄の大きな扉（ダイヤルとハンドル付き、縁に細い金の線）。女性はここにいる。
- **名人の工房**: 夜の小さな作業部屋。壁一面に古い錠前やダイヤルが並び、ネオンが細く当たる。作業台の上に工具と革の手袋。

## カット割り

| # | 時間 | 画面 | 音・セリフ | 作り方 |
|---|---|---|---|---|
| 1 | 0–4秒 | 真っ暗。白い字幕だけ | ナレーター: "They say there's one man who can open any vault in the world."（世界中どんな金庫でも開けてしまう男がいるという） | AI Studio TTS ＋ アプリの字幕 |
| 2 | 4–10秒 | 女性の口元とスマホのアップ。背景はぼけているが、丸い金庫の扉の金の縁がうっすら見える（＝女性はもう金庫の前にいる） | 女性（小声）: "I need your help. The name for the front-row center seat... it's locked inside the vault."（力を貸して。最前列中央の名前が、金庫の中にあるの） | **Flow A（6秒）** |
| 3 | 10–16秒 | 名人の工房。作業台で電話を受けている男性。一言答えて電話を置き、革の手袋をつかんで立ち上がる | 男性: "Consider it done."（任せろ） | **Flow B（6秒）** |
| 4 | 16–18秒 | 暗転 | 足音、重い扉が開く音 | 音だけ（クレジット不要） |
| 5 | 18–26秒 | 金庫室。男性が入ってきて、女性が横によける。男性がダイヤルを回して扉を開け、二人で中をのぞき込む。最後はカメラが二人の肩越しに金庫の中へ寄って止まる。中はベルベット張りの小部屋で、中央に小さな丸い台。**台の上は空けておく** | ダイヤルのカチカチ音、扉のゴトン | **Flow C（8秒）** |
| 6 | 26–33秒 | 動画の最後の絵で止め、その上に three.js の**小さな司会者**を重ねる。台の上ではしゃぎ回り、こちらに気づいて発表を始める | 司会者（いつもの Mako の声）: "Oh! You found me! ... Okay, okay — the front-row center seat goes to..." | three.js（クレジット不要） |
| 7 | 33秒〜 | 名前の発表（今の通常の発表演出につなぐ） | 発表の効果音 | three.js |

### メモ
- 女性と男性のセリフは Flow に作らせる（口の動きと合う）。AI Studio で作るのはナレーションと司会者だけ。
- Flow には英語で話させる。プロンプトにセリフをそのまま書く。
- 5の最後はカメラを止める。この絵を止め絵にして、そこに司会者を重ねるため。
- 短くしたいときは、ナレーションを削るか、5の「歩いて入る」を省いて扉の前から始める。

---

## ChatGPT 用プロンプト

### ① 絵コンテ1枚（まず全体の雰囲気を見る用）

```
Create a cinematic storyboard sheet with 6 panels in a single image, arranged in two rows of 3, each panel 16:9 with a small panel number. Style: moody cinematic concept art, deep blue and violet neon lighting with warm gold accents, high contrast, elegant, film-still quality. No text except the panel numbers.

Characters (keep them consistent across panels):
- The vault master: a tall, muscular Black man in his 30s, close-cropped hair, neatly groomed beard, slim black suit with a black turtleneck, calm and confident.
- The client: a white woman in her mid-20s, long light-brown hair, natural makeup, white blouse under a cream coat, small pearl earrings, graceful and kind-looking.

Panels:
1. Pure black frame with only a faint violet glow at the edges.
2. Extreme close-up of the woman's lips and a smartphone held to her ear; only the lower half of her face is visible. Violet neon reflects on her lips. Behind her, out of focus, the gold rim of a huge round vault door.
3. A small workshop at night, walls covered with antique locks and dials, thin neon light. The man sits at a workbench with a phone to his ear, a pair of leather gloves on the bench.
4. Pure black frame (transition).
5. A dark underground vault room with blue and violet neon. The vault door is open; the man and the woman lean in side by side, peering inside, seen from behind.
6. View over their shoulders into the vault: a small room lined with deep violet velvet, softly lit in warm gold, with a small round empty pedestal in the center.
```

### ② 1枚ずつの静止画（Flow の開始・終わりの絵に使う。16:9 で作る）

**A-開始: 女性の口元とスマホ（金庫室で）**
```
Cinematic film still, 16:9. Extreme close-up of a white woman in her mid-20s holding a black smartphone to her ear. Only the lower half of her face is in frame: soft natural lips, a small pearl earring, strands of long light-brown hair, the collar of a cream coat over a white blouse. Deep blue and violet neon light reflects on her lips and the phone's edge. Behind her, heavily out of focus, the thin gold rim of a huge round steel vault door. Elegant, quiet, gentle mood. Shallow depth of field, realistic skin texture. No text.
```

**B-開始: 名人の工房で電話を受ける**
```
Cinematic film still, 16:9, medium shot. A small workshop at night. The walls are covered with antique locks, brass dials and small safes, lit by thin strips of blue and violet neon and one warm desk lamp. A tall, muscular Black man in his 30s with close-cropped hair and a neatly groomed beard, wearing a slim black suit and black turtleneck, sits at a wooden workbench holding a phone to his ear, seen in three-quarter profile with his mouth partly in shadow. On the bench: fine tools and a pair of black leather gloves. Calm, cool, confident mood. Realistic, cinematic, film grain. No text.
```

**C-開始: 金庫室に男性が入ってくる**
```
Cinematic film still, 16:9, wide shot. A dark underground vault room with a polished black floor reflecting blue and violet neon strips along the walls. In the center, a huge round polished steel vault door with a large dial and spoked handle, thin gold trim around its edge. A white woman in her mid-20s with long light-brown hair, in a cream coat over a white blouse, stands near the door, turning toward the entrance. In the foreground, a tall, muscular Black man in a slim black suit walks in toward the door, seen from behind, pulling on black leather gloves. Calm, mysterious atmosphere. Realistic, high contrast, film grain. No text.
```

**C-終わり: 二人の肩越しに金庫の中（この絵で止めて司会者を重ねる）**
```
Cinematic film still, 16:9. Over-the-shoulder view from behind a tall, muscular Black man in a slim black suit (left) and a white woman with long light-brown hair in a cream coat (right), both leaning in to peer into an open bank vault. Their shoulders and the back of their heads frame the left and right edges, slightly out of focus. In the center, sharp and well lit: the inside of the vault, a small room lined with deep violet velvet, thin gold trim, softly lit by warm golden light from above. In the exact center of the floor, a small round empty pedestal about knee height, with a soft spotlight on it and nothing on top. Faint blue and violet neon from the room behind them. Camera still and level. Realistic, cinematic, warm and slightly playful mood. No text.
```

---

## 6 の司会者（three.js・止め絵 A 方式で決定）

止め絵は C2 の最後のコマ（sb5 の構図。二人の肩越し、中央にベルベットの丸い台）。台の上に小さな司会者を重ねる。

**設定: 金庫の中で一人パーティー中。かわいくてドジ。**（案4で決定）

| 時間 | 動き | 音・セリフ（Mako・英語、日本語字幕） |
|---|---|---|
| 0–2秒 | 台の上にミラーボール。色とりどりの光の粒が回る中、司会者がノリノリで踊っている | 小さなダンス曲（金庫の中から漏れてくる感じ） |
| 2–3秒 | こちらに気づいて、変なポーズのまま固まる。曲がぶつっと止まる | "...!?" |
| 3–5秒 | ポーズのまま言い訳する | "Uh... this is NOT what it looks like!" |
| 5–6秒 | 隠そうとしたクラッカーが遅れて暴発し、紙吹雪を自分がかぶる | パンッ |
| 6–8秒 | 紙吹雪を払って咳払い、どこからかマイクを出して司会の顔になる | "Ahem! Okay, okay..." |
| 8–10秒 | 胸を張って発表 | "The front-row center seat goes to..." |
| 10秒〜 | 通常の名前の発表へ | |

- 小道具（ミラーボール、光の粒、クラッカー、紙吹雪、マイク）は three.js で作る。会場の DJ ブースやネオンと色をそろえる。
- 動画の最後で、カメラが止まる少し前から司会者を薄く出しておく。

---|---|---|
| 0–2秒 | 台の上にビーチチェアとパラソル。サングラスの司会者が寝そべって、ストローでオレンジジュースを飲んでいる | 波の音とウクレレ（小さく） |
| 2–3秒 | こちらに気づいてびくっとする。ジュースを吹きこぼし、サングラスがずり落ちる | "!?" |
| 3–5秒 | あわてて立ち上がり、チェアにつまずいてよろける。なんとか踏みとどまる | "Oh! Uh— you found me already?!"（えっ、もう見つかっちゃった!?） |
| 5–7秒 | 咳払いして、どこからかマイクを出し、司会の顔になる | "Ahem! Okay, okay..."（ゴホン、はいはい…） |
| 7–9秒 | 胸を張って発表 | "The front-row center seat goes to..."（最前列中央は…） |
| 9秒〜 | 通常の名前の発表へ | |

- 小道具（ビーチチェア、パラソル、グラス、ストロー、サングラス、マイク）は three.js の簡単な形で作る。
- 動画の最後で、カメラが止まる少し前から司会者を薄く出しておく（止め絵に切り替わった瞬間にいきなり出ないように）。

---

## Flow 用プロンプト（Omni・720p・英語）

共通: 字幕・文字・BGM は入れない（後でアプリと編集で足す）。セリフはプロンプトに書いて Flow に話させる。

### Flow A — 女性の電話（6秒）
- 開始の絵: `sb2.png`／終わりの絵: なし
```
Cinematic extreme close-up, the camera almost still with a very slow push-in. A young woman holds a smartphone to her ear; only the lower half of her face is visible, lit by soft blue and violet neon, the gold rim of a vault door blurred behind her. She takes a small breath, then speaks quietly and urgently into the phone, in a soft, gentle American English voice: "I need your help. The name for the front-row center seat... it's locked inside the vault." Her lips move naturally and in sync with the words. Subtle ambient hum of an underground room. No music, no subtitles, no text on screen.
```

### Flow B — 名人が電話を受けて出発（6秒）
- 開始の絵: `sb3.png`／終わりの絵: なし
```
Cinematic medium shot in a dim workshop full of antique locks and brass dials, blue-violet neon and a warm desk lamp. A tall, muscular man in a black suit sits at a workbench with a phone to his ear, listening calmly. He gives a faint confident smile and answers in a deep, calm American English voice: "Consider it done." He lowers the phone, sets it on the bench, picks up the black leather gloves and stands up. The camera slowly pushes in. Quiet room tone, the soft creak of the chair. No music, no subtitles, no text on screen.
```

### Flow C — 金庫を開けてのぞき込む（8秒）
- 開始の絵: `sb4.png`／終わりの絵: `sb5.png`
```
Cinematic shot in a dark underground vault room with blue and violet neon. A tall man in a black suit pulls on his leather gloves and steps up to the huge round steel vault door while the young woman in a cream coat steps aside. He grips the dial and turns it with precise clicks, then pulls the spoked handle; the massive door swings slowly open and warm golden light spills out. The camera glides forward over their shoulders as they both lean in to look inside, revealing a small violet-velvet room with an empty round pedestal in the center. The camera comes to a complete stop and holds still for the final second. Sounds: dial clicks, a heavy metal clunk, the deep groan of the door opening. No dialogue, no music, no subtitles, no text on screen.
```

### C の1回目（12/13）の結果
- 1〜1.5秒で女性が2人に分かれて入れ替わる。名人が苦労せず、右手であっさり扉を開けてしまう。→ 2本に分けて作り直す（下の C1・C2 v2）。

### （旧）C が崩れたときの分け方
- **C1**（開始 `sb4.png`、終わりなし）: 上のプロンプトの "...warm golden light spills out." までで止め、"The camera stays behind them." を足す。
- **C2**（開始 = C1 の最後のコマ、終わり `sb5.png`）:
```
Warm golden light pours out of the open vault door. The man and the woman lean in side by side to look inside. The camera glides forward over their shoulders, revealing a small violet-velvet room with an empty round pedestal in the center, then comes to a complete stop and holds still. Soft ambient hum. No dialogue, no music, no subtitles, no text on screen.
```

### クレジットの目安
A 6秒 + B 6秒 + C 8秒 ≒ 18 + 18 + 24 = 約60。C を分けた場合は +15 前後。

---

## 声の原稿（Google AI Studio の TTS）

- 1つのセリフ＝1ファイルで作る（アニメーションにタイミングを合わせやすくするため）。
- AI Studio の TTS は、文の前に「どう読むか」の指示を英語で書くと、その調子で読んでくれる。下の「指示」をセリフの前にそのまま付けて貼る。
- 保存名は `media/vault/voice/` に下の名前で。

### ナレーション（司会者とは別人。候補の声: Algenib → 合わなければ Charon）

| ファイル | 指示 | セリフ | 字幕 |
|---|---|---|---|
| `nar1.wav` | Say in a deep, slow, mysterious movie-trailer voice, with a short pause before "any vault": | They say there's one man who can open... any vault in the world. | どんな金庫でも開けてしまう男が、いるという。 |

### 司会者（いつもの Mako。小さくてドジでかわいい感じ）

| ファイル | 指示 | セリフ | 字幕 |
|---|---|---|---|
| `mc1.wav` | Say in a happy, bouncy, carefree voice, singing along to music while dancing alone: | Ooh yeah... party in the vault! | イェーイ、金庫でパーティー！ |
| `mc2.wav` | Say as a sudden, startled gasp, freezing in place: | ...!? | …!? |
| `mc3.wav` | Say in a flustered, embarrassed, fast voice, trying to make an excuse: | Uh... this is NOT what it looks like! | こ、これは違うんだ！ |
| `mc4.wav` | Say with an exaggerated throat-clearing, then trying to sound professional: | Ahem! Okay, okay... | ゴホン！ はいはい… |
| `mc5.wav` | Say in a proud, dramatic game-show host voice, building suspense, slowing down at the end: | The front-row center seat goes to... | 最前列中央は… |

### Flow の声の字幕（動画にもう入っている声）

| カット | 字幕 |
|---|---|
| A（女性） | 力を貸して。最前列中央の名前が、金庫の中にあるの。 |
| B（名人） | 任せろ。 |

---

## C の作り直し（12/14 予定・1日50クレジット）

2本に分ける。女性が2人になる崩れを避けるため、**C1 には女性を映さない**。C2 は女性が最初から名人の横にいる絵から始める。

| 本 | 長さ | 開始の絵 | 終わりの絵 | 中身 | クレジット |
|---|---|---|---|---|---|
| C1 | 6秒 | `sb6.png`（新規） | なし | 金庫破りの手さばき。扉に耳を当て、ダイヤルを少しずつ回し、止めて、逆に回す。最後にカチッ | 18 |
| C2 | 7秒 | `sb7.png`（新規） | `sb5.png` | 両手でハンドルを回して重い扉を引き開ける → 二人でのぞき込み、カメラが寄って止まる | 21 |

合計 39（50 以内）。

### ChatGPT で作る新しい絵

**sb6: ダイヤルを回す手と耳のアップ**
```
Cinematic film still, 16:9, close-up. A tall, muscular Black man in a slim black suit leans against a huge polished steel vault door, his ear pressed to the cold metal right next to a large brass combination dial, eyes half-closed in deep concentration. His black-leather-gloved fingers delicately grip the dial. Blue and violet neon light glints on the steel and the dial's engraved numbers, with warm gold reflections. Dark background. Tense, quiet, focused mood. Realistic, shallow depth of field, film grain. No text other than the numbers on the dial.
```

**sb7: 開ける直前（女性は名人の横）**
```
Cinematic film still, 16:9, medium-wide shot from behind. In a dark underground vault room with blue and violet neon, a tall, muscular Black man in a slim black suit and black leather gloves stands right in front of a huge round polished steel vault door, both hands gripping the large spoked handle, about to pull. A white woman in her mid-20s with long light-brown hair, in a cream coat over a white blouse, stands one step behind him to his right, watching, her hands clasped. Only these two people in the room. Polished floor reflecting the neon. Realistic, high contrast, film grain. No text.
```

### Flow プロンプト

**C1（開始 sb6・6秒）**
```
Cinematic close-up. A safecracker in a black suit presses his ear to a steel vault door, listening intently. His gloved fingers slowly turn the brass combination dial a little to the right, stop, then carefully turn it back to the left, then a few more slow clicks to the right. He holds his breath; a final soft click sounds, and a faint confident smile appears on his face. The camera stays close and nearly still. Sounds: slow, precise dial clicks, a quiet room hum, a final mechanical click. No dialogue, no music, no subtitles, no text on screen. Only one person in the shot.
```

**C2（開始 sb7・終わり sb5・7秒）**
```
Cinematic shot from behind in a dark underground vault room with blue and violet neon. The man in the black suit grips the large spoked handle with both hands and turns it with real effort; the bolts unlock with a heavy clunk. He leans back and slowly pulls the massive, heavy door open, straining; warm golden light spills out. The woman beside him steps closer, and they both lean in to look inside. The camera glides forward over their shoulders, revealing a small violet-velvet room with an empty round pedestal in the center, then comes to a complete stop and holds still. Exactly two people in the scene the whole time: the man and the woman; the woman stays on the right. Sounds: heavy metal clunk, deep groan of the door. No dialogue, no music, no subtitles, no text on screen.
```

---

## 最新の流れ（v5・12/15）※これより上の表と違うところは、こちらを正とする

| # | 場面 | セリフ（英語 → 字幕） | 作り方 |
|---|---|---|---|
| 1 | 真っ暗（約6秒） | ナレーター: "They say there's one man who can open... any vault in the world." → どんな金庫でも開けてしまう男が、いるという。 | nar1.wav（済） |
| 2 | 女性の電話（6秒） | 女性: "I need your help. The name for the front-row center seat... it's locked inside the vault." → 力を貸して。最前列中央の名前が、金庫の中にあるの。 | flow_A1（済） |
| 3 | 名人の工房（6秒） | 名人: "Consider it done." → 任せろ。 | flow_B1（済） |
| 4 | 暗転（約1.5秒） | 足音・重い扉の音 | 編集 |
| 5 | 到着（6秒） | 女性: "You came." → 来てくれたのね。／名人: "I never miss a job." → 仕事は断らない。 | **Flow D（新規・開始 sb4）** |
| 6 | ダイヤル（6秒） | なし | flow_C1b（済） |
| 7 | 扉を開ける（7秒） | 女性（後ろ姿・小声）: "Whoa..." → わぁ… | flow_C2（済）＋ AI Studio |
| 8 | 金庫の中（three.js） | 下の表 | |
| 9 | 名前の発表 | いつもの演出 | |

### 8 の金庫の中（止め絵の上に司会者。二人は後ろ姿）
女性は司会者のことを知らない。

| 順 | 誰 | セリフ → 字幕 | 音声 |
|---|---|---|---|
| 1 | 司会者 | "Ooh yeah... party in the vault!"（踊っている）→ イェーイ、金庫でパーティー！ | mc1（済） |
| 2 | 司会者 | "Huh!?"（気づいて固まる）→ えっ!? | mc2（済） |
| 3 | 名人 | "...What." → …は？ | **新規 man1** |
| 4 | 司会者 | "Uh... this is NOT what it looks like!" → こ、これは違うんだ！ | mc3（済） |
| 5 | — | クラッカーが暴発し、紙吹雪を自分でかぶる（パンッ） | 効果音 |
| 6 | 女性 | "Um... who are you? I was told the name for the front-row center seat was in here." → えっと…誰？ 最前列中央の名前がここにあるって聞いたんだけど。 | **新規 woman1** |
| 7 | 司会者 | "Oh, the name? I know it!" → あ、名前？ 知ってるよ！ | **新規 mc6** |
| 8 | 司会者 | "Ahem! Okay, okay..." → ゴホン！ はいはい… | mc4（済） |
| 9 | 司会者 | "The front-row center seat goes to..." → 最前列中央は… | mc5（済） |

新しく作る声: man1・woman1・mc6（AI Studio）と、7 の女性 "Whoa..."（woman0）。名人と女性の声は、Flow の声に近いものを選ぶ。
