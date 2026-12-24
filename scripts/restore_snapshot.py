#!/usr/bin/env python3
"""
从 Git 同步的 JSON 快照（data/snapshots/）恢复数据到本地 SQLite 数据库（data/interview.db）。
关于图片与视频：
  - 默认仅恢复 SQLite 结构化数据，绝不自动联网下载任何图片或视频。
  - 若本地缺失媒体文件，脚本会提示缺失数量；仅当用户显式传入 --download-media 且在终端交互确认（输入 y）后，
    才会调用本地抖音下载器（需已登录 iskill auth login）按需拉取缺失的无水印图片与视频。

用法：
    python scripts/restore_snapshot.py                     # 安全合并恢复 SQLite 数据（推荐）
    python scripts/restore_snapshot.py --mode replace      # 清空本地库并严格按快照重建
    python scripts/restore_snapshot.py --download-media    # 恢复数据后，经交互确认补下缺失的图片/视频
"""

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from iskill.auth import get_auth_status
from iskill.config import DB_PATH
from iskill.douyin_sync import sync_collection, sync_single_aweme
from iskill.snapshot import (
    SNAPSHOT_DIR,
    check_missing_local_media,
    restore_db_from_snapshot,
)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="从 data/snapshots/ JSON 快照恢复本地 SQLite 数据库"
    )
    parser.add_argument(
        "--in-dir",
        type=Path,
        default=SNAPSHOT_DIR,
        help="JSON 快照所在目录（默认: data/snapshots）",
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=DB_PATH,
        help="目标 SQLite 数据库路径（默认: data/interview.db）",
    )
    parser.add_argument(
        "--mode",
        choices=["merge", "replace"],
        default="merge",
        help="恢复模式: merge=幂等合并保留本地新增（默认），replace=清空后严格按快照重建",
    )
    parser.add_argument(
        "--download-media",
        action="store_true",
        help="检查缺失的本地图片/视频，并在征得你的交互确认后通过抖音下载器补齐",
    )
    parser.add_argument(
        "--include-video",
        action="store_true",
        default=True,
        help="补下媒体时是否包含 mp4 视频（默认包含，传 --no-include-video 仅下图文与封面）",
    )
    parser.add_argument(
        "--no-include-video",
        action="store_false",
        dest="include_video",
        help="补下媒体时跳过 mp4 大文件，仅下图文与视频封面",
    )
    args = parser.parse_args()

    if args.mode == "replace" and args.db.exists():
        ans = input(
            f"[警告] 即将清空 {args.db} 并使用 {args.in_dir} 快照全量重建，确认继续吗？[y/N]: "
        ).strip().lower()
        if ans not in ("y", "yes"):
            print("已取消恢复操作。")
            sys.exit(0)

    res = restore_db_from_snapshot(
        snapshot_dir=args.in_dir,
        db_path=args.db,
        mode=args.mode,
    )
    print(
        f"[OK] SQLite 数据恢复完成 (模式: {res['mode']})！\n"
        f"     已恢复收藏源记录: {res['restored_sources']} 条\n"
        f"     已恢复真题与知识点: {res['restored_questions']} 条"
    )

    missing = check_missing_local_media(db_path=args.db)
    if not missing:
        print("[OK] 本地 data/raw/ 媒体文件完整，无需补下。")
        return

    print(
        f"\n[提示] 检测到本地 data/raw/ 中有 {len(missing)} 条源作品尚未下载图片/视频（Git 不存储二进制媒体）。"
    )
    if not args.download_media:
        print(
            "       如需通过抖音下载器自动补全本地图片与视频，请运行：\n"
            "       python scripts/restore_snapshot.py --download-media"
        )
        return

    # 严格征得用户明确同意后才执行联网下载
    confirm = input(
        f"\n是否同意调用本地抖音下载器为您补全这 {len(missing)} 条作品的图片/视频到本地 data/raw/？[y/N]: "
    ).strip().lower()
    if confirm not in ("y", "yes"):
        print("未获授权，已跳过媒体下载（纯文本题库与知识点仍可正常浏览）。")
        return

    st = get_auth_status()
    if not st["logged_in"]:
        print(
            "[提示] 当前尚未检测到本地抖音登录态，请先运行 `iskill auth login` 扫码登录后再执行媒体补全。"
        )
        sys.exit(1)

    print("正在通过收藏夹批量通道与单作品通道补全本地媒体（远端已过期失效的作品会自动跳过并保留快照文本）...")
    try:
        sync_collection(
            full=True,
            download_video=args.include_video,
            redownload_existing=True,
        )
    except Exception as exc:
        print(f"[提示] 收藏夹批量拉取提示: {exc}，将回退为逐条按需拉取...")

    still_missing = check_missing_local_media(db_path=args.db)
    if still_missing:
        ok_cnt = 0
        fail_cnt = 0
        for item in still_missing:
            try:
                sync_single_aweme(
                    item["aweme_id"],
                    download_video=args.include_video,
                )
                ok_cnt += 1
                print(f"  [补全成功] {item['aweme_id']} @{item['author_name']}")
            except Exception as exc:
                fail_cnt += 1
                print(
                    f"  [远端可能已失效，已保留本地快照文本] {item['aweme_id']}: {exc}"
                )
        print(f"单条补全结束：成功 {ok_cnt} 条，远端失效跳过 {fail_cnt} 条。")
    else:
        print("[OK] 全部本地图片与视频已补全完毕！")


if __name__ == "__main__":
    main()
