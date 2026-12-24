"""
SQLite <-> Git JSON 快照导出与恢复模块
- 导出时剔除机器相关的绝对路径（统一转为相对路径），并按主键确定性排序，使 Git diff 极度清晰。
- 严格不导出任何图片或视频二进制文件。
- 恢复时默认支持无损合并（merge）或全量覆盖（replace），且绝不在未经用户交互确认的情况下自动联网下载媒体文件。
"""

import json
import sqlite3
from pathlib import Path
from typing import Any, Literal

from . import db
from .config import DATA_DIR, DB_PATH, RAW_DIR, ensure_dirs

SNAPSHOT_DIR = DATA_DIR / "snapshots"
SOURCES_SNAPSHOT_FILE = SNAPSHOT_DIR / "sources.json"
QUESTIONS_SNAPSHOT_FILE = SNAPSHOT_DIR / "questions.json"
MANIFEST_SNAPSHOT_FILE = SNAPSHOT_DIR / "manifest.json"


def _write_json_atomic(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    tmp.replace(path)


def export_db_to_snapshot(
    db_path: Path = DB_PATH,
    snapshot_dir: Path = SNAPSHOT_DIR,
) -> dict[str, Any]:
    """将本地 SQLite 数据库中的 sources 与 questions 导出为可随 Git 同步的标准 JSON 快照。"""
    ensure_dirs()
    db.init_db(db_path)
    snapshot_dir.mkdir(parents=True, exist_ok=True)

    sources_out: list[dict[str, Any]] = []
    questions_out: list[dict[str, Any]] = []

    with db.get_conn(db_path) as conn:
        # 按 aweme_id 升序确定性导出，保证每次 git diff 稳定无噪点
        s_rows = conn.execute(
            "SELECT * FROM sources ORDER BY collection_order ASC, aweme_id ASC"
        ).fetchall()
        for r in s_rows:
            d = dict(r)
            aid = d["aweme_id"]
            sources_out.append(
                {
                    "aweme_id": aid,
                    "collects_id": d.get("collects_id", ""),
                    "collects_name": d.get("collects_name", "面试"),
                    "media_type": d["media_type"],
                    "url": d["url"],
                    "desc_text": d.get("desc_text", ""),
                    "tags": json.loads(d.get("tags_json", "[]") or "[]"),
                    "author_name": d.get("author_name", ""),
                    "author_unique_id": d.get("author_unique_id", ""),
                    "author_sec_uid": d.get("author_sec_uid", ""),
                    "published_at": d.get("published_at", ""),
                    "create_timestamp": int(d.get("create_timestamp", 0) or 0),
                    "collection_order": int(d.get("collection_order", 0) or 0),
                    # 使用跨平台可移植相对路径，避免泄露本机绝对磁盘路径
                    "media_dir_rel": f"data/raw/{aid}",
                    "media_files": json.loads(d.get("media_files_json", "[]") or "[]"),
                    "cover_file": d.get("cover_file", ""),
                    "extract_status": d.get("extract_status", "pending"),
                    "extract_note": d.get("extract_note", ""),
                    "synced_at": d.get("synced_at", ""),
                    "updated_at": d.get("updated_at", ""),
                }
            )

        # 按 id 升序确定性导出全部真题与结构化知识点
        q_rows = conn.execute("SELECT * FROM questions ORDER BY id ASC").fetchall()
        for r in q_rows:
            d = dict(r)
            questions_out.append(
                {
                    "id": int(d["id"]),
                    "source_aweme_id": d.get("source_aweme_id"),
                    "source_image_indices": json.loads(
                        d.get("source_image_indices_json", "[]") or "[]"
                    ),
                    "item_type": d.get("item_type", "question"),
                    "question_text": d["question_text"],
                    "company": d.get("company", "未注明"),
                    "department_or_role": d.get("department_or_role"),
                    "interview_round": d.get("interview_round"),
                    "question_date": d.get("question_date"),
                    "category": d.get("category", "综合"),
                    "knowledge_tags": json.loads(
                        d.get("knowledge_tags_json", "[]") or "[]"
                    ),
                    "author_reference": d.get("author_reference"),
                    "my_answer": d.get("my_answer"),
                    "discussion_notes": d.get("discussion_notes"),
                    "status": d.get("status", "todo"),
                    "is_starred": bool(d.get("is_starred", 0)),
                    "created_at": d.get("created_at", ""),
                    "updated_at": d.get("updated_at", ""),
                    "answered_at": d.get("answered_at"),
                }
            )

    exam_cnt = sum(1 for q in questions_out if q["item_type"] == "question")
    kn_cnt = sum(1 for q in questions_out if q["item_type"] == "knowledge")
    answered_exam_cnt = sum(
        1
        for q in questions_out
        if q["item_type"] == "question" and bool(q.get("my_answer"))
    )

    manifest = {
        "schema_version": 1,
        "exported_at": db.now_iso(),
        "counts": {
            "sources_total": len(sources_out),
            "items_total": len(questions_out),
            "exam_questions": exam_cnt,
            "knowledge_articles": kn_cnt,
            "exam_questions_answered": answered_exam_cnt,
        },
        "files": {
            "sources": "sources.json",
            "questions": "questions.json",
        },
        "note": "仅同步结构化文本与元数据，不包含图片与视频二进制文件（媒体文件可在本地经用户同意后通过抖音下载器自动拉取）。",
    }

    _write_json_atomic(snapshot_dir / "sources.json", sources_out)
    _write_json_atomic(snapshot_dir / "questions.json", questions_out)
    _write_json_atomic(snapshot_dir / "manifest.json", manifest)

    return {
        "snapshot_dir": str(snapshot_dir),
        "manifest": manifest,
    }


def check_missing_local_media(db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    """检查数据库已登记的源作品中，有哪些在本地 data/raw/ 缺失媒体文件。"""
    db.init_db(db_path)
    missing: list[dict[str, Any]] = []
    with db.get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT aweme_id, media_type, url, author_name, desc_text, media_files_json, extract_status FROM sources WHERE extract_status != 'skipped'"
        ).fetchall()
        for r in rows:
            aid = r["aweme_id"]
            expected_files = json.loads(r["media_files_json"] or "[]")
            item_dir = RAW_DIR / aid
            if not expected_files:
                if not item_dir.exists():
                    missing.append(dict(r))
                continue
            if any(not (RAW_DIR / rel).exists() for rel in expected_files):
                missing.append(
                    {
                        "aweme_id": aid,
                        "media_type": r["media_type"],
                        "url": r["url"],
                        "author_name": r["author_name"],
                        "desc_preview": (r["desc_text"] or "").replace("\n", " ")[:50],
                    }
                )
    return missing


def restore_db_from_snapshot(
    snapshot_dir: Path = SNAPSHOT_DIR,
    db_path: Path = DB_PATH,
    mode: Literal["merge", "replace"] = "merge",
) -> dict[str, Any]:
    """
    从 Git 追踪的 JSON 快照恢复数据到本地 SQLite 数据库。
    - mode='merge'（默认，安全只增不删）：按主键合并插入或更新，保留本地新增记录。
    - mode='replace'：清空当前 SQLite 表后严格按快照全量重建（适合全新环境或回滚）。
    注意：此函数仅恢复 SQLite 数据，绝不擅自联网下载任何视频或图片！
    """
    sources_file = snapshot_dir / "sources.json"
    questions_file = snapshot_dir / "questions.json"
    if not sources_file.exists() or not questions_file.exists():
        raise FileNotFoundError(
            f"快照文件不完整，请确认 {sources_file} 与 {questions_file} 存在。"
        )

    sources_data: list[dict[str, Any]] = json.loads(
        sources_file.read_text(encoding="utf-8")
    )
    questions_data: list[dict[str, Any]] = json.loads(
        questions_file.read_text(encoding="utf-8")
    )

    ensure_dirs()
    db.init_db(db_path)
    ts = db.now_iso()

    restored_sources = 0
    restored_questions = 0

    with db.get_conn(db_path) as conn:
        if mode == "replace":
            conn.execute("DELETE FROM questions")
            conn.execute("DELETE FROM sources")

        for s in sources_data:
            aid = str(s["aweme_id"])
            local_media_dir = str((RAW_DIR / aid).resolve())
            conn.execute(
                """
                INSERT INTO sources (
                    aweme_id, collects_id, collects_name, media_type, url,
                    desc_text, tags_json, author_name, author_unique_id, author_sec_uid,
                    published_at, create_timestamp, collection_order,
                    media_dir, media_files_json, cover_file,
                    extract_status, extract_note, synced_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(aweme_id) DO UPDATE SET
                    collects_id = excluded.collects_id,
                    collects_name = excluded.collects_name,
                    media_type = excluded.media_type,
                    url = excluded.url,
                    desc_text = CASE WHEN excluded.desc_text != '' THEN excluded.desc_text ELSE sources.desc_text END,
                    tags_json = excluded.tags_json,
                    author_name = excluded.author_name,
                    author_unique_id = excluded.author_unique_id,
                    author_sec_uid = excluded.author_sec_uid,
                    published_at = excluded.published_at,
                    create_timestamp = excluded.create_timestamp,
                    collection_order = excluded.collection_order,
                    media_dir = excluded.media_dir,
                    media_files_json = CASE WHEN excluded.media_files_json != '[]' THEN excluded.media_files_json ELSE sources.media_files_json END,
                    cover_file = CASE WHEN excluded.cover_file != '' THEN excluded.cover_file ELSE sources.cover_file END,
                    extract_status = excluded.extract_status,
                    extract_note = excluded.extract_note,
                    updated_at = excluded.updated_at
                """,
                (
                    aid,
                    s.get("collects_id", ""),
                    s.get("collects_name", "面试"),
                    s["media_type"],
                    s["url"],
                    s.get("desc_text", ""),
                    json.dumps(s.get("tags", []), ensure_ascii=False),
                    s.get("author_name", ""),
                    s.get("author_unique_id", ""),
                    s.get("author_sec_uid", ""),
                    s.get("published_at", ""),
                    int(s.get("create_timestamp", 0) or 0),
                    int(s.get("collection_order", 0) or 0),
                    local_media_dir,
                    json.dumps(s.get("media_files", []), ensure_ascii=False),
                    s.get("cover_file", ""),
                    s.get("extract_status", "pending"),
                    s.get("extract_note", ""),
                    s.get("synced_at") or ts,
                    s.get("updated_at") or ts,
                ),
            )
            restored_sources += 1

        existing_source_ids = {
            row["aweme_id"]
            for row in conn.execute("SELECT aweme_id FROM sources").fetchall()
        }

        for q in questions_data:
            qid = int(q["id"])
            src_id = q.get("source_aweme_id")
            if src_id and src_id not in existing_source_ids:
                src_id = None
            conn.execute(
                """
                INSERT INTO questions (
                    id, source_aweme_id, source_image_indices_json, item_type,
                    question_text, company, department_or_role, interview_round,
                    question_date, category, knowledge_tags_json,
                    author_reference, my_answer, discussion_notes,
                    status, is_starred, created_at, updated_at, answered_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    source_aweme_id = COALESCE(excluded.source_aweme_id, questions.source_aweme_id),
                    source_image_indices_json = excluded.source_image_indices_json,
                    item_type = excluded.item_type,
                    question_text = excluded.question_text,
                    company = excluded.company,
                    department_or_role = excluded.department_or_role,
                    interview_round = excluded.interview_round,
                    question_date = excluded.question_date,
                    category = excluded.category,
                    knowledge_tags_json = excluded.knowledge_tags_json,
                    author_reference = COALESCE(excluded.author_reference, questions.author_reference),
                    my_answer = COALESCE(excluded.my_answer, questions.my_answer),
                    discussion_notes = COALESCE(excluded.discussion_notes, questions.discussion_notes),
                    status = excluded.status,
                    is_starred = excluded.is_starred,
                    updated_at = excluded.updated_at,
                    answered_at = COALESCE(excluded.answered_at, questions.answered_at)
                """,
                (
                    qid,
                    src_id,
                    json.dumps(q.get("source_image_indices", []), ensure_ascii=False),
                    q.get("item_type", "question"),
                    q["question_text"],
                    q.get("company", "未注明"),
                    q.get("department_or_role"),
                    q.get("interview_round"),
                    q.get("question_date"),
                    q.get("category", "综合"),
                    json.dumps(q.get("knowledge_tags", []), ensure_ascii=False),
                    q.get("author_reference"),
                    q.get("my_answer"),
                    q.get("discussion_notes"),
                    q.get("status", "todo"),
                    1 if q.get("is_starred") else 0,
                    q.get("created_at") or ts,
                    q.get("updated_at") or ts,
                    q.get("answered_at"),
                ),
            )
            restored_questions += 1

        # 修正 sqlite_sequence 自增水位线，防止后续新插入题目 ID 冲突
        max_id_row = conn.execute("SELECT MAX(id) FROM questions").fetchone()
        max_id = int(max_id_row[0] or 0)
        if max_id > 0:
            conn.execute("DELETE FROM sqlite_sequence WHERE name = 'questions'")
            conn.execute(
                "INSERT INTO sqlite_sequence (name, seq) VALUES ('questions', ?)",
                (max_id,),
            )

    missing_media = check_missing_local_media(db_path)
    return {
        "mode": mode,
        "restored_sources": restored_sources,
        "restored_questions": restored_questions,
        "missing_local_media_count": len(missing_media),
    }
