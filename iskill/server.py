"""FastAPI Web 后端（提供面试知识库 API + 本地无水印原图/视频静态流 + 生产构建前端托管）"""

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from pydantic import BaseModel as _PydanticBaseModel
from . import db
from .auth import get_auth_status
from .config import RAW_DIR, WEB_DIST_DIR, ensure_dirs
from .douyin_sync import sync_single_aweme
from .models import AnswerSaveInput, ExtractCommitBatch, QuestionUpdateInput


class AddSourceUrlRequest(_PydanticBaseModel):
    url: str
    download_video: bool = True


def create_app() -> FastAPI:
    ensure_dirs()
    db.init_db()

    app = FastAPI(
        title="InterviewSkills Knowledge Base API",
        description="抖音『面试』收藏夹 × Agent 协作面试知识库后端服务",
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # 挂载本地下载的图文/视频归档目录
    app.mount("/media", StaticFiles(directory=str(RAW_DIR)), name="media")

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {"ok": True, "auth": get_auth_status()}

    @app.get("/api/stats")
    def stats(
        item_type: str | None = Query(default=None),
        company: str | None = Query(default=None),
        category: str | None = Query(default=None),
    ) -> dict[str, Any]:
        return db.get_dashboard_stats(
            item_type=item_type, company=company, category=category
        )

    @app.get("/api/sources")
    def api_list_sources(
        status: str | None = Query(default=None),
        media_type: str | None = Query(default=None),
        summary: bool = Query(default=True),
        limit: int = Query(default=200, ge=1, le=1000),
        offset: int = Query(default=0, ge=0),
    ) -> list[dict[str, Any]]:
        if summary:
            return db.list_source_summaries(
                status=status, media_type=media_type, limit=limit, offset=offset
            )
        return db.list_sources(status=status, media_type=media_type, limit=limit)

    @app.post("/api/sources/add")
    def api_add_source_by_url(req: AddSourceUrlRequest) -> dict[str, Any]:
        if not req.url.strip():
            raise HTTPException(status_code=400, detail="请输入有效的抖音链接或分享口令")
        try:
            rec = sync_single_aweme(
                req.url.strip(),
                download_video=req.download_video,
                source_label="手动URL添加",
            )
            return {"ok": True, "source": rec}
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    @app.get("/api/sources/{aweme_id}")
    def api_get_source(aweme_id: str) -> dict[str, Any]:
        item = db.get_source(aweme_id)
        if not item:
            raise HTTPException(status_code=404, detail=f"未找到源作品 {aweme_id}")
        return item

    @app.delete("/api/sources/{aweme_id}/questions")
    def api_purge_source_questions(
        aweme_id: str,
        reset_pending: bool = Query(default=True),
        force: bool = Query(default=False),
    ) -> dict[str, Any]:
        if not db.get_source(aweme_id):
            raise HTTPException(status_code=404, detail=f"未找到源作品 {aweme_id}")
        res = db.delete_questions_batch(
            source_aweme_id=aweme_id,
            reset_source_pending=reset_pending,
            force=force,
        )
        return {"ok": True, **res}

    @app.get("/api/questions")
    def api_list_questions(
        company: str | None = Query(default=None),
        category: str | None = Query(default=None),
        tag: str | None = Query(default=None),
        status: str | None = Query(default=None),
        item_type: str | None = Query(default=None),
        starred_only: bool = Query(default=False),
        search: str | None = Query(default=None),
        source_aweme_id: str | None = Query(default=None),
        sort_by: str = Query(default="newest"),
        summary: bool = Query(default=True),
        limit: int = Query(default=500, ge=1, le=2000),
        offset: int = Query(default=0, ge=0),
    ) -> list[dict[str, Any]]:
        if summary:
            return db.list_question_summaries(
                company=company,
                category=category,
                tag=tag,
                status=status,
                item_type=item_type,
                starred_only=starred_only,
                search=search,
                source_aweme_id=source_aweme_id,
                sort_by=sort_by,
                limit=limit,
                offset=offset,
            )
        return db.list_questions(
            company=company,
            category=category,
            tag=tag,
            status=status,
            item_type=item_type,
            starred_only=starred_only,
            search=search,
            source_aweme_id=source_aweme_id,
            sort_by=sort_by,
            limit=limit,
        )

    @app.get("/api/questions/random")
    def api_random_question(
        company: str | None = Query(default=None),
        category: str | None = Query(default=None),
        tag: str | None = Query(default=None),
        status: str | None = Query(default=None),
        item_type: str | None = Query(default=None),
        starred_only: bool = Query(default=False),
        search: str | None = Query(default=None),
        exclude_id: int | None = Query(default=None),
    ) -> dict[str, Any]:
        q = db.get_random_question(
            company=company,
            category=category,
            tag=tag,
            status=status,
            item_type=item_type,
            starred_only=starred_only,
            search=search,
            exclude_id=exclude_id,
        )
        if not q:
            raise HTTPException(status_code=404, detail="当前筛选条件下没有可抽取的题目")
        return q

    @app.get("/api/questions/{question_id}")
    def api_get_question(question_id: int) -> dict[str, Any]:
        q = db.get_question(question_id)
        if not q:
            raise HTTPException(status_code=404, detail=f"未找到题目 #{question_id}")
        return q

    @app.patch("/api/questions/{question_id}")
    def api_update_question(
        question_id: int, patch: QuestionUpdateInput
    ) -> dict[str, Any]:
        if not db.get_question(question_id):
            raise HTTPException(status_code=404, detail=f"未找到题目 #{question_id}")
        db.update_question(question_id, patch)
        return db.get_question(question_id) or {}

    @app.put("/api/questions/{question_id}/answer")
    def api_save_answer(
        question_id: int, payload: AnswerSaveInput
    ) -> dict[str, Any]:
        if not db.get_question(question_id):
            raise HTTPException(status_code=404, detail=f"未找到题目 #{question_id}")
        db.save_answer(question_id, payload)
        return db.get_question(question_id) or {}

    @app.delete("/api/questions/{question_id}")
    def api_delete_question(question_id: int) -> dict[str, Any]:
        ok = db.delete_question(question_id)
        if not ok:
            raise HTTPException(status_code=404, detail=f"未找到题目 #{question_id}")
        return {"ok": True, "deleted_id": question_id}

    @app.post("/api/extract/commit")
    def api_extract_commit(batch: ExtractCommitBatch) -> dict[str, Any]:
        for aid in batch.replace_sources:
            db.delete_questions_batch(source_aweme_id=aid, force=False)
        inserted_ids = [db.insert_extracted_question(item) for item in batch.items]
        for aid in batch.mark_sources_extracted:
            db.update_source_status(aid, "extracted")
        for aid in batch.mark_sources_skipped:
            db.update_source_status(aid, "skipped")
        return {
            "ok": True,
            "inserted_count": len(inserted_ids),
            "question_ids": inserted_ids,
        }

    # 若前端已构建 dist，则自动托管 SPA 页面
    if WEB_DIST_DIR.exists():
        assets_dir = WEB_DIST_DIR / "assets"
        if assets_dir.exists():
            app.mount(
                "/assets", StaticFiles(directory=str(assets_dir)), name="web_assets"
            )

        @app.get("/{full_path:path}")
        def serve_spa(full_path: str):
            candidate = WEB_DIST_DIR / full_path
            if full_path and candidate.is_file():
                return FileResponse(str(candidate))
            index_html = WEB_DIST_DIR / "index.html"
            if index_html.is_file():
                return FileResponse(str(index_html))
            raise HTTPException(status_code=404, detail="Frontend dist not built yet")

    return app


app = create_app()
