# duo-app

英語の例文集 DUO 3.0 の音声を再生し、例文を閲覧し、暗記をテストするデスクトップアプリです。Windows、Linux、macOS、Android、iOS で動きます (Android と iOS は、ビルドの手順を [docs/setup.md](docs/setup.md) に書いています)。[rs-filer](https://github.com/sluchin/rs-filer) と同じ構成で、Tauri v2 (バックエンドは Rust、フロントエンドは React / TypeScript / Vite) で作っています。

## 機能

| 画面 | 内容 |
| :--- | :--- |
| 再生 | 音声 (ogg) を選んで再生します。くり返し、速さの変更 (0.75 倍から 1.5 倍)、音声が終わったときの次の音声への連続再生ができます。再生中の音声が読む例文を、英文と和訳で出します (和訳は隠せます) |
| 閲覧 | 560 文の英文と和訳を一覧にします。英文、和訳、番号で絞り込めます。「再生」で、その例文の英語だけを鳴らします (和訳は読みません)。「音声」で、その例文を含む音声を、「再生」の画面で開きます |
| 暗記テスト | 80 文ずつの範囲を選ぶと、和訳を出します。英文を思い出してから「答えを見る」を押し、覚えていたかを選びます。結果を記録して、覚えていない例文から順に出します |

暗記テストの記録は、アプリのデータディレクトリの `progress.json` に保存します。

## データ

DUO 3.0 の例文と音声は著作物なので、このリポジトリに含めません。`data/` は、private のリポジトリ `duo-data` の [submodule](https://git-scm.com/book/ja/v2/Git-のさまざまなツール-サブモジュール) です。

- 例文は `data/sentences.txt` です。アプリに同梱します。
- 音声 (ogg) は、セクションごとのディレクトリ (`data/audio/01/` など) にあり、[Git LFS](https://git-lfs.com/) で管理します。ビルドは、音声を同梱します。
- 例文ごとの、英語だけの音声は、`data/english/<セクション>/` (`001.ogg` から `560.ogg`) にあります。
- `duo-data` を読めない環境では、`data/` が空になるので、ビルドできません。自分の音声と例文を、次のとおりに置きます。
  - 例文: `data/sentences.txt` (1 行に 1 文。`番号.英文<タブ>番号.和訳`)
  - 音声: 次のコマンドで、`data/audio/` に取り込みます。

```bash
npm run data:import            # 既定は ./duo
npm run data:import -- ~/path/to/duo
```

音声が無いビルド (LFS の実体を取得していない場合) は、再生の画面に案内を出します。

## 開発

```bash
npm install
npm run tauri:dev
```

環境の構築、コマンド、構成は [docs/setup.md](docs/setup.md) を参照してください。

## ライセンス

[LICENSE](LICENSE) を参照してください。DUO 3.0 の例文と音声は、アプリの利用者が、自分のものを使います。
