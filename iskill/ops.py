"""
Agent 高权限批处理操作护栏（供 scripts/ops/*.py 调用）
- 提供单事务原子批处理上下文 `batch_session`。
- 默认启用「已共创心血锁（protect_answered=True）」：防止批量删题或清洗脚本误删/覆盖用户已讨论定稿的真题答案（my_answer）或星标题（is_starred），除非用户明确要求并传入 protect_answered=False。
- 提交前自动校验 JSON 列合法性与枚举值约束，防止脏数据导致前端渲染异常。
"""

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from . import db
from .config import DB_PATH

VALID_ITEM_TYPES = {"question", "knowledge"}
VALID_STATUSES = {"todo", "discussing", "done", "review"}


@contextmanager
def batch_session(
    *,
    protect_answered: bool = True,
    dry_run: bool = False,
    db_path: Path = DB_PATH,
) -> Iterator[sqlite3.Connection]:
    """
    在 scripts/ops/ 中编写大批量增删改脚本时的标准事务上下文。
    示例：
        with batch_session(protect_answered=True, dry_run=False) as conn:
            conn.execute("DELETE FROM questions WHERE ...")
    """
    db.init_db(db_path)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")

    # 记录事务前已共创/星标真题快照，用于防误删校验
    protected_snapshot: dict[int, tuple[str | None, int]] = {}
    if protect_answered:
        rows = conn.execute(
            """
            SELECT id, my_answer, is_starred
            FROM questions
            WHERE (item_type = 'question' AND my_answer IS NOT NULL AND TRIM(my_answer) != '')
               OR is_starred = 1
            """
        ).fetchall()
        protected_snapshot = {
            int(r["id"]): (r["my_answer"], int(r["is_starred"])) for r in rows
        }

    try:
        yield conn

        # 1. 校验受保护的已共创真题与星标题是否被意外删除或清空答案
        if protect_answered and protected_snapshot:
            for qid, (orig_ans, orig_star) in protected_snapshot.items():
                cur_row = conn.execute(
                    "SELECT item_type, my_answer, is_starred FROM questions WHERE id = ?",
                    (qid,),
                ).fetchone()
                if cur_row is None:
                    raise RuntimeError(
                        f"安全锁拦截：批量脚本试图删除受保护的已共创/星标题目 #{qid}！"
                        "如确系用户要求删除，请显式设置 protect_answered=False。"
                    )
                if (
                    orig_ans
                    and cur_row["item_type"] == "question"
                    and not (cur_row["my_answer"] or "").strip()
                ):
                    raise RuntimeError(
                        f"安全锁拦截：批量脚本试图清空已共创真题 #{qid} 的 my_answer！"
                        "如确系用户要求清空，请显式设置 protect_answered=False。"
                    )

        # 2. 校验全表 JSON 列与枚举字段完整性
        for row in conn.execute(
            "SELECT id, item_type, status, source_image_indices_json, knowledge_tags_json FROM questions"
        ).fetchall():
            if row["item_type"] not in VALID_ITEM_TYPES:
                raise ValueError(f"题目 #{row['id']} item_type 非法: {row['item_type']}")
            if row["status"] not in VALID_STATUSES:
                raise ValueError(f"题目 #{row['id']} status 非法: {row['status']}")
            for col in ("source_image_indices_json", "knowledge_tags_json"):
                val = json.loads(row[col] or "[]")
                if not isinstance(val, list):
                    raise ValueError(f"题目 #{row['id']} {col} 必须是 JSON 数组")

        if dry_run:
            conn.rollback()
            print("[DRY-RUN] 校验通过，已回滚预览事务（未实际落盘）。")
        else:
            conn.commit()
            print("[OK] 批处理事务校验通过并已提交落盘。")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
