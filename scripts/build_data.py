"""クイズで使うゲームデータを作る。

データの取り方:
    - Data Dragon（Riot Games 公式）: 今のセットのチャンピオン、コスト、特性の名前、アイテムの名前、画像
    - CommunityDragon: アイテムの合成レシピと、全セット共通のアイテム説明
      （CommunityDragon が今のセットに対応していない間は、前のセットのレシピを使う。
       基本アイテムのレシピは、何年も変わっていない）

使い方:
    python3 -I scripts/build_data.py data-raw app/src/data/game.json

data-raw には次のファイルを置く（取得方法は README.md を参照）:
    data-raw/ddragon/tft-champion.json, tft-trait.json, tft-item.json, version.txt
    data-raw/ja_jp.json（CommunityDragon）
"""

import json
import os
import re
import sys

SET_NUMBER = "19"
PATCH = "19.1c"

# パッチ 19.1 で効果が大きく変わったアイテム。共通データの説明は古いので表示しない
CHANGED_IN_PATCH = {
    "DA_Bloodthirster",
    "DA_BlueBuff",
    "DA_Crownguard",
    "DA_Deathblade",
    "DA_RabadonsDeathcap",
    "DA_TitansResolve",
    "DA_IonicSpark",
    "DA_SpearOfShojin",
}

METATFT_FILE = "metatft/TFTSet19_latest_ja_jp.json"
WIKI_UNIT_FILE = "wiki/TFTUnitData_data.lua"

# Wiki の見出し名が、ゲーム内の英語名と違うチャンピオン
WIKI_NAME_OVERRIDES = {
    "DA_Akali_TrueDamage19": "Akali True Damage",
    "DA_AkaliKDA19": "Akali",
}


def parse_wiki_unit_traits(lua_text: str, set_number: str) -> dict[str, list[str]]:
    """Wiki の Module:TFTUnitData/data から、指定したセットのチャンピオンと特性（英語名）を取り出す。"""
    starts = [(m.start(), m.group(1)) for m in re.finditer(r'\n  \["([^"]+)"\] = \{', lua_text)]
    result = {}
    for index, (position, name) in enumerate(starts):
        end = starts[index + 1][0] if index + 1 < len(starts) else len(lua_text)
        block = lua_text[position:end]
        match = re.search(r"\[%s\] = \{(.*?)\n      \}," % set_number, block, re.S)
        if not match:
            continue
        body = match.group(1)
        traits = []
        for key in ("origin", "class"):
            found = re.search(r'\["%s"\] = \{([^}]*)\}' % key, body)
            if found:
                traits += re.findall(r'"([^"]+)"', found.group(1))
        result[name] = traits
    return result


def curve_value(table: dict, row: str, column: str | None, raw: bool = True):
    """ゲームの数値表から値を取り出す。表にない列は、前後の値を直線でつないで計算する。"""
    points = table.get(row)
    if not points:
        return None
    x = float(column or 1)
    points = sorted((float(p[0]), float(p[1])) for p in points)
    if x <= points[0][0]:
        return points[0][1]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            return y0 if x1 == x0 else y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return points[-1][1]


def resolve_game_text(text: str | None, lookup) -> str:
    """ゲーム内の説明文（日本語）の書式を、数値を埋めた読みやすい文章に変換する。

    lookup(row, column) は、数値（float）、★1/★2/★3の数値のリスト、表示用の文字列、None のどれかを返す。
    """
    if not text:
        return ""

    def fill(match: re.Match) -> str:
        tag = match.group(0)
        row = re.search(r'(?:row|attributeI[Dd])="([^"]+)"', tag)
        if not row:
            return ""
        column = re.search(r'column="([^"]+)"', tag)
        is_percent = 'format="percent"' in tag
        value = lookup(row.group(1), column.group(1) if column else None)
        if value is None:
            return "（数値）"
        if isinstance(value, str):
            return value
        values = value if isinstance(value, list) else [value]
        if is_percent:
            texts = [format_number(v * 100) + "%" for v in values]
        else:
            texts = [format_number(v) for v in values]
        return texts[0] if len(set(texts)) == 1 else "/".join(texts)

    text = re.sub(r"<TFT(?:CurveTable|Attribute)\b[^>]*/>", fill, text)
    text = re.sub(r"<img[^>]*/>", "", text)
    text = text.replace("\r\n", "\n").replace("\r", "")
    text = re.sub(r"<br\s*/?>", "\n", text)
    text = re.sub(r"</?[A-Za-z][^>]*>", "", text)
    text = text.replace("</>", "")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


# 同じ名前のチャンピオンを見分けるための表示名
NAME_OVERRIDES = {
    "DA_Akali_TrueDamage19": "アカリ（True Damage）",
    "DA_AkaliKDA19": "アカリ（K/DA）",
}

STAT_LABELS = {
    "AD": ("攻撃力", "ratio"),
    "AP": ("魔力", "plain"),
    "AS": ("攻撃速度", "percent"),
    "Armor": ("物理防御", "plain"),
    "MagicResist": ("魔法防御", "plain"),
    "Health": ("体力", "plain"),
    "Mana": ("マナ", "plain"),
    "CritChance": ("クリティカル率", "percent"),
}


def to_slug(api_name: str) -> str:
    """ID を問題文で使う短い ID に変換する。例: DA_Component_BFSword → bf_sword, DA_Ahri19 → ahri"""
    name = api_name
    for prefix in ("DA_Component_", "DA_19_", "DA_"):
        if name.startswith(prefix):
            name = name[len(prefix):]
            break
    name = name.replace("19", "")
    name = name.replace("KSante", "Ksante").replace("DrMundo", "Drmundo")
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name)
    name = re.sub(r"(?<=[A-Z])(?=[A-Z][a-z])", "_", name)
    return re.sub(r"_+", "_", name.lower()).strip("_")


def format_number(value: float) -> str:
    rounded = round(value, 1)
    return str(int(rounded)) if rounded == int(rounded) else str(rounded)


def resolve_text(text: str | None, variables: dict) -> str:
    """ゲーム内の説明文の書式を、読みやすい文章に変換する。"""
    if not text:
        return ""
    lowered = {k.lower(): v for k, v in variables.items() if isinstance(v, (int, float))}

    def replace_variable(match: re.Match) -> str:
        expression = match.group(1)
        if ":" in expression or "." in expression.split("*")[0]:
            return ""
        multiplier = 1.0
        if "*" in expression:
            expression, factor = expression.split("*", 1)
            try:
                multiplier = float(factor)
            except ValueError:
                return "（数値）"
        value = lowered.get(expression.lower())
        return "（数値）" if value is None else format_number(value * multiplier)

    text = re.sub(r"@([^@]+)@", replace_variable, text)
    text = re.sub(r"%i:[^%]+%", "", text)
    text = re.sub(r"\{\{[^}]+\}\}", "", text)
    text = text.replace("&nbsp;", " ").replace("\\r\\n", "\n").replace("\\n", "\n").replace("\r", "")
    text = re.sub(r"<br\s*/?>", "\n", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    return text.strip()


def format_stats(effects: dict) -> list[str]:
    lines = []
    for key, (label, style) in STAT_LABELS.items():
        value = effects.get(key)
        if not isinstance(value, (int, float)) or value == 0:
            continue
        if style == "ratio":
            lines.append(f"{label} +{format_number(value * 100)}%")
        elif style == "percent":
            lines.append(f"{label} +{format_number(value)}%")
        else:
            lines.append(f"{label} +{format_number(value)}")
    return lines


def main(raw_dir: str, output_path: str) -> None:
    def load(path: str):
        with open(os.path.join(raw_dir, path), encoding="utf-8") as f:
            return json.load(f)

    dd_champions = load("ddragon/tft-champion.json")["data"]
    dd_traits = load("ddragon/tft-trait.json")["data"]
    dd_items = load("ddragon/tft-item.json")["data"]
    with open(os.path.join(raw_dir, "ddragon/version.txt"), encoding="utf-8") as f:
        ddragon_version = f.read().strip()
    cdragon = load("ja_jp.json")
    cd_items = {i["apiName"]: i for i in cdragon["items"]}
    generic_by_name = {
        i["name"]: i for i in cdragon["items"] if i["apiName"].startswith("TFT_Item_") and i.get("desc")
    }

    icons: list[tuple[str, str]] = []  # (Data Dragon 上のパス, 保存先の相対パス)
    slugs: dict[str, str] = {}

    def register(kind: str, api_name: str) -> str:
        slug = to_slug(api_name)
        key = f"{kind}:{slug}"
        if key in slugs and slugs[key] != api_name:
            raise SystemExit(f"ID が重複しています: {key}（{slugs[key]} と {api_name}）")
        slugs[key] = api_name
        return slug

    def icon(group: str, file_name: str) -> str:
        local = f"{group}/{file_name.lower()}"
        icons.append((f"{group}/{file_name}", local))
        return local

    # 日本語のゲーム内テキスト（MetaTFT が公開しているファイルのうち、Riot Games の公式テキストだけを使う）
    metatft = load(METATFT_FILE)
    mt_units = {u["apiName"]: u for u in metatft["units"]}
    mt_traits = {t["apiName"]: t for t in metatft["traits"]}
    mt_roles = dict(metatft["roleData"]) if isinstance(metatft["roleData"], list) else metatft["roleData"]
    trait_api_by_en = {t["en_name"].lower(): api for api, t in mt_traits.items()}

    # チャンピオンの特性（League of Legends Wiki、CC BY-SA 3.0）
    with open(os.path.join(raw_dir, WIKI_UNIT_FILE), encoding="utf-8") as f:
        wiki_traits = parse_wiki_unit_traits(f.read(), SET_NUMBER)

    # 特性
    traits = {}
    trait_slug_by_api = {}
    for api_name, trait in dd_traits.items():
        slug = register("trait", api_name)
        trait_slug_by_api[api_name] = slug
        mt_trait = mt_traits.get(api_name, {})
        tiers = [e["minUnits"] for e in mt_trait.get("effects", []) if isinstance(e.get("minUnits"), int)]
        rows = [
            resolve_game_text(e.get("desc"), lambda row, column: curve_value(mt_trait.get("curveTable") or {}, row, column))
            for e in mt_trait.get("effects", [])
            if e.get("desc")
        ]
        traits[slug] = {
            "name": trait["name"],
            "unique": "UniqueTrait" in api_name,
            "tiers": tiers if not ("UniqueTrait" in api_name) else [],
            "description": resolve_game_text(
                mt_trait.get("desc"), lambda row, column: curve_value(mt_trait.get("curveTable") or {}, row, column)
            ),
            "levels": [r for r in rows if r],
            "icon": icon("tft-trait", trait["image"]["full"]),
        }

    # チャンピオン
    champions = {}
    warnings = []
    for api_name, champion in dd_champions.items():
        slug = register("champion", api_name)
        unit = mt_units.get(api_name, {})
        wiki_name = WIKI_NAME_OVERRIDES.get(api_name, unit.get("en_name", ""))
        wiki_list = wiki_traits.get(wiki_name)
        if wiki_list is None:
            warnings.append(f"Wiki に {wiki_name}（{api_name}）の特性がありません")
            wiki_list = []
        trait_apis = []
        for en in wiki_list:
            api = trait_api_by_en.get(en.lower())
            if api is None:
                warnings.append(f"Wiki の特性名 {en} を特性 ID に対応づけられません（{api_name}）")
            else:
                trait_apis.append(api)
        # 確認のため、MetaTFT のデータとも突き合わせる（使うのは Wiki の対応）
        mt_list = [t for t in unit.get("traitApiNames", []) if "UniqueTrait" not in t]
        wiki_non_unique = [t for t in trait_apis if "UniqueTrait" not in t]
        if sorted(mt_list) != sorted(wiki_non_unique):
            warnings.append(f"特性の食い違い {api_name}: Wiki={wiki_non_unique} MetaTFT={mt_list}")
        # 1体だけが持つ特性は Wiki に載っていないことがあるので、ゲーム内データの特性名から補う
        for t in unit.get("traitApiNames", []):
            if "UniqueTrait" in t and t not in trait_apis:
                trait_apis.append(t)

        ability = unit.get("ability") or {}
        values = {**(unit.get("curveTable") or {}), **(unit.get("curveValues") or {})}
        attributes = ability.get("attributeValues") or unit.get("attributeValues") or {}

        def lookup(row: str, column: str | None, values=values, attributes=attributes):
            if row in attributes:
                stars = attributes[row][:3]
                return "/".join(format_number(v) for v in stars) if len(set(stars)) > 1 else format_number(stars[0])
            if row in values:
                stars = [curve_value(values, row, str(star), raw=True) for star in (1, 2, 3)]
                if any(v is None for v in stars):
                    return None
                return stars
            return None

        role = mt_roles.get(unit.get("role") or "", {})
        champions[slug] = {
            "name": NAME_OVERRIDES.get(api_name, champion["name"]),
            "cost": champion["cost"],
            "traits": [trait_slug_by_api[t] for t in trait_apis if t in trait_slug_by_api],
            "role": role.get("name", ""),
            "range": (unit.get("stats") or {}).get("range"),
            "ability": {
                "name": ability.get("name", ""),
                "description": resolve_game_text(ability.get("desc"), lookup),
            },
            "icon": icon("tft-champion", champion["image"]["icon"]),
        }

    for warning in warnings:
        print("注意: " + warning)

    # アイテム（素材と、素材2つで作れるアイテム）
    items = {}
    for api_name, item in dd_items.items():
        is_component = api_name.startswith("DA_Component_")
        recipe_source = cd_items.get(api_name, {}).get("composition") or []
        is_craftable = len(recipe_source) == 2 and all(c in dd_items for c in recipe_source)
        if not (is_component or is_craftable):
            continue
        slug = register("item", api_name)
        generic = generic_by_name.get(item["name"], {})
        changed = api_name in CHANGED_IN_PATCH
        items[slug] = {
            "name": item["name"],
            "kind": "component" if is_component else ("emblem" if "Emblem" in api_name else "completed"),
            "recipe": [to_slug(c) for c in recipe_source] if is_craftable else [],
            "stats": [] if changed else format_stats(generic.get("effects", {})),
            "description": "" if changed else resolve_text(generic.get("desc"), generic.get("effects", {})),
            "changedInPatch": changed,
            "icon": icon("tft-item", item["image"]["full"]),
        }

    output = {
        "set": SET_NUMBER,
        "patch": PATCH,
        "source": f"Data Dragon {ddragon_version} / CommunityDragon",
        "champions": champions,
        "traits": traits,
        "items": items,
    }
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=1)
    with open(output_path.replace(".json", ".icons.txt"), "w", encoding="utf-8") as f:
        f.write("".join(f"{remote}\t{local}\n" for remote, local in sorted(set(icons))))

    print(f"チャンピオン {len(champions)} 体、特性 {len(traits)} 個、アイテム {len(items)} 個を書き出しました。")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
