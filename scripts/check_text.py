"""問題データの日本語を確認する。

省略語や攻略コミュニティの俗語を見つけ、言い換えの候補を表示する。
決まりの詳細は .claude/skills/japanese-writing/SKILL.md を参照。

使い方:
    python3 -I scripts/check_text.py app/src/data/questions.json [他のファイル ...]

指摘が1件でもあれば終了コード 1 で終わる。
"""

import json
import re
import sys

# (見つける正規表現, 言い換えの候補)
RULES = [
    (r"スラム", "「アイテムをすぐに完成させる」と書く"),
    (r"ドンク", "「目的を決めずにゴールドを使い切ってショップを更新する」と書く"),
    (r"ピボット", "「構成を乗り換える」と書く"),
    (r"コンプ(?!リート)", "「構成」と書く"),
    (r"キャリー", "「主力のアタッカー」と書く"),
    (r"フォース", "「同じ構成を最初から決めて狙う」と書く"),
    (r"テンポ", "「盤面の強さを早めに上げること」と書く"),
    (r"エコン", "「経済」「ゴールドの管理」と書く"),
    (r"ロール(?!プレイ)", "「ショップを更新する」と書く"),
    (r"レベリング", "「レベルを上げる」と書く"),
    (r"ストリーク", "「連勝」「連敗」と書く"),
    (r"(?<![A-Za-z])BIS(?![A-Za-z])|(?<![A-Za-z])BiS(?![A-Za-z])", "「最適なアイテム」と書く"),
    (r"(?<![A-Za-z])(AD|AP|AS)(?![A-Za-z])", "「攻撃力」「魔力」「攻撃速度」と書く"),
    (r"ステ[0-9０-９]", "「ステージ」と省略せずに書く"),
    (r"(?<![A-Za-z])Lv\.?[0-9]", "「レベル」と書く"),
    (r"[0-9０-９]コス(?!ト)", "「コスト」と省略せずに書く"),
    (r"しないわけではない|なくはない", "二重否定を避ける"),
]

# 問題文として確認するキー（ID や画像パスは対象外）
TEXT_KEYS = {"question", "text", "conclusion", "usage", "principle", "label", "situationNote"}


def walk(value, path, results):
    if isinstance(value, dict):
        for key, child in value.items():
            child_path = f"{path}.{key}"
            if isinstance(child, str) and (key in TEXT_KEYS or path.endswith("wrongChoices")):
                results.append((child_path, child))
            else:
                walk(child, child_path, results)
    elif isinstance(value, list):
        for index, child in enumerate(value):
            walk(child, f"{path}[{index}]", results)


def check_sentence_length(text: str) -> list[str]:
    problems = []
    plain = re.sub(r"\{\{[^}]+\}\}", "〇〇", text)
    for sentence in re.split(r"(?<=[。？！])", plain):
        if len(sentence.strip()) > 80:
            problems.append(f"1文が長すぎます（{len(sentence.strip())}文字）。2文に分けてください: {sentence.strip()[:30]}…")
    return problems


def main(paths: list[str]) -> int:
    count = 0
    for file_path in paths:
        with open(file_path, encoding="utf-8") as f:
            data = json.load(f)
        texts = []
        walk(data, "", texts)
        for location, text in texts:
            plain = re.sub(r"\{\{[^}]+\}\}", "", text)
            for pattern, advice in RULES:
                for match in re.finditer(pattern, plain):
                    print(f"{file_path}{location}: 「{match.group(0)}」→ {advice}")
                    count += 1
            for problem in check_sentence_length(text):
                print(f"{file_path}{location}: {problem}")
                count += 1
    if count:
        print(f"\n指摘: {count} 件")
        return 1
    print("指摘はありません。")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
