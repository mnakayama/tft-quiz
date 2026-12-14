# TFT 学習クイズ

Iron〜Gold のプレイヤー向けに、Teamfight Tactics の基本を学べるクイズです。サーバーは不要で、スマホでも見られます。

設計の詳細は `docs/difficulty-design.md` を参照してください。

## 開発

```sh
cd app
npm install
npm run dev      # 開発用サーバー（http://localhost:5173）
npm run build    # 公開用のファイルを app/dist に作る
```

`app/dist` のファイルを、静的ファイルを置けるサービス（GitHub Pages など）にそのまま置けば公開できます。

## 問題を追加する

- 判断問題は `app/src/data/questions.json` に手で書きます。
- 合成レシピ・コスト・特性の問題は、ゲームデータから自動で作ります（`app/src/questions/generate.ts`）。
- アイテムの「実戦での使いどころ」は `app/src/data/item-notes.json` に書きます。
- 文章の決まりは `.claude/skills/japanese-writing/SKILL.md` にあります。追加・修正したら、必ず次のコマンドで確認してください。

```sh
python3 -I scripts/check_text.py app/src/data/questions.json app/src/data/item-notes.json
```

## ゲームデータを更新する（新しいセットやパッチのとき）

データは次の2か所から取得します。配信元のサーバーに負荷をかけないように、必要なときだけ実行してください。

- **Data Dragon**（Riot Games 公式）：チャンピオン、コスト、特性の名前、アイテムの名前、画像
- **CommunityDragon**：アイテムの合成レシピと、全セット共通のアイテム説明

2026年12月時点では、CommunityDragon がセット19にまだ対応していません。そのため、チャンピオンの特性とスキル、特性の効果、紋章のレシピは入っていません。CommunityDragon が対応したら、`scripts/build_data.py` で特性の情報も読み込むようにしてください。

```sh
# 1. Data Dragon の最新版を調べる（例: 16.24.1）
curl -s https://ddragon.leagueoflegends.com/api/versions.json | head -c 40

# 2. Data Dragon のデータを取得する（版は 1 で調べたもの）
V=16.24.1
mkdir -p data-raw/ddragon && echo $V > data-raw/ddragon/version.txt
for f in tft-champion tft-trait tft-item; do
  curl -s -A "tft-quiz-data-builder" -o data-raw/ddragon/$f.json \
    "https://ddragon.leagueoflegends.com/cdn/$V/data/ja_JP/$f.json"
  sleep 1
done

# 3. CommunityDragon のデータを取得する（前回から変わっていなければ取得しない）
curl -s --compressed -A "tft-quiz-data-builder" -z data-raw/ja_jp.json \
  -o data-raw/ja_jp.json https://raw.communitydragon.org/latest/cdragon/tft/ja_jp.json

# 4. クイズ用のデータを作る（セット番号とパッチは scripts/build_data.py の先頭で変える）
python3 -I scripts/build_data.py data-raw app/src/data/game.json

# 5. 画像を取得する（取得済みの画像は取得しない。1枚ごとに1秒待つ）
python3 -I scripts/fetch_icons.py $V app/src/data/game.icons.txt app/public/icons
```

画像は `app/public/icons` に保存して、リポジトリに含めます。公開したページは、この画像だけを使います。外部のサーバーには接続しません。
