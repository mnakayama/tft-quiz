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

データは CommunityDragon から取得します。サーバーに負荷をかけないように、必要なときだけ実行してください。

```sh
# 1. 日本語データを取得する（前回から変わっていなければ取得しない）
curl -s --compressed -A "tft-quiz-data-builder" -z data-raw/ja_jp.json \
  -o data-raw/ja_jp.json https://raw.communitydragon.org/latest/cdragon/tft/ja_jp.json

# 2. クイズ用のデータを作る（セット番号は scripts/build_data.py の SET_NUMBER で変える）
python3 -I scripts/build_data.py data-raw/ja_jp.json app/src/data/game.json

# 3. 画像を取得する（取得済みの画像は取得しない。1枚ごとに1秒待つ）
python3 -I scripts/fetch_icons.py app/src/data/game.icons.txt app/public/icons
```
