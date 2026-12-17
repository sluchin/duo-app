# プロジェクト設定

DUO 3.0 (英語の例文集) の、音声の再生、例文の閲覧、暗記テストのアプリ. Windows, Linux, macOS で動く. Tauri v2 (バックエンド: Rust, フロントエンド: React 19 / TypeScript / Vite) で作る.

## コマンド

すべて, リポジトリのルートで実行する (`package.json` の scripts).

- 開発用に起動: `npm run tauri:dev`
- 確認: `npm run check` (整形の確認, eslint, clippy, vitest, cargo test. CI と同じ)
- 整形: `npm run format`
- IPC の型の作り直し: `npm run bindings:generate` (`src/bindings.ts`. tauri-specta が作るので, 手で編集しない)
- カバレッジ: `npm run coverage` (フロントエンドもバックエンドも 100%)
- 音声の取り込み: `npm run data:import`. モバイル向けの変換 (ogg から m4a): `npm run data:mobile` (ffmpeg が要る. Android と iOS の仕組みは `docs/setup.md`)

## プロジェクト構成

- `data/`: private のリポジトリ `duo-data` の submodule (著作物なので, このリポジトリに含めない). `data/sentences.txt`: 例文 (アプリに同梱). `data/words.json`: 例文ごとの単語と熟語 (アプリに同梱). `data/audio/<セクション>/`: 音声 (ogg. Git LFS で管理する. 実体を取得するのは `release.yml` と `mobile.yml` だけ). workflow は, Secrets の `DUO_DATA_TOKEN` で submodule を取得する.
- `src/`: フロントエンド. `features/` (player, browse, quiz, detail), `services/tauriApi.ts` (IPC の呼び出し), `utils/duo.ts` (例文と音声の対応, 検索, 出題).
- `src-tauri/src/duo.rs`: 例文と音声の読み込み, 記録の保存 (Tauri に依存しない. テストする). `commands/` は薄い IPC の入口 (`#[cfg(not(tarpaulin_include))]`).
- テストは `tests/` (フロントエンド), `src-tauri/tests/` (バックエンド. 非公開の関数は `tests/unit/` を子モジュールとして組み込む).

## コードの規約

- ドキュメントコメントとコメントは日本語. 句読点は「, 」と「.」. ログとエラーの文字列, 識別子は英語.
- IPC コマンドは `Result<T, String>` を返し, `#[specta::specta]` を付けて `specta_builder` に登録する (`build.rs` の `COMMANDS` と `capabilities/default.json` にも足す).
- 機能を足したら, テストを足す. カバレッジは 100% を保つ.
- コードを直したら, `npm run build` と `npm run check` を実行して, エラーと警告がなくなるまで直す.

## コミットガイドライン

- コミットメッセージは英語で記述
- **件名は、Conventional Commits の形式で書く**: `type(scope): description`。scope (括弧を含む) は、省略できる。description は、英語で、命令形 (例: `feat(app): Add the first screen`)。
  - type は、次のどれか。
    - `feat`: 機能の追加
    - `fix`: バグの修正
    - `docs`: 文書とコメントだけの変更 (`*.md`、ソースのコメント)
    - `style`: 整形、規約の適用 (動作を変えない)
    - `refactor`: 動作を変えない、書き換え
    - `test`: テストだけの変更
    - `build`: ビルドと、開発環境の変更
    - `ci`: CI (`.github/`) の変更
    - `chore`: そのほかの雑務 (最初のコミット、`.gitignore` など)
  - scope は、変更の場所を表す短い名前 (例: `app`)。決まった一覧はない。
  - 互換性を壊す変更は、type (または scope) の直後に、感嘆符を付ける (Conventional Commits の仕様のとおり)。
  - 複数の type にまたがるときは、変更の中心になる type にする。
- 件名のあとに空行を 1 行入れて、本文を書く。本文はダッシュ/ハイフンで始まる箇条書き (例: `- Fix bug in parser`)。箇条書きの各行の間には、空行を入れない
- コミットメッセージに `Co-Authored-By` または Claude 帰属行を含めない
- **rebase したあとの push は、`git push --force-with-lease --force-if-includes origin <ブランチ名>` で行う** (`--force` は使わない。リモートに、手元に取り込んでいないコミットがあれば、push は失敗する)。ユーザーに依頼されたときだけ、push する。

## 開発ルール

- Markdown (`*.md`) の日本語の文章は、句読点に「、」「。」を使う (「,」「.」は使わない)。インラインコード・コードブロック・URL・ファイル名・数値 (`1.2.0`、`1,000`) は対象外。
- Markdown のコードブロック (3 つのバッククォートで囲んだ部分) の中の日本語は、ソースのコメントと同じく、句読点に「, 」「.」を使う。記号は、なるべく半角にする (`()` `""` `->` `<-` `~` `x` `>=` など)。罫線の図 (`─` `│` `▶` など) の中の矢印は、図がずれるので、そのままにする。見出しや番号付きリストの「1.」の形は変えない。`docs/` の生成物と、この `CLAUDE.md` は対象外。
- Markdown (`*.md`。この `CLAUDE.md` を除く) には、AI の目線の記述を書かない。読み手 (人) に向けて、事実、仕様、手順だけを書く。「承認されたら実装します」「教えてください」「提案します」のような、AI からの依頼や約束、作業の報告、「Claude が」のような書き手の記述は、会話で伝えて、ファイルには残さない。
- Markdown (`*.md`) と、ソースのコメントを書く・直すときは、本多勝一著『日本語の作文技術』の原則 (修飾語の順序、ねじれのない係り受け、簡潔な一文一義など) を、厳密に守って、文章をブラッシュアップする。
  - 修飾語は、長いものを前に、短いものを後ろに置く。句点・読点は、係り受けを区切る所だけに打つ (余分な読点を入れない)。
  - 主語と述語を対応させて、ねじれをなくす。1 つの文には、1 つのことだけを書く (長い文は、分ける)。
  - 冗長な説明、くり返し、読み手の役に立たない補足は、削る。
