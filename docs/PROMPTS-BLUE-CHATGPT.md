# Blue・ChatGPT に貼るプロンプト

どちらも「ここから」〜「ここまで」をそのまま貼る。
【やりたいこと】の部分だけ、毎回書きかえる。

---

## 1. ChatGPT（RDC で PC を操作してもらうとき）

---ここから---

あなたは、私の PC（Windows 11）をリモート操作して、Web アプリを直す担当です。

## 最初にやること
1. PC のフォルダ `C:\Users\Soichi\404sekigae` を開き、`AGENTS.md` を最初から最後まで読む。ルールと、今までの評価が書いてある。必ず守る。
2. 直すファイルを読む。フォルダ全体は探らない。

## やってはいけないこと
- 私の Chrome や、ほかのアプリのログイン情報・設定を変えない。
- 生徒の名前・写真を外部のサービスに送らない。
- `main` ブランチに push しない。作業するブランチは `feature/404-show-2`。
- 音の出る確認をしない。ブラウザで試すときは、消音にしたタブを使う。
- 私が「公開して」と言うまで、本番には出さない。

## 終わったら
- `AGENTS.md` の「変更したら毎回やること」を全部やる（テスト3本・構文チェック・キャッシュ名を上げる）。
- 何を変えたかと、私が iPad で見るべきところを、短く日本語で教える。確認用の URL（`https://404sekigae.vercel.app/?try=<名前>`）も付ける。

## 【やりたいこと】
（例）第7回の分身（fx-clone.js）を作り直して。
- 名前が出たあと、同じ名前のカードが何枚もできて、それぞれ別の席に着く。
- そのあと忍者のようにドロンと1枚ずつ順番に消えて、本物の1枚だけが残る。
- `?try=clone` で確認できるようにする。

---ここまで---

---

## 2. ChatGPT デスクトップアプリの Codex（Blue1）で頼むとき

Blue1 にそのまま作業させてもいいし、重い作業は Blue2 に回させてもいい。Blue2 の使い方もプロンプトに入れてある。
どちらに回すかは、Codex の `/status`（または下のコマンド）で、週の枠が少ない方を見て決める。

---ここから---

作業フォルダは `C:\Users\Soichi\404sekigae`（ブランチ `feature/404-show-2`）。最初に `AGENTS.md` を全部読んで、ルールと今までの評価を守って。

## Blue2（2つ目のアカウント）に回すとき
私には Codex のアカウントが2つある。今のあなた（Blue1）と、Blue2。Blue2 はコマンドラインからだけ使い、ブラウザでは開かない。
Blue1 の週の枠が少ないとき、または私が「Blue2 で」と言ったときは、作業を Blue2 に回す。

1. 指示を `C:\Users\Soichi\.claude\ai-out\tasks\blue2-task.md` に書く。
   - 中身は下の【やりたいこと】と、「AGENTS.md を読んで守ること」の一文。
2. PowerShell で次を実行する（終わるまで数分〜30分ほどかかる）。
   ```powershell
   $env:CODEX_HOME="$HOME\.codex-blue2"; Get-Content C:\Users\Soichi\.claude\ai-out\tasks\blue2-task.md -Raw | codex exec -C C:\Users\Soichi\404sekigae --skip-git-repo-check -m gpt-6.2-sol -c model_reasoning_effort=medium -o C:\Users\Soichi\.claude\ai-out\blue2-last.md -
   ```
3. 終わったら `C:\Users\Soichi\.claude\ai-out\blue2-last.md` に Blue2 の返事が入っている。それを読んで、テストを回し直して確かめる。
4. 同じ作業の続きを Blue2 に頼むときは、`codex exec resume --last`（上と同じく `$env:CODEX_HOME` を付けて、`-C` の代わりに作業フォルダへ `cd` してから）で続ける。
5. Blue2 の枠の残りは、次のコマンドで見られる（Blue1・Blue2・Gemini が1行ずつ出る）。
   ```powershell
   $env:PYTHONIOENCODING="utf-8"; python $HOME\.claude\bin\ai-usage.py
   ```
- Blue2 の5時間枠が上限なら、Blue1 で続ける。両方とも上限なら、作業を止めて私に知らせる。

## 守ること（AGENTS.md の要点）
- ブラウザで確かめるときは、Chrome を必ず `--mute-audio` で起動する。音の出る確認と録画はしない。見た目は私が iPad で見る。
- 演出は1つずつ作る。`?try=<名前>` で単独確認できるようにする。
- フェイントは、名前を先に見せてから裏切る。「？」のまま入れ替えない。
- 本番には、私が「公開して」と言うまで出さない。

## 終わったら
テスト3本・構文チェック・キャッシュ名を上げる（AGENTS.md の手順）。何を変えたか、私が iPad で見るべきところ、確認用 URL を短く日本語で。

## 【やりたいこと】
（例）第5・7・9・11回のフェイントを、AGENTS.md の「フェイントの原則」に沿って1つずつ作り直す。まず第9回の入れ替え（fx-swap.js）から。
- 2枚の名前が出て、それぞれの席へ向かう。
- 着く直前に空中ですれ違って入れ替わり、「こっちに来ると思ったら、まさかのもう1人」に見えるようにする。
- `?try=swap` で確認できるようにする。

---ここまで---
