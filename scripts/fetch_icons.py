"""クイズで使う画像を Data Dragon（Riot Games 公式）から取得し、リポジトリ内に保存する。

公開したページは、ここで保存した画像だけを使う。外部のサーバーには接続しない。

配信元のサーバーに負荷をかけないように、次のことを守る。
    - 1枚ずつ順番に取得し、取得のたびに間隔を空ける
    - 取得済みの画像はもう一度取得しない
    - 必要な画像（build_data.py が書き出した一覧）だけを取得する

使い方:
    python3 -I scripts/fetch_icons.py <Data Dragon の版> app/src/data/game.icons.txt app/public/icons
    例: python3 -I scripts/fetch_icons.py 16.24.1 app/src/data/game.icons.txt app/public/icons
"""

import os
import sys
import time
import urllib.request

WAIT_SECONDS = 1.0
USER_AGENT = "tft-quiz-data-builder"


def main(version: str, list_path: str, output_dir: str) -> None:
    base_url = f"https://ddragon.leagueoflegends.com/cdn/{version}/img/"
    with open(list_path, encoding="utf-8") as f:
        entries = [line.rstrip("\n").split("\t") for line in f if line.strip()]

    downloaded = 0
    skipped = 0
    failed = []
    for remote, local in entries:
        destination = os.path.join(output_dir, local)
        if os.path.exists(destination):
            skipped += 1
            continue
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        request = urllib.request.Request(base_url + remote, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                content = response.read()
            if not content.startswith(b"\x89PNG"):
                raise ValueError("PNG ではないデータが返されました")
            with open(destination, "wb") as f:
                f.write(content)
            downloaded += 1
        except Exception as error:  # 1枚の失敗で全体を止めない
            failed.append(f"{remote}: {error}")
        time.sleep(WAIT_SECONDS)

    print(f"新しく取得: {downloaded} 枚、取得済みのため省略: {skipped} 枚、失敗: {len(failed)} 枚")
    for line in failed:
        print("  失敗 " + line)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
