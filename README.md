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

データは次の4か所から取得します。配信元のサーバーに負荷をかけないように、必要なときだけ実行してください。

| 取得元 | 使うもの | 利用条件 |
|---|---|---|
| Data Dragon（Riot Games 公式） | チャンピオン、コスト、特性とアイテムの名前、画像 | Riot Games のファンコンテンツ方針 |
| League of Legends Wiki | どのチャンピオンがどの特性を持つか | CC BY-SA 3.0 |
| MetaTFT の日本語ファイル | スキル・特性・役割の、ゲーム内の公式日本語テキスト | 文章は Riot Games のもの。MetaTFT 独自の統計は使わない |
| CommunityDragon | アイテムの合成レシピと、全セット共通のアイテム説明 | 公開データ |

`app/src/data/game.json` のうち、チャンピオンの特性の対応は League of Legends Wiki のデータから作っています。この部分は CC BY-SA 3.0 です。

```sh
V=16.24.1   # Data Dragon の最新版（https://ddragon.leagueoflegends.com/api/versions.json の先頭）
UA="tft-quiz-data-builder"

# 1. Data Dragon
mkdir -p data-raw/ddragon && echo $V > data-raw/ddragon/version.txt
for f in tft-champion tft-trait tft-item; do
  curl -s -A "$UA" -o data-raw/ddragon/$f.json "https://ddragon.leagueoflegends.com/cdn/$V/data/ja_JP/$f.json"
  sleep 1
done

# 2. League of Legends Wiki（チャンピオンの特性）
mkdir -p data-raw/wiki
curl -s -A "$UA" "https://wiki.leagueoflegends.com/en-us/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&titles=Module:TFTUnitData/data&format=json" \
  | python3 -I -c "import json,sys; d=json.load(sys.stdin); print(list(d['query']['pages'].values())[0]['revisions'][0]['slots']['main']['*'])" \
  > data-raw/wiki/TFTUnitData_data.lua

# 3. MetaTFT の日本語ファイル（セット番号はファイル名に入っている）
mkdir -p data-raw/metatft
curl -s --compressed -A "$UA" -o data-raw/metatft/TFTSet19_latest_ja_jp.json https://data.metatft.com/lookups/TFTSet19_latest_ja_jp.json

# 4. CommunityDragon（前回から変わっていなければ取得しない）
curl -s --compressed -A "$UA" -z data-raw/ja_jp.json -o data-raw/ja_jp.json https://raw.communitydragon.org/latest/cdragon/tft/ja_jp.json

# 5. クイズ用のデータを作る（セット番号・パッチ・ファイル名は scripts/build_data.py の先頭で変える）
#    Wiki と MetaTFT で特性が食い違うと「注意:」が表示されるので、内容を確認する
python3 -I scripts/build_data.py data-raw app/src/data/game.json

# 6. 画像を取得する（取得済みの画像は取得しない。1枚ごとに1秒待つ）
python3 -I scripts/fetch_icons.py $V app/src/data/game.icons.txt app/public/icons
```

画像は `app/public/icons` に保存して、リポジトリに含めます。公開したページは、この画像だけを使います。外部のサーバーには接続しません。
