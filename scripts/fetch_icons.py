"""クイズで使う画像を CommunityDragon から取得する。

CommunityDragon のサーバーに負荷をかけないように、次のことを守る。
    - 1枚ずつ順番に取得し、取得のたびに間隔を空ける
    - 取得済みの画像はもう一度取得しない
    - 必要な画像（build_data.py が書き出した一覧）だけを取得する

使い方:
    python3 -I scripts/fetch_icons.py app/src/data/game.icons.txt app/public/icons
"""

import os
import sys
import time
import urllib.request

BASE_URL = "https://raw.communitydragon.org/latest/game/"
WAIT_SECONDS = 1.0
USER_AGENT = "tft-quiz-data-builder"


def icon_url(path: str) -> str:
    return BASE_URL + path.lower().replace(".tex", ".png")


def local_path(output_dir: str, path: str) -> str:
    return os.path.join(output_dir, path.lower().replace(".tex", ".png"))


def main(list_path: str, output_dir: str) -> None:
    with open(list_path, encoding="utf-8") as f:
        paths = [line.strip() for line in f if line.strip()]

    downloaded = 0
    skipped = 0
    failed = []
    for path in paths:
        destination = local_path(output_dir, path)
        if os.path.exists(destination):
            skipped += 1
            continue
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        request = urllib.request.Request(icon_url(path), headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                content = response.read()
            if not content.startswith(b"\x89PNG"):
                raise ValueError("PNG ではないデータが返されました")
            with open(destination, "wb") as f:
                f.write(content)
            downloaded += 1
        except Exception as error:  # 1枚の失敗で全体を止めない
            failed.append(f"{path}: {error}")
        time.sleep(WAIT_SECONDS)

    print(f"新しく取得: {downloaded} 枚、取得済みのため省略: {skipped} 枚、失敗: {len(failed)} 枚")
    for line in failed:
        print("  失敗 " + line)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
