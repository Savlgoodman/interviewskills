"""SQLite 数据库管理层（sources 收藏源作品表 + questions 面试题表）"""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import DB_PATH, ensure_dirs
from .models import AnswerSaveInput, ExtractedQuestionItem, QuestionUpdateInput


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sources (
    aweme_id TEXT PRIMARY KEY,
    collects_id TEXT DEFAULT '',
    collects_name TEXT DEFAULT '面试',
    media_type TEXT NOT NULL CHECK (media_type IN ('note', 'video')),
    url TEXT NOT NULL,
    desc_text TEXT DEFAULT '',
    tags_json TEXT DEFAULT '[]',
    author_name TEXT DEFAULT '',
    author_unique_id TEXT DEFAULT '',
    author_sec_uid TEXT DEFAULT '',
    published_at TEXT DEFAULT '',
    create_timestamp INTEGER DEFAULT 0,
    collection_order INTEGER DEFAULT 0,
    media_dir TEXT DEFAULT '',
    media_files_json TEXT DEFAULT '[]',
    cover_file TEXT DEFAULT '',
    extract_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (extract_status IN ('pending', 'extracted', 'skipped', 'failed')),
    extract_note TEXT DEFAULT '',
    synced_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sources_status ON sources(extract_status);
CREATE INDEX IF NOT EXISTS idx_sources_published ON sources(published_at DESC);

CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_aweme_id TEXT REFERENCES sources(aweme_id) ON DELETE SET NULL,
    source_image_indices_json TEXT DEFAULT '[]',
    item_type TEXT NOT NULL DEFAULT 'question'
        CHECK (item_type IN ('question', 'knowledge')),
    question_text TEXT NOT NULL,
    company TEXT NOT NULL DEFAULT '未注明',
    department_or_role TEXT,
    interview_round TEXT,
    question_date TEXT,
    category TEXT NOT NULL DEFAULT '综合',
    knowledge_tags_json TEXT DEFAULT '[]',
    author_reference TEXT,
    my_answer TEXT,
    discussion_notes TEXT,
    status TEXT NOT NULL DEFAULT 'todo'
        CHECK (status IN ('todo', 'discussing', 'done', 'review')),
    is_starred INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    answered_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_questions_company ON questions(company);
CREATE INDEX IF NOT EXISTS idx_questions_category ON questions(category);
CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
CREATE INDEX IF NOT EXISTS idx_questions_date ON questions(question_date DESC);
CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source_aweme_id);
"""


@contextmanager
def get_conn(db_path: Path = DB_PATH):
    ensure_dirs()
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path = DB_PATH) -> None:
    with get_conn(db_path) as conn:
        conn.executescript(SCHEMA_SQL)


def _row_to_source(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    d["tags"] = json.loads(d.pop("tags_json", "[]") or "[]")
    d["media_files"] = json.loads(d.pop("media_files_json", "[]") or "[]")
    return d


def _row_to_question(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    d["source_image_indices"] = json.loads(
        d.pop("source_image_indices_json", "[]") or "[]"
    )
    d["knowledge_tags"] = json.loads(d.pop("knowledge_tags_json", "[]") or "[]")
    d["is_starred"] = bool(d.get("is_starred", 0))
    if "source_media_files_json" in d:
        d["source_media_files"] = json.loads(
            d.pop("source_media_files_json") or "[]"
        )
    if "source_tags_json" in d:
        d["source_tags"] = json.loads(d.pop("source_tags_json") or "[]")
    return d


def get_existing_aweme_ids(db_path: Path = DB_PATH) -> set[str]:
    init_db(db_path)
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT aweme_id FROM sources").fetchall()
        return {r["aweme_id"] for r in rows}


def upsert_source(source: dict[str, Any], db_path: Path = DB_PATH) -> bool:
    """插入或更新源作品记录。返回是否为新增作品 (True=新增, False=已存在更新)。"""
    init_db(db_path)
    ts = now_iso()
    aweme_id = str(source["aweme_id"])
    with get_conn(db_path) as conn:
        existing = conn.execute(
            "SELECT aweme_id, extract_status FROM sources WHERE aweme_id = ?",
            (aweme_id,),
        ).fetchone()
        tags_json = json.dumps(source.get("tags", []), ensure_ascii=False)
        media_files_json = json.dumps(
            source.get("media_files", []), ensure_ascii=False
        )
        if existing is None:
            conn.execute(
                """
                INSERT INTO sources (
                    aweme_id, collects_id, collects_name, media_type, url,
                    desc_text, tags_json, author_name, author_unique_id, author_sec_uid,
                    published_at, create_timestamp, collection_order,
                    media_dir, media_files_json, cover_file,
                    extract_status, extract_note, synced_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    aweme_id,
                    source.get("collects_id", ""),
                    source.get("collects_name", "面试"),
                    source["media_type"],
                    source["url"],
                    source.get("desc_text", ""),
                    tags_json,
                    source.get("author_name", ""),
                    source.get("author_unique_id", ""),
                    source.get("author_sec_uid", ""),
                    source.get("published_at", ""),
                    int(source.get("create_timestamp", 0) or 0),
                    int(source.get("collection_order", 0) or 0),
                    source.get("media_dir", ""),
                    media_files_json,
                    source.get("cover_file", ""),
                    source.get("extract_status", "pending"),
                    source.get("extract_note", ""),
                    ts,
                    ts,
                ),
            )
            return True
        else:
            conn.execute(
                """
                UPDATE sources SET
                    collects_id = COALESCE(NULLIF(?, ''), collects_id),
                    collects_name = COALESCE(NULLIF(?, ''), collects_name),
                    desc_text = CASE WHEN ? != '' THEN ? ELSE desc_text END,
                    tags_json = CASE WHEN ? != '[]' THEN ? ELSE tags_json END,
                    author_name = CASE WHEN ? != '' THEN ? ELSE author_name END,
                    published_at = CASE WHEN ? != '' THEN ? ELSE published_at END,
                    media_dir = CASE WHEN ? != '' THEN ? ELSE media_dir END,
                    media_files_json = CASE WHEN ? != '[]' THEN ? ELSE media_files_json END,
                    cover_file = CASE WHEN ? != '' THEN ? ELSE cover_file END,
                    updated_at = ?
                WHERE aweme_id = ?
                """,
                (
                    source.get("collects_id", ""),
                    source.get("collects_name", ""),
                    source.get("desc_text", ""),
                    source.get("desc_text", ""),
                    tags_json,
                    tags_json,
                    source.get("author_name", ""),
                    source.get("author_name", ""),
                    source.get("published_at", ""),
                    source.get("published_at", ""),
                    source.get("media_dir", ""),
                    source.get("media_dir", ""),
                    media_files_json,
                    media_files_json,
                    source.get("cover_file", ""),
                    source.get("cover_file", ""),
                    ts,
                    aweme_id,
                ),
            )
            return False


def list_source_summaries(
    status: str | None = None,
    media_type: str | None = None,
    limit: int = 200,
    offset: int = 0,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    """轻量级收藏源列表（不携带长文全文，仅返回前 120 字预览与封面，详情按需单条加载）。"""
    init_db(db_path)
    clauses = []
    params: list[Any] = []
    if status:
        clauses.append("s.extract_status = ?")
        params.append(status)
    if media_type:
        clauses.append("s.media_type = ?")
        params.append(media_type)
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"""
        SELECT s.aweme_id,
               s.collects_id,
               s.collects_name,
               s.media_type,
               s.url,
               SUBSTR(COALESCE(s.desc_text, ''), 1, 120) AS desc_preview,
               s.author_name,
               s.author_unique_id,
               s.published_at,
               s.cover_file,
               s.media_files_json,
               s.extract_status,
               s.synced_at,
               (SELECT COUNT(*) FROM questions q WHERE q.source_aweme_id = s.aweme_id) AS question_count
        FROM sources s
        {where_sql}
        ORDER BY s.synced_at DESC, s.create_timestamp DESC
        LIMIT ? OFFSET ?
    """
    params.extend([limit, offset])
    with get_conn(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            mfiles = json.loads(d.pop("media_files_json", "[]") or "[]")
            d["media_count"] = len(mfiles)
            d["has_mp4"] = any(f.lower().endswith(".mp4") for f in mfiles)
            if not d.get("cover_file"):
                non_mp4 = next((f for f in mfiles if not f.lower().endswith(".mp4")), "")
                d["cover_file"] = non_mp4
            out.append(d)
        return out


def list_sources(
    status: str | None = None,
    media_type: str | None = None,
    limit: int = 100,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    init_db(db_path)
    clauses = []
    params: list[Any] = []
    if status:
        clauses.append("s.extract_status = ?")
        params.append(status)
    if media_type:
        clauses.append("s.media_type = ?")
        params.append(media_type)
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"""
        SELECT s.*,
               (SELECT COUNT(*) FROM questions q WHERE q.source_aweme_id = s.aweme_id) AS question_count
        FROM sources s
        {where_sql}
        ORDER BY s.synced_at DESC, s.create_timestamp DESC
        LIMIT ?
    """
    params.append(limit)
    with get_conn(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
        return [_row_to_source(r) for r in rows]


def get_source(aweme_id: str, db_path: Path = DB_PATH) -> dict[str, Any] | None:
    init_db(db_path)
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM sources WHERE aweme_id = ?", (aweme_id,)
        ).fetchone()
        if not row:
            return None
        res = _row_to_source(row)
        q_rows = conn.execute(
            "SELECT * FROM questions WHERE source_aweme_id = ? ORDER BY id ASC",
            (aweme_id,),
        ).fetchall()
        res["questions"] = [_row_to_question(qr) for qr in q_rows]
        return res


def update_source_status(
    aweme_id: str,
    status: str,
    note: str = "",
    db_path: Path = DB_PATH,
) -> bool:
    init_db(db_path)
    with get_conn(db_path) as conn:
        cur = conn.execute(
            "UPDATE sources SET extract_status = ?, extract_note = ?, updated_at = ? WHERE aweme_id = ?",
            (status, note, now_iso(), aweme_id),
        )
        return cur.rowcount > 0


def insert_extracted_question(
    item: ExtractedQuestionItem,
    db_path: Path = DB_PATH,
) -> int:
    """
    插入客观提取的条目：
    - item_type == 'question'（面试真题）：my_answer 强制为 NULL，status 强制为 'todo'（留白待讨论）。
    - item_type == 'knowledge'（面试知识点）：直接将多模态结构化提炼的 knowledge_content 存入正文，status 设为 'done'（直接阅读无需讨论）。
    若同一 source_aweme_id 下已存在相同标题（或对同一单知识点源作品重新深度提取），则更新知识正文或跳过重复插入。
    """
    init_db(db_path)
    ts = now_iso()
    is_knowledge = item.item_type == "knowledge"
    structured_body = (
        (item.knowledge_content or item.author_reference) if is_knowledge else None
    )
    initial_status = "done" if is_knowledge else "todo"
    answered_ts = ts if (is_knowledge and structured_body) else None

    with get_conn(db_path) as conn:
        # 自动回退 question_date 为原帖发布日期
        q_date = item.question_date
        if not q_date and item.source_aweme_id:
            s_row = conn.execute(
                "SELECT published_at FROM sources WHERE aweme_id = ?",
                (item.source_aweme_id,),
            ).fetchone()
            if s_row and s_row["published_at"]:
                q_date = s_row["published_at"][:10]

        dup = conn.execute(
            "SELECT id, item_type FROM questions WHERE source_aweme_id = ? AND question_text = ?",
            (item.source_aweme_id, item.question_text.strip()),
        ).fetchone()
        if dup:
            existing_id = int(dup["id"])
            if is_knowledge and structured_body:
                conn.execute(
                    """
                    UPDATE questions
                    SET item_type = 'knowledge',
                        my_answer = ?,
                        author_reference = COALESCE(?, author_reference),
                        knowledge_tags_json = ?,
                        category = ?,
                        status = 'done',
                        updated_at = ?,
                        answered_at = ?
                    WHERE id = ?
                    """,
                    (
                        structured_body,
                        item.author_reference,
                        json.dumps(item.knowledge_tags, ensure_ascii=False),
                        (item.category or "综合").strip(),
                        ts,
                        ts,
                        existing_id,
                    ),
                )
            return existing_id

        cur = conn.execute(
            """
            INSERT INTO questions (
                source_aweme_id, source_image_indices_json, item_type,
                question_text, company, department_or_role, interview_round,
                question_date, category, knowledge_tags_json,
                author_reference, my_answer, discussion_notes,
                status, is_starred, created_at, updated_at, answered_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 0, ?, ?, ?)
            """,
            (
                item.source_aweme_id or None,
                json.dumps(item.source_image_indices, ensure_ascii=False),
                item.item_type,
                item.question_text.strip(),
                (item.company or "未注明").strip(),
                item.department_or_role,
                item.interview_round,
                q_date,
                (item.category or "综合").strip(),
                json.dumps(item.knowledge_tags, ensure_ascii=False),
                item.author_reference,
                structured_body,
                initial_status,
                ts,
                ts,
                answered_ts,
            ),
        )
        return int(cur.lastrowid)


def list_question_summaries(
    company: str | None = None,
    category: str | None = None,
    status: str | None = None,
    item_type: str | None = None,
    starred_only: bool = False,
    search: str | None = None,
    source_aweme_id: str | None = None,
    sort_by: str = "newest",
    limit: int = 1000,
    offset: int = 0,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    """
    轻量级目录树索引查询：不返回 my_answer / author_reference / discussion_notes / source_desc_text 等大字段，
    仅返回左侧列表渲染所需的元信息与布尔标记，单条详情由 get_question(id) 按需加载。
    """
    init_db(db_path)
    clauses = []
    params: list[Any] = []
    if company:
        clauses.append("q.company = ?")
        params.append(company)
    if category:
        clauses.append("q.category = ?")
        params.append(category)
    if status:
        clauses.append("q.status = ?")
        params.append(status)
    if item_type:
        clauses.append("q.item_type = ?")
        params.append(item_type)
    if starred_only:
        clauses.append("q.is_starred = 1")
    if source_aweme_id:
        clauses.append("q.source_aweme_id = ?")
        params.append(source_aweme_id)
    if search:
        kw = f"%{search.strip()}%"
        clauses.append(
            "(q.question_text LIKE ? OR q.company LIKE ? OR q.category LIKE ? "
            "OR q.knowledge_tags_json LIKE ? OR COALESCE(q.my_answer, '') LIKE ? "
            "OR COALESCE(q.author_reference, '') LIKE ?)"
        )
        params.extend([kw, kw, kw, kw, kw, kw])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    order_map = {
        "newest": "COALESCE(q.question_date, '') DESC, q.id DESC",
        "oldest": "COALESCE(q.question_date, '') ASC, q.id ASC",
        "id_asc": "q.id ASC",
        "id_desc": "q.id DESC",
        "updated": "q.updated_at DESC",
    }
    order_sql = order_map.get(sort_by, order_map["newest"])

    sql = f"""
        SELECT q.id,
               q.source_aweme_id,
               q.item_type,
               q.question_text,
               q.company,
               q.department_or_role,
               q.interview_round,
               q.question_date,
               q.category,
               q.knowledge_tags_json,
               q.status,
               q.is_starred,
               q.updated_at,
               CASE WHEN q.author_reference IS NOT NULL AND q.author_reference != '' THEN 1 ELSE 0 END AS has_author_reference,
               CASE WHEN q.my_answer IS NOT NULL AND q.my_answer != '' THEN 1 ELSE 0 END AS has_my_answer
        FROM questions q
        {where_sql}
        ORDER BY {order_sql}
        LIMIT ? OFFSET ?
    """
    params.extend([limit, offset])
    with get_conn(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["knowledge_tags"] = json.loads(d.pop("knowledge_tags_json", "[]") or "[]")
            d["is_starred"] = bool(d.get("is_starred", 0))
            d["has_author_reference"] = bool(d.get("has_author_reference", 0))
            d["has_my_answer"] = bool(d.get("has_my_answer", 0))
            out.append(d)
        return out


def list_questions(
    company: str | None = None,
    category: str | None = None,
    status: str | None = None,
    item_type: str | None = None,
    starred_only: bool = False,
    search: str | None = None,
    source_aweme_id: str | None = None,
    sort_by: str = "newest",
    limit: int = 500,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    init_db(db_path)
    clauses = []
    params: list[Any] = []
    if company:
        clauses.append("q.company = ?")
        params.append(company)
    if category:
        clauses.append("q.category = ?")
        params.append(category)
    if status:
        clauses.append("q.status = ?")
        params.append(status)
    if item_type:
        clauses.append("q.item_type = ?")
        params.append(item_type)
    if starred_only:
        clauses.append("q.is_starred = 1")
    if source_aweme_id:
        clauses.append("q.source_aweme_id = ?")
        params.append(source_aweme_id)
    if search:
        kw = f"%{search.strip()}%"
        clauses.append(
            "(q.question_text LIKE ? OR q.company LIKE ? OR q.category LIKE ? "
            "OR q.knowledge_tags_json LIKE ? OR COALESCE(q.my_answer, '') LIKE ? "
            "OR COALESCE(q.author_reference, '') LIKE ?)"
        )
        params.extend([kw, kw, kw, kw, kw, kw])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    order_map = {
        "newest": "COALESCE(q.question_date, '') DESC, q.id DESC",
        "oldest": "COALESCE(q.question_date, '') ASC, q.id ASC",
        "id_asc": "q.id ASC",
        "id_desc": "q.id DESC",
        "updated": "q.updated_at DESC",
    }
    order_sql = order_map.get(sort_by, order_map["newest"])

    sql = f"""
        SELECT q.*,
               s.url AS source_url,
               s.media_type AS source_media_type,
               s.desc_text AS source_desc_text,
               s.author_name AS source_author_name,
               s.published_at AS source_published_at,
               s.media_dir AS source_media_dir,
               s.media_files_json AS source_media_files_json,
               s.tags_json AS source_tags_json
        FROM questions q
        LEFT JOIN sources s ON q.source_aweme_id = s.aweme_id
        {where_sql}
        ORDER BY {order_sql}
        LIMIT ?
    """
    params.append(limit)
    with get_conn(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
        return [_row_to_question(r) for r in rows]


def get_question(question_id: int, db_path: Path = DB_PATH) -> dict[str, Any] | None:
    init_db(db_path)
    sql = """
        SELECT q.*,
               s.url AS source_url,
               s.media_type AS source_media_type,
               s.desc_text AS source_desc_text,
               s.author_name AS source_author_name,
               s.published_at AS source_published_at,
               s.media_dir AS source_media_dir,
               s.media_files_json AS source_media_files_json,
               s.tags_json AS source_tags_json
        FROM questions q
        LEFT JOIN sources s ON q.source_aweme_id = s.aweme_id
        WHERE q.id = ?
    """
    with get_conn(db_path) as conn:
        row = conn.execute(sql, (question_id,)).fetchone()
        return _row_to_question(row) if row else None


def update_question(
    question_id: int,
    patch: QuestionUpdateInput,
    db_path: Path = DB_PATH,
) -> bool:
    init_db(db_path)
    fields = []
    params: list[Any] = []
    data = patch.model_dump(exclude_unset=True)
    for k, v in data.items():
        if k == "knowledge_tags":
            fields.append("knowledge_tags_json = ?")
            params.append(json.dumps(v or [], ensure_ascii=False))
        elif k == "is_starred":
            fields.append("is_starred = ?")
            params.append(1 if v else 0)
        else:
            fields.append(f"{k} = ?")
            params.append(v)
    if not fields:
        return False
    fields.append("updated_at = ?")
    params.append(now_iso())
    params.append(question_id)
    with get_conn(db_path) as conn:
        cur = conn.execute(
            f"UPDATE questions SET {', '.join(fields)} WHERE id = ?",
            params,
        )
        return cur.rowcount > 0


def save_answer(
    question_id: int,
    payload: AnswerSaveInput,
    db_path: Path = DB_PATH,
) -> bool:
    init_db(db_path)
    ts = now_iso()
    with get_conn(db_path) as conn:
        cur = conn.execute(
            """
            UPDATE questions
            SET my_answer = ?,
                discussion_notes = COALESCE(?, discussion_notes),
                status = ?,
                updated_at = ?,
                answered_at = ?
            WHERE id = ?
            """,
            (
                payload.my_answer,
                payload.discussion_notes,
                payload.status,
                ts,
                ts,
                question_id,
            ),
        )
        return cur.rowcount > 0


def delete_question(question_id: int, db_path: Path = DB_PATH) -> bool:
    init_db(db_path)
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM questions WHERE id = ?", (question_id,))
        return cur.rowcount > 0


def get_dashboard_stats(db_path: Path = DB_PATH) -> dict[str, Any]:
    init_db(db_path)
    with get_conn(db_path) as conn:
        total_sources = conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0]
        pending_sources = conn.execute(
            "SELECT COUNT(*) FROM sources WHERE extract_status = 'pending'"
        ).fetchone()[0]
        extracted_sources = conn.execute(
            "SELECT COUNT(*) FROM sources WHERE extract_status = 'extracted'"
        ).fetchone()[0]
        last_sync_row = conn.execute(
            "SELECT MAX(synced_at) FROM sources"
        ).fetchone()
        last_synced_at = last_sync_row[0] if last_sync_row else None

        total_questions = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
        exam_questions_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'question'"
        ).fetchone()[0]
        knowledge_points_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'knowledge'"
        ).fetchone()[0]
        # 待讨论 / 攻克进度仅针对『面试真题 (question)』统计，知识点无需讨论直接查阅！
        todo_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'question' AND status = 'todo'"
        ).fetchone()[0]
        discussing_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'question' AND status = 'discussing'"
        ).fetchone()[0]
        done_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'question' AND status = 'done'"
        ).fetchone()[0]
        review_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE item_type = 'question' AND status = 'review'"
        ).fetchone()[0]
        starred_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE is_starred = 1"
        ).fetchone()[0]

        companies = [
            {"name": r["company"], "count": r["cnt"]}
            for r in conn.execute(
                "SELECT company, COUNT(*) AS cnt FROM questions GROUP BY company ORDER BY cnt DESC, company ASC"
            ).fetchall()
        ]
        categories = [
            {"name": r["category"], "count": r["cnt"]}
            for r in conn.execute(
                "SELECT category, COUNT(*) AS cnt FROM questions GROUP BY category ORDER BY cnt DESC, category ASC"
            ).fetchall()
        ]
        timeline = [
            {"month": r["ym"], "count": r["cnt"]}
            for r in conn.execute(
                """
                SELECT SUBSTR(COALESCE(question_date, '未知'), 1, 7) AS ym, COUNT(*) AS cnt
                FROM questions
                GROUP BY ym
                ORDER BY ym DESC
                """
            ).fetchall()
        ]

        return {
            "sources": {
                "total": total_sources,
                "pending": pending_sources,
                "extracted": extracted_sources,
                "last_synced_at": last_synced_at,
            },
            "questions": {
                "total": total_questions,
                "question_type_count": exam_questions_count,
                "knowledge_type_count": knowledge_points_count,
                "todo": todo_count,
                "discussing": discussing_count,
                "done": done_count,
                "review": review_count,
                "starred": starred_count,
            },
            "companies": companies,
            "categories": categories,
            "timeline": timeline,
        }
