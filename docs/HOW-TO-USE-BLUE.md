# Mirai なしで作業するときの手順

フォルダ: `C:\Users\Soichi\404sekigae`
Blue（Codex）はこのフォルダで起動すると、`AGENTS.md`（ルールと、今までの評価）を自動で読む。最初に説明し直す必要はない。

## Blue に直接頼む（PowerShell）

Blue1（いつものアカウント）:
```powershell
cd C:\Users\Soichi\404sekigae; codex
```

Blue2（借りているアカウント。週の枠が多く残っているのはこっち）:
```powershell
cd C:\Users\Soichi\404sekigae; $env:CODEX_HOME="$HOME\.codex-blue2"; codex
```

- 起動したら、日本語で普通に頼めばよい。
- 前の会話の続きをするなら、`codex resume` で一覧から選ぶ。
- 枠の残りは、Codex の中で `/status` と打つと見られる。

### 頼み方の例（そのまま貼ってよい）
```
AGENTS.md を読んで。第7回の分身（fx-clone.js）を作り直して。
同じ名前のカードが何枚もできて、それぞれ別の席に着く。
そのあと忍者みたいにドロンと1枚ずつ順番に消えて、本物の1枚だけが残る。
?try=clone で確認できるようにして、テストを回して、キャッシュ名を上げて。
Chrome は --mute-audio で。録画はしないで。終わったら本番に出して。
```

## ChatGPT（RDC）で頼む
1. ChatGPT に `AGENTS.md` の中身を最初に貼る（または添付する）。
2. 直したいファイル（例: `fx-clone.js`）も貼る。
3. 返ってきたコードは、自分で貼るか、Blue に「このコードを取り込んで、テストして本番に出して」と頼む。

## 今の状態（2026-12-18）
- 本番はキャッシュ v117。第3回にクレーン（好評）。第5・7・9・11回のフェイント4つは不評で、作り直す予定。
- 4つを先に外したいときは、Blue に次のように頼む。
  「第5・7・9・11回を、前の普通の発表に戻して（fx ファイルは消さずに残す）」
- 確認用の URL: https://404sekigae.vercel.app/?try=crane （crane のところを detour・clone・swap・rebound に変えると、それぞれの回を見られる）
