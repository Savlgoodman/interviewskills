#!/usr/bin/env python3
"""
将本地 SQLite 数据库（data/interview.db）导出为 Git 可追踪的 JSON 快照（data/snapshots/）。
注意：仅导出结构化文本、题目、共创解析与源元数据，不包含任何图片和视频二进制文件。

用法：
    python scripts/export_snapshot.py
"""

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from iskill.config import DB_PATH
from iskill.snapshot import SNAPSHOT_DIR, export_db_to_snapshot


def main() -> None:
    parser = argparse.ArgumentParser(
        description="导出 SQLite 题库与知识点至 Git 同步目录 data/snapshots/"
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=DB_PATH,
        help="SQLite 数据库路径（默认: data/interview.db）",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=SNAPSHOT_DIR,
        help="JSON 快照输出目录（默认: data/snapshots）",
    )
    args = parser.parse_args()

    res = export_db_to_snapshot(db_path=args.db, snapshot_dir=args.out_dir)
    counts = res["manifest"]["counts"]
    print(f"[OK] 快照导出成功 -> {res['snapshot_dir']}")
    print(
        f"     收藏源元数据: {counts['sources_total']} 条 | "
        f"总条目: {counts['items_total']} 条 "
        f"(面试真题: {counts['exam_questions']}, 已共创: {counts['exam_questions_answered']}, "
        f"结构化知识点: {counts['knowledge_articles']})"
    )
    print("     现在可通过 `git add data/snapshots && git commit` 进行版本同步。")


if __name__ == "__main__":
    main()
