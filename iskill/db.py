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


_INITIALIZED_DBS: set[str] = set()


def init_db(db_path: Path = DB_PATH, force: bool = False) -> None:
    key = str(db_path.resolve())
    if not force and key in _INITIALIZED_DBS and db_path.exists():
        return
    with get_conn(db_path) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        conn.executescript(SCHEMA_SQL)
    _INITIALIZED_DBS.add(key)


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
    插入或覆盖更新客观提取的条目：
    - item_type == 'question'（面试真题）：my_answer 强制保持原有值（新增时为 NULL，status 为 'todo'）。
    - item_type == 'knowledge'（面试知识点）：直接将多模态结构化提炼的 knowledge_content 存入正文，status 设为 'done'。
    - 支持 overwrite_question_id 原地重提覆盖；且对单源单知识点的重提（即使润色修改了标题）自动原地更新，防止幽灵重复卡！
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
        q_date = item.question_date
        if not q_date and item.source_aweme_id:
            s_row = conn.execute(
                "SELECT published_at FROM sources WHERE aweme_id = ?",
                (item.source_aweme_id,),
            ).fetchone()
            if s_row and s_row["published_at"]:
                q_date = s_row["published_at"][:10]

        target_existing_id: int | None = None
        if item.overwrite_question_id:
            chk = conn.execute(
                "SELECT id FROM questions WHERE id = ?",
                (item.overwrite_question_id,),
            ).fetchone()
            if chk:
                target_existing_id = int(chk["id"])

        if target_existing_id is None and item.source_aweme_id:
            dup = conn.execute(
                "SELECT id FROM questions WHERE source_aweme_id = ? AND question_text = ?",
                (item.source_aweme_id, item.question_text.strip()),
            ).fetchone()
            if dup:
                target_existing_id = int(dup["id"])
            elif is_knowledge:
                # 若同一源作品下此前只有唯一 1 条 knowledge 记录，重提知识分析时原地覆盖（允许更新标题）
                kn_rows = conn.execute(
                    "SELECT id FROM questions WHERE source_aweme_id = ? AND item_type = 'knowledge'",
                    (item.source_aweme_id,),
                ).fetchall()
                if len(kn_rows) == 1:
                    target_existing_id = int(kn_rows[0]["id"])

        if target_existing_id is not None:
            if is_knowledge:
                conn.execute(
                    """
                    UPDATE questions
                    SET item_type = 'knowledge',
                        question_text = ?,
                        company = ?,
                        department_or_role = COALESCE(?, department_or_role),
                        interview_round = COALESCE(?, interview_round),
                        question_date = COALESCE(?, question_date),
                        category = ?,
                        knowledge_tags_json = ?,
                        source_image_indices_json = CASE WHEN ? != '[]' THEN ? ELSE source_image_indices_json END,
                        my_answer = COALESCE(?, my_answer),
                        author_reference = COALESCE(?, author_reference),
                        status = 'done',
                        updated_at = ?,
                        answered_at = COALESCE(?, answered_at)
                    WHERE id = ?
                    """,
                    (
                        item.question_text.strip(),
                        (item.company or "通用高频").strip(),
                        item.department_or_role,
                        item.interview_round,
                        q_date,
                        (item.category or "综合").strip(),
                        json.dumps(item.knowledge_tags, ensure_ascii=False),
                        json.dumps(item.source_image_indices, ensure_ascii=False),
                        json.dumps(item.source_image_indices, ensure_ascii=False),
                        structured_body,
                        item.author_reference,
                        ts,
                        answered_ts,
                        target_existing_id,
                    ),
                )
            else:
                # 真题重提：更新客观元数据，但绝不触碰用户已共创的 my_answer 与 status！
                conn.execute(
                    """
                    UPDATE questions
                    SET question_text = ?,
                        company = CASE WHEN ? != '未注明' THEN ? ELSE company END,
                        department_or_role = COALESCE(?, department_or_role),
                        interview_round = COALESCE(?, interview_round),
                        question_date = COALESCE(?, question_date),
                        category = CASE WHEN ? != '综合' THEN ? ELSE category END,
                        knowledge_tags_json = CASE WHEN ? != '[]' THEN ? ELSE knowledge_tags_json END,
                        source_image_indices_json = CASE WHEN ? != '[]' THEN ? ELSE source_image_indices_json END,
                        author_reference = COALESCE(?, author_reference),
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        item.question_text.strip(),
                        (item.company or "未注明").strip(),
                        (item.company or "未注明").strip(),
                        item.department_or_role,
                        item.interview_round,
                        q_date,
                        (item.category or "综合").strip(),
                        (item.category or "综合").strip(),
                        json.dumps(item.knowledge_tags, ensure_ascii=False),
                        json.dumps(item.knowledge_tags, ensure_ascii=False),
                        json.dumps(item.source_image_indices, ensure_ascii=False),
                        json.dumps(item.source_image_indices, ensure_ascii=False),
                        item.author_reference,
                        ts,
                        target_existing_id,
                    ),
                )
            return target_existing_id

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


def _build_question_filter_clauses(
    company: str | None = None,
    category: str | None = None,
    tag: str | None = None,
    status: str | None = None,
    item_type: str | None = None,
    starred_only: bool = False,
    search: str | None = None,
    source_aweme_id: str | None = None,
) -> tuple[list[str], list[Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if company:
        clauses.append("q.company = ?")
        params.append(company)
    if category:
        clauses.append("q.category = ?")
        params.append(category)
    if tag:
        clauses.append(
            "EXISTS (SELECT 1 FROM json_each(q.knowledge_tags_json) je WHERE LOWER(TRIM(je.value)) = LOWER(TRIM(?)))"
        )
        params.append(tag)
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
    return clauses, params


def list_question_summaries(
    company: str | None = None,
    category: str | None = None,
    tag: str | None = None,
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
    clauses, params = _build_question_filter_clauses(
        company=company,
        category=category,
        tag=tag,
        status=status,
        item_type=item_type,
        starred_only=starred_only,
        search=search,
        source_aweme_id=source_aweme_id,
    )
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
    tag: str | None = None,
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
    clauses, params = _build_question_filter_clauses(
        company=company,
        category=category,
        tag=tag,
        status=status,
        item_type=item_type,
        starred_only=starred_only,
        search=search,
        source_aweme_id=source_aweme_id,
    )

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


def get_random_question(
    company: str | None = None,
    category: str | None = None,
    tag: str | None = None,
    status: str | None = None,
    item_type: str | None = "question",
    starred_only: bool = False,
    search: str | None = None,
    exclude_id: int | None = None,
    db_path: Path = DB_PATH,
) -> dict[str, Any] | None:
    """按当前筛选范围随机抽取一道题（未显式指定项目拷打分类时，默认跳过个人简历项目母题，聚焦通用技术与场景设计题）。"""
    init_db(db_path)
    clauses, params = _build_question_filter_clauses(
        company=company,
        category=category,
        tag=tag,
        status=status,
        item_type=item_type,
        starred_only=starred_only,
        search=search,
    )
    if not category:
        base_clauses = clauses + ["q.category != '项目拷打'"]
    else:
        base_clauses = list(clauses)

    if exclude_id is not None:
        clauses_ex = base_clauses + ["q.id != ?"]
        params_ex = params + [exclude_id]
    else:
        clauses_ex, params_ex = base_clauses, params

    with get_conn(db_path) as conn:
        for cl, pr in ((clauses_ex, params_ex), (base_clauses, params), (clauses, params)):
            where_sql = f"WHERE {' AND '.join(cl)}" if cl else ""
            row = conn.execute(
                f"SELECT q.id FROM questions q {where_sql} ORDER BY RANDOM() LIMIT 1",
                pr,
            ).fetchone()
            if row:
                return get_question(int(row["id"]), db_path=db_path)
    return None


def update_question(
    question_id: int,
    patch: QuestionUpdateInput,
    db_path: Path = DB_PATH,
) -> bool:
    init_db(db_path)
    data = patch.model_dump(exclude_unset=True)
    clear_ans = bool(data.pop("clear_answer", False))
    demote_ans = bool(data.pop("demote_answer_to_reference", False))

    fields: list[str] = []
    params: list[Any] = []

    with get_conn(db_path) as conn:
        cur_q = conn.execute(
            "SELECT item_type, my_answer, author_reference, status FROM questions WHERE id = ?",
            (question_id,),
        ).fetchone()
        if not cur_q:
            return False

        # 若从 knowledge 转为 question，默认防止将未核验的 AI 提炼内容留在 my_answer 剧透用户
        if data.get("item_type") == "question" and cur_q["item_type"] == "knowledge":
            if demote_ans and cur_q["my_answer"] and not cur_q["author_reference"]:
                data["author_reference"] = cur_q["my_answer"]
                clear_ans = True
            if clear_ans and "status" not in data:
                data["status"] = "todo"

        for k, v in data.items():
            if k == "knowledge_tags":
                fields.append("knowledge_tags_json = ?")
                params.append(json.dumps(v or [], ensure_ascii=False))
            elif k == "source_image_indices":
                fields.append("source_image_indices_json = ?")
                params.append(json.dumps(v or [], ensure_ascii=False))
            elif k == "is_starred":
                fields.append("is_starred = ?")
                params.append(1 if v else 0)
            else:
                fields.append(f"{k} = ?")
                params.append(v)

        if clear_ans:
            fields.append("my_answer = NULL")
            fields.append("answered_at = NULL")

        if not fields:
            return False
        fields.append("updated_at = ?")
        params.append(now_iso())
        params.append(question_id)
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


def delete_questions_batch(
    ids: list[int] | None = None,
    source_aweme_id: str | None = None,
    reset_source_pending: bool = False,
    force: bool = False,
    db_path: Path = DB_PATH,
) -> dict[str, Any]:
    """
    按多个题目 ID 或按源作品 aweme_id 批量删除题目（纠错重提专用）。
    默认保护用户已共创回答的真题（item_type='question' 且 my_answer 非空）与星标题，除非 force=True。
    """
    init_db(db_path)
    clauses: list[str] = []
    params: list[Any] = []
    if ids:
        placeholders = ",".join("?" for _ in ids)
        clauses.append(f"id IN ({placeholders})")
        params.extend(ids)
    if source_aweme_id:
        clauses.append("source_aweme_id = ?")
        params.append(source_aweme_id)
    if not clauses:
        return {"deleted_count": 0, "protected_ids": []}

    where_target = " OR ".join(f"({c})" for c in clauses)
    with get_conn(db_path) as conn:
        matched = conn.execute(
            f"SELECT id, item_type, my_answer, is_starred FROM questions WHERE {where_target}",
            params,
        ).fetchall()
        protected_ids = [
            int(r["id"])
            for r in matched
            if not force
            and (
                bool(r["is_starred"])
                or (r["item_type"] == "question" and bool((r["my_answer"] or "").strip()))
            )
        ]
        deletable_ids = [
            int(r["id"]) for r in matched if int(r["id"]) not in set(protected_ids)
        ]
        deleted_count = 0
        if deletable_ids:
            ph = ",".join("?" for _ in deletable_ids)
            cur = conn.execute(f"DELETE FROM questions WHERE id IN ({ph})", deletable_ids)
            deleted_count = cur.rowcount

        if source_aweme_id and reset_source_pending:
            conn.execute(
                "UPDATE sources SET extract_status = 'pending', extract_note = '用户触发清空重提', updated_at = ? WHERE aweme_id = ?",
                (now_iso(), source_aweme_id),
            )

        return {
            "deleted_count": deleted_count,
            "deleted_ids": deletable_ids,
            "protected_ids": protected_ids,
            "source_reset_to_pending": bool(source_aweme_id and reset_source_pending),
        }


def get_dashboard_stats(
    item_type: str | None = None,
    company: str | None = None,
    category: str | None = None,
    db_path: Path = DB_PATH,
) -> dict[str, Any]:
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

        # 公司胶囊统计按当前视图的 item_type 隔离（面试真题视图仅统计 question，彻底修复串味！）
        comp_where = "WHERE item_type = ?" if item_type in ("question", "knowledge") else ""
        comp_params: list[Any] = [item_type] if item_type in ("question", "knowledge") else []
        companies = [
            {"name": r["company"], "count": r["cnt"]}
            for r in conn.execute(
                f"SELECT company, COUNT(*) AS cnt FROM questions {comp_where} GROUP BY company ORDER BY cnt DESC, company ASC",
                comp_params,
            ).fetchall()
        ]

        cat_clauses = []
        cat_params: list[Any] = []
        if item_type in ("question", "knowledge"):
            cat_clauses.append("item_type = ?")
            cat_params.append(item_type)
        if company:
            cat_clauses.append("company = ?")
            cat_params.append(company)
        cat_where = f"WHERE {' AND '.join(cat_clauses)}" if cat_clauses else ""
        categories = [
            {"name": r["category"], "count": r["cnt"]}
            for r in conn.execute(
                f"SELECT category, COUNT(*) AS cnt FROM questions {cat_where} GROUP BY category ORDER BY cnt DESC, category ASC",
                cat_params,
            ).fetchall()
        ]

        # 基于 Agent 赋予的词条（knowledge_tags_json）动态统计高频考点排行！
        tag_clauses = ["TRIM(je.value) != ''"]
        tag_params: list[Any] = []
        if item_type in ("question", "knowledge"):
            tag_clauses.append("q.item_type = ?")
            tag_params.append(item_type)
        if company:
            tag_clauses.append("q.company = ?")
            tag_params.append(company)
        if category:
            tag_clauses.append("q.category = ?")
            tag_params.append(category)
        tag_where = "WHERE " + " AND ".join(tag_clauses)
        hot_tags = [
            {"name": r["tag"], "count": r["cnt"]}
            for r in conn.execute(
                f"""
                SELECT TRIM(je.value) AS tag, COUNT(DISTINCT q.id) AS cnt
                FROM questions q, json_each(q.knowledge_tags_json) je
                {tag_where}
                GROUP BY tag
                HAVING cnt >= 2
                ORDER BY cnt DESC, tag ASC
                LIMIT 45
                """,
                tag_params,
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
            "hot_tags": hot_tags,
            "timeline": timeline,
        }
