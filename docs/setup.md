# 環境構築

duo-app (Tauri v2 + Rust + React + TypeScript) の、開発環境の構築手順です。

## 開発環境の要件

- **OS**: Linux (Ubuntu / Debian 系)、macOS、Windows。Android と iOS は、[モバイル](#モバイル-android-と-ios)を参照
- **Node.js**: v22 以上 (npm)
- **Rust**: stable (rustup)
- **git-lfs**: 音声の取得に使う (`sudo apt install git-lfs`)。入れたあと、`git lfs install` を 1 回実行する
- **`duo-data` を読める権限**: `data/` は、private のリポジトリ `duo-data` の submodule です。

### Linux のシステムライブラリ

```bash
sudo apt update
sudo apt install build-essential curl wget libssl-dev libgtk-3-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

Windows と macOS は、[Tauri の前提条件](https://tauri.app/start/prerequisites/)のとおりです。

## 開発サーバーの起動

```bash
git clone --recurse-submodules git@github.com:sluchin/duo-app.git
cd duo-app
npm install
npm run tauri:dev
```

クローンしたあとに、submodule を取得するには、`git submodule update --init` を実行します。`duo-data` を更新したときは、`git submodule update --remote data` で取り込んで、`data` の変更をコミットします。

## コマンド

すべてリポジトリのルートで実行します (`package.json` の scripts)。

| コマンド | 内容 |
| :--- | :--- |
| `npm run tauri:dev` | 開発サーバーを起動して、アプリを開く |
| `npm run tauri:build` | その OS 向けの、配布用のパッケージを作る |
| `npm run data:import` | 音声 (ogg) を、モノラルの 48kbps に変換して `data/audio/` にセクション (1 から 45) ごとのディレクトリ (`data/audio/01/` など) に置く。ファイル名の先頭の数はトラックの番号なので、例文の番号の範囲から、セクションを決める (ffmpeg が要る) |
| `npm run data:mobile` | 音声を m4a に変換して、`public/audio/` と `public/english/` に置く (モバイル向け。ffmpeg が要る) |
| `python3 scripts/make-icon.py` | アイコンの元の画像 `src-tauri/app-icon.png` を作る (Pillow が要る)。そのあと `npx tauri icon src-tauri/app-icon.png` で、各 OS のアイコンを作る |
| `npm run bindings:generate` | Rust のコマンドから、フロントエンドの型 `src/bindings.ts` を作り直す |
| `npm run test:all` | フロントエンド (Vitest) とバックエンド (`cargo test`) のテスト |
| `npm run lint:all` | eslint と clippy |
| `npm run format` / `format:check` | 整形する / 整形を確認する |
| `npm run coverage` | カバレッジ。フロントエンドもバックエンドも 100% でなければ失敗する (`cargo-tarpaulin` が要る) |
| `npm run doc` | ドキュメントの生成 (TypeDoc、`cargo doc`) |
| `npm run check` | 整形の確認、静的解析、テスト (CI と同じ) |

`npm run test:rust` と `npm run lint:rust` は、`dist/` を参照するので、先に `npm run build` を実行します。

## ディレクトリ構成

```text
duo-app/
├── data/                     アプリに同梱するデータ (submodule: duo-data)
│   ├── sentences.txt         例文 (UTF-8, 1 行に 1 文。英文と和訳をタブで区切る)
│   ├── words.json            例文ごとの、単語と熟語 (見出し語、意味、熟語か、品詞)
│   ├── audio/                音声 (ogg。Git LFS で管理する)
│   └── english/              例文ごとの、英語だけの音声 (`001.ogg` から `560.ogg`。Git LFS で管理する)
├── scripts/import-audio.sh   音声の取り込み
├── src/                      フロントエンド (React / TypeScript)
│   ├── App.tsx               タブの切り替えと、データの読み込み
│   ├── bindings.ts           tauri-specta が作る IPC の型 (手で編集しない)
│   ├── features/             player (再生)、browse (閲覧)、quiz (暗記テスト)
│   ├── services/             tauriApi.ts (IPC の呼び出し)、logForwarder.ts (ログの転送)
│   └── utils/duo.ts          音声と例文の対応、検索、出題の順、記録
├── tests/                    フロントエンドのテスト (src/ と同じ構成)
└── src-tauri/                バックエンド (Rust)
    ├── src/duo.rs            例文と音声のファイルの読み込み、記録の保存 (Tauri に依存しない)
    ├── src/commands/         IPC コマンド (data、progress、frontend_log)
    ├── src/logging.rs        標準エラー出力とログファイルへの出力
    ├── tests/                結合テスト
    └── tests/unit/           単体テスト (非公開の関数を含む)
```

## IPC

| コマンド | 内容 |
| :--- | :--- |
| `list_sentences()` | 同梱した `data/sentences.txt` を読んで、例文 (`no`、`english`、`japanese`) を番号の昇順で返す |
| `list_english()` | 同梱した `data/english/` の音声を、例文の番号 (`no`、`path`) の昇順で返す。音声が無ければ空 |
| `list_words()` | 同梱した `data/words.json` を読んで、例文ごとの単語と熟語 (`no`、`words` の `word`、`meaning`、`idiom`、`pos`) を番号の昇順で返す |
| `list_tracks()` | 同梱した `data/audio/` の音声を、読む範囲 (`section`、`start`、`end`、`path`) の順で返す。音声が無ければ空 |
| `load_progress()` | 暗記テストの記録を返す。無ければ空 |
| `save_progress(progress)` | 暗記テストの記録を保存する |
| `log_frontend_message(entries)` | フロントエンドのログを、バックエンドのログへ記録する |

音声は、`convertFileSrc` で作った URL を `<audio>` に渡して再生します。資源の `data/audio/` と `data/english/` だけを、アセットプロトコルの対象にしています (`tauri.conf.json` の `assetProtocol.scope`)。

新しいコマンドを足すときは、`#[tauri::command]` の後に `#[specta::specta]` を付けて、`src-tauri/src/lib.rs` の `specta_builder` に登録します。そのあと `npm run bindings:generate` で `src/bindings.ts` を作り直し、`src-tauri/build.rs` の `COMMANDS` と `src-tauri/capabilities/default.json` に足します。漏れると、`cargo test` の `test_specta_builder_bindings_up_to_date` か `test_capabilities_allow_every_command` が失敗します。

## モバイル (Android と iOS)

Android と iOS のアプリは、`src-tauri/gen/android` (Android Studio のプロジェクト) と、CI が作る Xcode のプロジェクト (`tauri ios init`。macOS でないと作れない) からビルドします。

- **例文**: 実行ファイルに埋め込みます (`include_str!`)。モバイルでは、同梱した資源を、Rust の `std::fs` で読めないためです。
- **音声**: ogg を m4a (AAC、モノラル、48kbps) に変換して、フロントエンドの資源 (`public/audio/`) に置きます。iOS の WebView は ogg を再生できないためです。変換は、ビルドのたびに `npm run data:mobile` で行います (ffmpeg が要ります)。一覧は `public/audio/tracks.json` で、フロントエンドが読みます。変換した音声は、リポジトリに入れません。
- **資源**: `tauri.android.conf.json` と `tauri.ios.conf.json` で、デスクトップ向けの資源 (ogg) を外します。

Android のビルドに要るもの: JDK 17、Android SDK、NDK (`ndk;27.2.12479018`)。

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export NDK_HOME=$ANDROID_HOME/ndk/27.2.12479018
npm run data:mobile
npx tauri android build --debug --apk --target aarch64
```

APK は `src-tauri/gen/android/app/build/outputs/apk/` にできます。

GitHub Actions の `mobile.yml` を手動で実行すると、Android (APK) と iOS (署名なし。シミュレーター向け) をビルドします。署名と、ストアへの公開は、していません。

## 音声の形式

音声は ogg (Vorbis、モノラル、48kbps) です。元の音声 (ステレオ、160kbps) は人の声には大きいので、`npm run data:import` で変換します。変換すると、元の約半分 (236MB から 106MB) になり、Git LFS の転送量も半分になります。ビットレートは、`bash scripts/import-audio.sh duo 32k` のように、第 2 引数で変えられます。

ogg は、Windows (WebView2) と Linux (WebKitGTK) の WebView が再生します。macOS の WebView (WKWebView) は ogg を再生できないので、macOS のデスクトップ版では再生の画面が動きません。Android と iOS は、m4a に変換した音声を使います。

### 例文ごとの、英語だけの音声

「閲覧」の「再生」は、`data/english/<セクション>/<番号 (3 桁)>.ogg` を鳴らします。復習用の音声 (英語だけを、例文の順に、セクションごとに 1 ファイルにまとめたもの) を、音声認識で例文ごとに切り分けて作ります。

```bash
pip install faster-whisper
python3 scripts/split-english.py <復習用の音声のディレクトリ>
```

- 音声認識の結果 (単語と時刻) は、`.cache/asr/` に保存します。2 回目からは、再利用します。
- 認識した単語を、例文の英文に、セクションの順に合わせます。合わせられなかった例文は、`scripts/split-english.py` の `OVERRIDES` に、手で調べた範囲を書いています。
- 例文の英文の誤りは、`data/sentences.txt` で直しています (468 番)。

## ログ

- バックエンドは、標準エラー出力とログファイル (`<データディレクトリ>/duoapp/logs/duoapp.log`。5 MB で世代送り、3 世代) へ出します。
- レベルは、環境変数 `RUST_LOG` で上書きできます。
- フロントエンドは loglevel を使います。`src/services/logForwarder.ts` が、ログを `log_frontend_message` コマンドでバックエンドへ転送します。

## GitHub Actions

| ワークフロー | 内容 |
| :--- | :--- |
| `ci.yml` | `main` への push と、すべての PR で実行する。`check` (整形、静的解析、テスト)、`coverage` (100% でなければ失敗する)、`deploy-docs` (GitHub Pages に公開。`main` への push だけ) |
| `release.yml` | `v*` のタグの push で、3 OS 向けにビルドして、GitHub Releases にドラフトを作る |
| `debug-build.yml` | 手動で実行する。選んだ OS 向けのデバッグ版を作って、Artifacts に置く |
| `mobile.yml` | 手動で実行する。Android (APK) と iOS (署名なしのシミュレーター向け) を作って、Artifacts に置く。音声 (LFS) を取得して、m4a に変換する |

音声は Git LFS で管理します。LFS の転送量 (無料枠は 1GB/月) を抑えるため、音声の実体を取得するのは `release.yml` と `mobile.yml` だけです。`ci.yml` と `debug-build.yml` は、取得しません。

### duo-data を読むための token

`duo-data` は private なので、workflow の `actions/checkout` は、Secrets の `DUO_DATA_TOKEN` で、submodule を取得します。

- token は、fine-grained の Personal Access Token です。対象のリポジトリは、`duo-app` と `duo-data` で、権限は Contents の読み取りだけにします。
- 登録は、リポジトリの Settings、Secrets and variables、Actions から行います (または `gh secret set DUO_DATA_TOKEN`)。
- fork からの PR では、Secrets を読めないので、submodule の取得に失敗します。

`release.yml` は、タグの末尾で、ビルドする OS を決めます。

| タグ | ビルドする OS |
| :--- | :--- |
| `v0.1.0` | Linux、Windows、macOS |
| `v0.1.0-linux`、`v0.1.0-windows`、`v0.1.0-macos` | 末尾の OS だけ (OS ごとに別のリリースになる) |

手動で実行するときは、OS を選べます。
