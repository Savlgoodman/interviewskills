#!/usr/bin/env python3
"""
Agent 高权限自定义批处理脚本标准模板（位于 scripts/ops/）。
注意：scripts/ops/ 下的所有其他自写脚本均已被 .gitignore 忽略，Agent 可在此目录自由创建任务脚本执行大批量删改、词条归一化、跨帖去重等操作。

用法示例：
    python scripts/ops/my_batch_task.py --dry-run
    python scripts/ops/my_batch_task.py
"""

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from iskill.db import now_iso
from iskill.ops import batch_session


def main() -> None:
    parser = argparse.ArgumentParser(description="自定义高权限批量题库治理脚本")
    parser.add_argument("--dry-run", action="store_true", help="仅预览影响行数，不实际落盘")
    parser.add_argument(
        "--unlock-answered",
        action="store_true",
        help="解除已共创答案与星标题目的防误删写保护（仅在用户明确要求删改已答题目时开启）",
    )
    args = parser.parse_args()

    with batch_session(
        protect_answered=not args.unlock_answered,
        dry_run=args.dry_run,
    ) as conn:
        ts = now_iso()
        # 在此编写你的批量 SQL 或 Python 处理逻辑，例如：
        # cur = conn.execute("UPDATE questions SET company = ?, updated_at = ? WHERE company = ?", ("字节跳动", ts, "字节"))
        # print(f"影响行数: {cur.rowcount}")
        _ = (conn, ts)


if __name__ == "__main__":
    main()
