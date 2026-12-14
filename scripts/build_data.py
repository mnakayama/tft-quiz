"""CommunityDragon の日本語データから、クイズで使うデータを作る。

使い方:
    python3 -I scripts/build_data.py data-raw/ja_jp.json app/src/data/game.json

出力するもの:
    - champions: チャンピオン（コスト、特性、スキル）
    - traits: 特性（発動人数、説明）
    - items: 素材と完成アイテム（合成レシピ、説明）
    - icons: 画像のパス（scripts/fetch_icons.py が使う）
"""

import json
import re
import sys

SET_NUMBER = "18"
SET_MUTATOR = "TFTSet18"

# 能力値の名前（データ上のキー → 表示名、パーセント表示かどうか）
STAT_LABELS = {
    "AD": ("攻撃力", True),
    "AP": ("魔力", False),
    "AS": ("攻撃速度", False),
    "Armor": ("物理防御", False),
    "MagicResist": ("魔法防御", False),
    "Health": ("体力", False),
    "Mana": ("マナ", False),
    "CritChance": ("クリティカル率", False),
}
STAT_PERCENT_UNIT = {"AS", "CritChance"}

ROLE_LABELS = {
    "ADTank": "物理タンク",
    "APTank": "魔法タンク",
    "ADCarry": "物理アタッカー",
    "APCarry": "魔法アタッカー",
    "ADCaster": "物理スキル型",
    "APCaster": "魔法スキル型",
    "ADFighter": "物理ファイター",
    "APFighter": "魔法ファイター",
    "ADSpecialist": "物理スペシャリスト",
    "APSpecialist": "魔法スペシャリスト",
}


def to_slug(api_name: str) -> str:
    """apiName を問題文で使う短い ID に変換する。例: DA_InfinityEdge → infinity_edge"""
    name = api_name
    for prefix in ("DA_Component_", "DA_18_", "DA_"):
        if name.startswith(prefix):
            name = name[len(prefix):]
            break
    name = re.sub(r"18(_[A-Za-z]+)?$", "", name)  # DA_Gromp18_AP → Gromp, DA_Lux18_Base → Lux
    name = name.replace("LeBlanc", "Leblanc").replace("GnarSmall", "Gnar")
    name = re.sub(r"_(AD|AP)$", "", name)
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name)
    name = re.sub(r"(?<=[A-Z])(?=[A-Z][a-z])", "_", name)
    return name.lower().replace("__", "_").strip("_")


def format_number(value: float) -> str:
    rounded = round(value, 1)
    if rounded == int(rounded):
        return str(int(rounded))
    return str(rounded)


def resolve_text(text: str | None, variables: dict) -> str:
    """ゲーム内の説明文の書式を、読みやすい文章に変換する。"""
    if not text:
        return ""
    lowered = {k.lower(): v for k, v in variables.items() if isinstance(v, (int, float))}

    def replace_variable(match: re.Match) -> str:
        expression = match.group(1)
        if ":" in expression or "." in expression.split("*")[0]:
            return ""  # ゲーム内部の参照なので表示しない
        multiplier = 1.0
        if "*" in expression:
            expression, factor = expression.split("*", 1)
            try:
                multiplier = float(factor)
            except ValueError:
                return "（数値）"
        value = lowered.get(expression.lower())
        if value is None:
            return "（数値）"
        return format_number(value * multiplier)

    text = re.sub(r"@([^@]+)@", replace_variable, text)
    text = re.sub(r"%i:[^%]+%", "", text)  # アイコン指定
    text = re.sub(r"\{\{[^}]+\}\}", "", text)  # 別の説明への参照
    text = text.replace("&nbsp;", " ").replace("\\r\\n", "\n").replace("\\n", "\n").replace("\r", "")
    text = re.sub(r"<br\s*/?>", "\n", text)
    text = re.sub(r"<[^>]+>", "", text)  # 色やキーワードのタグ
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    return text.strip()


def format_stats(effects: dict) -> list[str]:
    lines = []
    for key, (label, is_ratio) in STAT_LABELS.items():
        value = effects.get(key)
        if not isinstance(value, (int, float)) or value == 0:
            continue
        if is_ratio:
            lines.append(f"{label} +{format_number(value * 100)}%")
        elif key in STAT_PERCENT_UNIT:
            lines.append(f"{label} +{format_number(value)}%")
        else:
            lines.append(f"{label} +{format_number(value)}")
    return lines


def main(source_path: str, output_path: str) -> None:
    with open(source_path, encoding="utf-8") as f:
        data = json.load(f)

    set_data = next(s for s in data["setData"] if s.get("mutator") == SET_MUTATOR)
    all_items = {i["apiName"]: i for i in data["items"]}
    generic_items_by_name = {
        i["name"]: i
        for i in data["items"]
        if i["apiName"].startswith("TFT_Item_") and i.get("desc")
    }
    icons: set[str] = set()
    slugs: dict[str, str] = {}

    def register_slug(kind: str, api_name: str) -> str:
        slug = to_slug(api_name)
        key = f"{kind}:{slug}"
        if key in slugs and slugs[key] != api_name:
            raise SystemExit(f"ID が重複しています: {key} ({slugs[key]} と {api_name})")
        slugs[key] = api_name
        return slug

    # 特性
    traits = {}
    trait_slug_by_name = {}
    for trait in data["sets"][SET_NUMBER]["traits"]:
        slug = register_slug("trait", trait["apiName"])
        first_effect = trait["effects"][0]["variables"] if trait["effects"] else {}
        description = trait["desc"]
        # 発動段階ごとの行は、段階ごとの数値で置き換える
        tiers = []
        for effect in trait["effects"]:
            if isinstance(effect.get("minUnits"), int):
                tiers.append(effect["minUnits"])
        rows = re.findall(r"<row>(.*?)</row>", description)
        for row, effect in zip(rows, trait["effects"]):
            resolved_row = resolve_text(
                row.replace("@MinUnits@", str(effect["minUnits"])), effect["variables"]
            )
            description = description.replace(f"<row>{row}</row>", resolved_row, 1)
        traits[slug] = {
            "name": trait["name"],
            "tiers": tiers,
            "description": resolve_text(description, first_effect),
            "icon": trait["icon"],
        }
        trait_slug_by_name[trait["name"]] = slug
        icons.add(trait["icon"])

    # チャンピオン（特性を持つものだけがショップに出る）
    champions = {}
    for champion in set_data["champions"]:
        if not champion["traits"] or champion["cost"] not in (1, 2, 3, 4, 5):
            continue
        # 同じチャンピオンの別形態（例: ラックス (フェイ)）は除く
        if "(" in champion["name"]:
            continue
        slug = register_slug("champion", champion["apiName"])
        ability = champion.get("ability") or {}
        ability_variables = {}
        for variable in ability.get("variables", []):
            values = variable.get("value") or []
            if len(values) > 1:
                ability_variables[variable["name"]] = values[1]  # ★1の値
        stats = champion.get("stats") or {}
        champions[slug] = {
            "name": champion["name"],
            "cost": champion["cost"],
            "traits": [trait_slug_by_name[t] for t in champion["traits"] if t in trait_slug_by_name],
            "role": ROLE_LABELS.get(champion.get("role") or "", ""),
            "range": stats.get("range"),
            "ability": {
                "name": ability.get("name", ""),
                "description": resolve_text(ability.get("desc"), ability_variables),
            },
            "icon": champion["tileIcon"] or champion["squareIcon"],
        }
        icons.add(champions[slug]["icon"])

    # アイテム
    items = {}
    set_item_names = set(set_data["items"])
    components = sorted(
        {c for name in set_item_names if name.startswith("DA_") for c in all_items.get(name, {}).get("composition", [])}
    )
    for api_name in components:
        item = all_items[api_name]
        generic = generic_items_by_name.get(item["name"], {})
        slug = register_slug("item", api_name)
        items[slug] = {
            "name": item["name"],
            "kind": "component",
            "recipe": [],
            "stats": format_stats(generic.get("effects", {})),
            "description": "",
            "icon": item["icon"],
        }
        icons.add(item["icon"])

    for api_name in sorted(set_item_names):
        item = all_items.get(api_name)
        if not item or not api_name.startswith("DA_") or len(item["composition"]) != 2:
            continue
        generic = generic_items_by_name.get(item["name"], {})
        is_emblem = "Emblem" in api_name
        slug = register_slug("item", api_name)
        items[slug] = {
            "name": item["name"],
            "kind": "emblem" if is_emblem else "completed",
            "recipe": [to_slug(c) for c in item["composition"]],
            "stats": format_stats(generic.get("effects", {})),
            "description": resolve_text(generic.get("desc"), generic.get("effects", {})),
            "icon": item["icon"],
        }
        if is_emblem:
            trait_name = item["name"].removesuffix("の紋章")
            items[slug]["description"] = f"装備したチャンピオンが「{trait_name}」の特性を獲得する。"
            items[slug]["trait"] = trait_slug_by_name.get(trait_name, "")
        icons.add(item["icon"])

    output = {
        "set": SET_NUMBER,
        "source": "CommunityDragon (raw.communitydragon.org/latest/cdragon/tft/ja_jp.json)",
        "champions": champions,
        "traits": traits,
        "items": items,
    }
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=1)

    with open(output_path.replace(".json", ".icons.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(sorted(icons)) + "\n")

    print(f"チャンピオン {len(champions)} 体、特性 {len(traits)} 個、アイテム {len(items)} 個を書き出しました。")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
