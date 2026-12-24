"""
抖音收藏夹增量同步与图文/文章/视频归档引擎
底层集成 GitHub 开源项目 JoeanAmier/TikTokDownloader (DouK-Downloader) 的签名与接口模块。
"""

import asyncio
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

from . import db
from .auth import load_cookie_bundle
from .config import DEFAULT_COLLECTION_NAME, RAW_DIR, TIKTOK_DOWNLOADER_DIR, ensure_dirs


def _ensure_vendor_on_path() -> None:
    if not TIKTOK_DOWNLOADER_DIR.exists():
        raise RuntimeError(
            f"未找到开源下载引擎目录: {TIKTOK_DOWNLOADER_DIR}，请先克隆 JoeanAmier/TikTokDownloader"
        )
    v_str = str(TIKTOK_DOWNLOADER_DIR)
    if v_str not in sys.path:
        sys.path.insert(0, v_str)


class _QuietLogger:
    """替代 TikTokDownloader Testers 默认的详细调试 Logger，避免刷屏。"""

    def info(self, *args, **kwargs):
        pass

    def warning(self, *args, **kwargs):
        pass

    def error(self, *args, **kwargs):
        pass


def parse_article_markdown(aweme: dict[str, Any]) -> tuple[str, str]:
    """解析抖音长文/文章类型中的标题与 Markdown 正文。"""
    art = aweme.get("article_info")
    if not art or not isinstance(art, dict):
        return "", ""
    title = str(art.get("article_title") or "").strip()
    raw_content = art.get("article_content")
    md_text = ""
    if isinstance(raw_content, str) and raw_content.strip():
        try:
            parsed = json.loads(raw_content)
            md_text = str(
                parsed.get("markdown") or parsed.get("long_article_abstract") or ""
            ).strip()
        except Exception:
            md_text = raw_content.strip()
    elif isinstance(raw_content, dict):
        md_text = str(
            raw_content.get("markdown")
            or raw_content.get("long_article_abstract")
            or ""
        ).strip()
    if md_text:
        md_text = re.sub(r"(<br\s*/?>\s*){2,}", "\n\n", md_text)
        md_text = re.sub(r"<br\s*/?>", "\n", md_text).strip()
    return title, md_text


def extract_hashtags(aweme: dict[str, Any]) -> list[str]:
    tags: list[str] = []
    for extra in aweme.get("text_extra") or []:
        if isinstance(extra, dict) and extra.get("hashtag_name"):
            t = str(extra["hashtag_name"]).strip()
            if t and t not in tags:
                tags.append(t)
    if not tags:
        desc = str(aweme.get("desc") or "")
        for m in re.findall(r"#([^\s#]+)", desc):
            if m not in tags:
                tags.append(m)
    return tags


def pick_best_image_url(img_obj: dict[str, Any]) -> tuple[str, str]:
    """优先挑选无水印 JPEG 直链，其次 WebP 直链。返回 (url, ext)。"""
    candidates: list[str] = []
    for key in ("watermark_free_download_url_list", "url_list", "download_url_list"):
        lst = img_obj.get(key)
        if isinstance(lst, list):
            candidates.extend([u for u in lst if isinstance(u, str) and u.startswith("http")])
    for u in candidates:
        if ".jpeg" in u.lower() or ".jpg" in u.lower():
            return u, ".jpg"
    for u in candidates:
        if ".png" in u.lower():
            return u, ".png"
    if candidates:
        return candidates[0], ".webp"
    return "", ".jpg"


def pick_best_video_url(video_obj: dict[str, Any]) -> list[str]:
    priority = [
        "play_addr_h264_1080p",
        "play_addr_h264_720p",
        "play_addr_h264",
        "play_addr_265",
        "play_addr",
        "download_addr",
    ]
    urls: list[str] = []
    for key in priority:
        node = video_obj.get(key)
        if isinstance(node, dict):
            for u in node.get("url_list") or []:
                if isinstance(u, str) and u.startswith("http") and u not in urls:
                    urls.append(u)
    return urls


def _download_binary(
    client: httpx.Client,
    urls: list[str],
    dest: Path,
) -> bool:
    if dest.exists() and dest.stat().st_size > 256:
        return True
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    for url in urls:
        if not url:
            continue
        try:
            with client.stream("GET", url, follow_redirects=True, timeout=45.0) as resp:
                if resp.status_code in (200, 206):
                    with tmp.open("wb") as f:
                        for chunk in resp.iter_bytes(chunk_size=65536):
                            if chunk:
                                f.write(chunk)
                    if tmp.exists() and tmp.stat().st_size > 128:
                        tmp.replace(dest)
                        return True
        except Exception:
            continue
    if tmp.exists():
        tmp.unlink(missing_ok=True)
    return False


def archive_aweme_item(
    aweme: dict[str, Any],
    collects_id: str = "",
    collects_name: str = DEFAULT_COLLECTION_NAME,
    collection_order: int = 0,
    download_video: bool = False,
    cookie_str: str = "",
) -> dict[str, Any]:
    """将单条抖音作品（图文/长文/视频）下载归档至 data/raw/<aweme_id>/ 并写入 SQLite。"""
    ensure_dirs()
    aweme_id = str(aweme.get("aweme_id") or "").strip()
    if not aweme_id:
        raise ValueError("作品缺少 aweme_id")

    images = aweme.get("images") or []
    art_title, art_md = parse_article_markdown(aweme)
    video_obj_probe = aweme.get("video") or {}
    has_valid_video = bool(pick_best_video_url(video_obj_probe)) or bool(
        (video_obj_probe.get("cover") or {}).get("url_list")
    )

    item_dir = RAW_DIR / aweme_id
    existing_meta_file = item_dir / "meta.json"
    # 防过期覆盖保护：若远端作品已失效（无图文、无正文、无有效视频），且本地已有归档，绝不覆盖本地已保存的数据！
    if not images and not art_md and not has_valid_video and not aweme.get("desc"):
        if existing_meta_file.exists():
            cached = json.loads(existing_meta_file.read_text(encoding="utf-8"))
            cached["is_new"] = False
            cached["skipped_expired_overwrite"] = True
            return cached

    is_note = bool(images) or aweme.get("aweme_type") == 68 or bool(art_md)
    media_type = "note" if is_note else "video"
    url = f"https://www.douyin.com/{'note' if is_note else 'video'}/{aweme_id}"

    raw_desc = str(aweme.get("desc") or "").strip()
    parts = [p for p in (art_title, raw_desc, art_md) if p]
    # 去重合并简介与长文正文
    merged_parts: list[str] = []
    for p in parts:
        if not any(p in existing for existing in merged_parts):
            merged_parts.append(p)
    full_desc = "\n\n".join(merged_parts)

    author = aweme.get("author") or {}
    author_name = str(author.get("nickname") or "")
    author_uid = str(author.get("unique_id") or author.get("short_id") or "")
    author_sec_uid = str(author.get("sec_uid") or "")

    create_ts = int(aweme.get("create_time") or 0)
    published_at = (
        datetime.fromtimestamp(create_ts).strftime("%Y-%m-%d %H:%M:%S")
        if create_ts > 0
        else ""
    )
    tags = extract_hashtags(aweme)

    item_dir.mkdir(parents=True, exist_ok=True)
    if art_md:
        (item_dir / "article.md").write_text(
            f"# {art_title}\n\n{art_md}" if art_title else art_md,
            encoding="utf-8",
        )

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Referer": "https://www.douyin.com/",
    }
    if cookie_str:
        headers["Cookie"] = cookie_str

    media_files: list[str] = []
    cover_rel = ""

    with httpx.Client(headers=headers) as client:
        if is_note and images:
            img_dir = item_dir / "images"
            img_dir.mkdir(parents=True, exist_ok=True)
            tasks: list[tuple[int, list[str], Path, str]] = []
            for idx, img_obj in enumerate(images, 1):
                best_url, ext = pick_best_image_url(img_obj)
                all_urls = [best_url] + [
                    u
                    for u in (img_obj.get("url_list") or [])
                    if isinstance(u, str) and u != best_url
                ]
                fname = f"{idx:02d}{ext}"
                rel = f"{aweme_id}/images/{fname}"
                tasks.append((idx, all_urls, img_dir / fname, rel))

            with ThreadPoolExecutor(max_workers=6) as pool:
                futs = [
                    (idx, rel, pool.submit(_download_binary, client, urls, dest))
                    for idx, urls, dest, rel in tasks
                ]
                for _idx, rel, fut in sorted(futs, key=lambda x: x[0]):
                    if fut.result():
                        media_files.append(rel)
            if media_files:
                cover_rel = media_files[0]

        else:
            video_obj = aweme.get("video") or {}
            cover_node = (
                video_obj.get("origin_cover")
                or video_obj.get("cover")
                or video_obj.get("dynamic_cover")
                or {}
            )
            cover_urls = [
                u
                for u in (cover_node.get("url_list") or [])
                if isinstance(u, str) and u.startswith("http")
            ]
            if cover_urls:
                cover_dest = item_dir / "cover.jpg"
                if _download_binary(client, cover_urls, cover_dest):
                    cover_rel = f"{aweme_id}/cover.jpg"
                    media_files.append(cover_rel)

            if download_video:
                v_urls = pick_best_video_url(video_obj)
                if v_urls:
                    v_dest = item_dir / "video.mp4"
                    if _download_binary(client, v_urls, v_dest):
                        media_files.append(f"{aweme_id}/video.mp4")

    meta_record = {
        "aweme_id": aweme_id,
        "collects_id": collects_id,
        "collects_name": collects_name,
        "media_type": media_type,
        "url": url,
        "desc_text": full_desc,
        "raw_desc": raw_desc,
        "article_title": art_title,
        "has_article_markdown": bool(art_md),
        "tags": tags,
        "author_name": author_name,
        "author_unique_id": author_uid,
        "author_sec_uid": author_sec_uid,
        "published_at": published_at,
        "create_timestamp": create_ts,
        "collection_order": collection_order,
        "media_dir": str(item_dir),
        "media_files": media_files,
        "cover_file": cover_rel,
    }
    (item_dir / "meta.json").write_text(
        json.dumps(meta_record, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    is_new = db.upsert_source(meta_record)
    meta_record["is_new"] = is_new
    return meta_record


async def _setup_tiktok_downloader_params():
    _ensure_vendor_on_path()
    from src.interface.template import API
    from src.testers import Params

    cookie_str, cmap = load_cookie_bundle()
    if not cookie_str:
        raise RuntimeError("尚未检测到抖音登录 Cookie，请先运行 `iskill auth login` 扫码登录。")
    uifid = cmap.get("UIFID") or cmap.get("uifid") or ""
    ms_token = cmap.get("msToken") or ""

    params = Params()
    params.logger = _QuietLogger()
    params.timeout = 20
    params.uifid = uifid
    params.ms_token = ms_token
    API.params["uifid"] = uifid
    API.params["msToken"] = ms_token
    return params, cookie_str


async def list_remote_collections_async() -> list[dict[str, Any]]:
    _ensure_vendor_on_path()
    from src.interface.collects import Collects

    params, cookie_str = await _setup_tiktok_downloader_params()
    async with params:
        c = Collects(params, cookie=cookie_str, count=30)
        raw_cols = await c.run()
        result = []
        for item in raw_cols or []:
            result.append(
                {
                    "collects_id": str(
                        item.get("collects_id_str") or item.get("collects_id") or ""
                    ),
                    "collects_name": str(item.get("collects_name") or ""),
                    "total_number": int(item.get("total_number") or 0),
                }
            )
        return result


DEFAULT_LARGE_COLLECTION_WARN_THRESHOLD = 80


async def sync_default_favorites_async(
    full: bool = False,
    notes_only: bool = False,
    download_video: bool = True,
    limit: int | None = None,
    redownload_existing: bool = False,
    confirm_large: bool = False,
) -> dict[str, Any]:
    """
    同步抖音『默认全部收藏』（适用于尚未创建独立『面试』自定义收藏夹的用户）。
    由于默认收藏夹往往体量巨大且混杂非技术内容，未传 confirm_large (--yes) 时会先返回预警请求用户确认。
    注意：默认收藏 listcollection 接口分页顺序为 cursor=0（最新收藏） -> 往后翻页（较早收藏）。
    """
    if not confirm_large:
        return {
            "requires_confirmation": True,
            "collection_name": "默认收藏夹(全部收藏)",
            "collects_id": "default",
            "warning": (
                "你选择了同步『默认全部收藏夹』。默认收藏通常包含大量非技术/日常娱乐作品且数量庞大！"
                "强烈建议在抖音新建一个独立的『面试』收藏夹；若确认直接从默认收藏拉取，"
                "请征得用户同意后附带 `--yes`（并推荐搭配 `--limit 30` 仅拉取最近 30 条）重新执行。"
            ),
            "newly_archived_count": 0,
            "archived_items": [],
        }

    _ensure_vendor_on_path()
    from src.interface.collection import Collection

    params, cookie_str = await _setup_tiktok_downloader_params()
    existing_ids = db.get_existing_aweme_ids()

    effective_limit = limit if (limit is not None and limit > 0) else (None if full else 40)
    max_pages = 3 if effective_limit and effective_limit <= 40 else 15

    async with params:
        col = Collection(
            params,
            cookie=cookie_str,
            count=20,
            cursor=0,
            pages=max_pages,
        )
        fetched_items = await col.run()

    candidates: list[tuple[int, dict[str, Any]]] = []
    consecutive_existing = 0
    for idx, aw in enumerate(fetched_items or [], 1):
        aid = str(aw.get("aweme_id") or "")
        if not aid:
            continue
        if not redownload_existing and aid in existing_ids:
            consecutive_existing += 1
            if not full and consecutive_existing >= 20:
                break
            continue
        consecutive_existing = 0
        imgs = aw.get("images") or []
        _, art_md = parse_article_markdown(aw)
        is_note = bool(imgs) or aw.get("aweme_type") == 68 or bool(art_md)
        if notes_only and not is_note:
            continue
        candidates.append((idx, aw))
        if effective_limit is not None and len(candidates) >= effective_limit:
            break

    archived_records: list[dict[str, Any]] = []
    for order_idx, aw in candidates:
        rec = archive_aweme_item(
            aw,
            collects_id="default",
            collects_name="默认收藏夹",
            collection_order=order_idx,
            download_video=download_video,
            cookie_str=cookie_str,
        )
        archived_records.append(rec)

    return {
        "requires_confirmation": False,
        "collection_name": "默认收藏夹",
        "collects_id": "default",
        "remote_total": len(fetched_items or []),
        "start_cursor": 0,
        "fetched_count": len(fetched_items or []),
        "existing_in_db_before": len(existing_ids),
        "newly_archived_count": len(archived_records),
        "archived_items": [
            {
                "aweme_id": r["aweme_id"],
                "media_type": r["media_type"],
                "published_at": r["published_at"],
                "author_name": r["author_name"],
                "image_or_file_count": len(r["media_files"]),
                "desc_preview": (r["desc_text"] or "").replace("\n", " ")[:80],
                "url": r["url"],
            }
            for r in archived_records
        ],
    }


async def sync_collection_async(
    collection_name: str = DEFAULT_COLLECTION_NAME,
    use_default_collection: bool = False,
    full: bool = False,
    notes_only: bool = False,
    download_video: bool = True,
    limit: int | None = None,
    redownload_existing: bool = False,
    max_warn_threshold: int = DEFAULT_LARGE_COLLECTION_WARN_THRESHOLD,
    confirm_large: bool = False,
) -> dict[str, Any]:
    """
    增量（默认）或全量拉取指定抖音收藏夹（或回退使用默认收藏夹），并使用 TikTokDownloader 开源接口下载归档到本地。
    内置两道保护：
    1. 只增不删（远端过期或取消收藏绝不删除/覆盖本地已存记录）；
    2. 收藏夹体量过大或使用默认收藏夹时，未传 confirm_large (--yes) 会先返回预警提示用户确认。
    """
    if use_default_collection or collection_name.strip().lower() in (
        "default",
        "默认",
        "默认收藏夹",
        "全部收藏",
    ):
        return await sync_default_favorites_async(
            full=full,
            notes_only=notes_only,
            download_video=download_video,
            limit=limit,
            redownload_existing=redownload_existing,
            confirm_large=confirm_large,
        )

    _ensure_vendor_on_path()
    from src.interface.collects import Collects, CollectsDetail

    params, cookie_str = await _setup_tiktok_downloader_params()
    existing_ids = db.get_existing_aweme_ids()

    async with params:
        c = Collects(params, cookie=cookie_str, count=30)
        cols = await c.run()
        target = next(
            (x for x in (cols or []) if x.get("collects_name") == collection_name),
            None,
        )
        if not target:
            available = [
                f"{x.get('collects_name')}({x.get('total_number', 0)}条)"
                for x in (cols or [])
            ]
            raise RuntimeError(
                f"未找到名为『{collection_name}』的自定义收藏夹（当前账号已有收藏夹: {available or '无'}）。"
                "你可以指定上述已有收藏夹名称，或使用 `--default-collection` 同步默认收藏夹。"
            )

        cid = str(target.get("collects_id_str") or target.get("collects_id"))
        total_num = int(target.get("total_number") or 0)

        estimated_pending = (
            total_num if redownload_existing else max(0, total_num - len(existing_ids))
        )
        if (
            not confirm_large
            and limit is None
            and max_warn_threshold > 0
            and estimated_pending > max_warn_threshold
        ):
            return {
                "requires_confirmation": True,
                "collection_name": collection_name,
                "collects_id": cid,
                "remote_total": total_num,
                "estimated_new_count": estimated_pending,
                "warning": (
                    f"收藏夹『{collection_name}』共有 {total_num} 条作品（预计本次需拉取 {estimated_pending} 条，超过预警阈值 {max_warn_threshold} 条）。"
                    "如果其中混有较多非面试内容，建议先建立独立的面试收藏夹或使用 `--limit 30` 分批拉取；"
                    "若确认全部继续拉取，请征得用户确认后加上 `--yes` 参数重新执行。"
                ),
                "newly_archived_count": 0,
                "archived_items": [],
            }

        page_size = 20
        if not full and len(existing_ids) >= page_size and total_num > 0:
            # 预留 20 条重叠窗口，优先跳到收藏夹尾部拉取最近新增作品
            start_cursor = max(0, min(len(existing_ids), total_num) - page_size)
        else:
            start_cursor = 0

        max_pages = max(5, (total_num - start_cursor) // page_size + 3)
        cd = CollectsDetail(
            params,
            cookie=cookie_str,
            collects_id=cid,
            pages=max_pages,
            cursor=start_cursor,
            count=page_size,
        )
        fetched_items = await cd.run()

        # 防漏保护：若因大量旧收藏在抖音端失效/被取消收藏导致游标偏移，且尾部未与本地 existing_ids 产生交集，自动回退全量补齐差集（只增不删！）
        if start_cursor > 0 and fetched_items is not None:
            fetched_ids = {str(x.get("aweme_id") or "") for x in fetched_items}
            if not (fetched_ids & existing_ids):
                start_cursor = 0
                cd_full = CollectsDetail(
                    params,
                    cookie=cookie_str,
                    collects_id=cid,
                    pages=max(5, total_num // page_size + 3),
                    cursor=0,
                    count=page_size,
                )
                fetched_items = await cd_full.run()

    # 若尾部增量一页都没命中新内容但数量有差异且未扫全量，可按需提示
    candidates: list[tuple[int, dict[str, Any]]] = []
    for offset, aw in enumerate(fetched_items or []):
        aid = str(aw.get("aweme_id") or "")
        if not aid:
            continue
        imgs = aw.get("images") or []
        _, art_md = parse_article_markdown(aw)
        is_note = bool(imgs) or aw.get("aweme_type") == 68 or bool(art_md)
        if notes_only and not is_note:
            continue
        if not redownload_existing and aid in existing_ids:
            continue
        candidates.append((start_cursor + offset + 1, aw))

    # 最新收藏的排在列表末尾，反转后优先处理最新收藏的作品！
    candidates.reverse()
    if limit is not None and limit > 0:
        candidates = candidates[:limit]

    archived_records: list[dict[str, Any]] = []
    for order_idx, aw in candidates:
        rec = archive_aweme_item(
            aw,
            collects_id=cid,
            collects_name=collection_name,
            collection_order=order_idx,
            download_video=download_video,
            cookie_str=cookie_str,
        )
        archived_records.append(rec)

    return {
        "requires_confirmation": False,
        "collection_name": collection_name,
        "collects_id": cid,
        "remote_total": total_num,
        "start_cursor": start_cursor,
        "fetched_count": len(fetched_items or []),
        "existing_in_db_before": len(existing_ids),
        "newly_archived_count": len(archived_records),
        "archived_items": [
            {
                "aweme_id": r["aweme_id"],
                "media_type": r["media_type"],
                "published_at": r["published_at"],
                "author_name": r["author_name"],
                "image_or_file_count": len(r["media_files"]),
                "desc_preview": (r["desc_text"] or "").replace("\n", " ")[:80],
                "url": r["url"],
            }
            for r in archived_records
        ],
    }


def _resolve_aweme_id_from_text_sync(raw_text: str) -> str | None:
    """从用户传入的抖音 URL、modal_id 链接、短链或完整分享口令文本中解析出 aweme_id。"""
    s = raw_text.strip()
    if s.isdigit():
        return s
    # 1. 匹配 /video/<id> /note/<id> /slides/<id>
    m = re.search(r"/(?:video|note|slides)/(\d{15,22})", s)
    if m:
        return m.group(1)
    # 2. 匹配网页版弹窗链接 ?modal_id=<id>
    m_modal = re.search(r"[?&]modal_id=(\d{15,22})", s)
    if m_modal:
        return m_modal.group(1)
    # 3. 提取文本中的 http(s) 链接（支持抖音 App 复制的整段分享口令，如 v.douyin.com/xxx/）并跟随重定向
    urls = re.findall(r"https?://[^\s\"'<>]+", s)
    for u in urls:
        u_clean = u.rstrip("，。！？,.!?)】]")
        try:
            with httpx.Client(
                follow_redirects=True,
                timeout=15.0,
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                    )
                },
            ) as client:
                resp = client.get(u_clean)
                final_url = str(resp.url)
                for pat in (
                    r"/(?:video|note|slides)/(\d{15,22})",
                    r"[?&]modal_id=(\d{15,22})",
                ):
                    mm = re.search(pat, final_url)
                    if mm:
                        return mm.group(1)
        except Exception:
            continue
    return None


async def sync_single_aweme_async(
    aweme_id_or_url: str,
    download_video: bool = True,
    source_label: str = "手动URL添加",
) -> dict[str, Any]:
    """
    通过单个作品 URL / 抖音分享口令 / modal_id 链接 / aweme_id 主动抓取并归档到本地。
    遵循只增不删原则：若本地已存在且已提取，不会重置其提取状态或已有题目。
    """
    _ensure_vendor_on_path()
    from src.interface.detail import Detail
    from src.link import Extractor as LinkExtractor

    params, cookie_str = await _setup_tiktok_downloader_params()
    aid = _resolve_aweme_id_from_text_sync(aweme_id_or_url)
    async with params:
        if not aid:
            linker = LinkExtractor(params)
            ids = await linker.run(aweme_id_or_url.strip())
            if not ids:
                raise RuntimeError(f"无法从输入中解析出有效的抖音作品 ID: {aweme_id_or_url}")
            aid = ids[0]

        det = Detail(params, cookie=cookie_str, detail_id=aid)
        aweme = await det.run()
        if not aweme or not isinstance(aweme, dict):
            raise RuntimeError(f"获取作品 {aid} 详情失败（可能该链接已失效或需要重新登录）")

    return archive_aweme_item(
        aweme,
        collects_name=source_label,
        download_video=download_video,
        cookie_str=cookie_str,
    )


def list_remote_collections() -> list[dict[str, Any]]:
    return asyncio.run(list_remote_collections_async())


def sync_collection(
    collection_name: str = DEFAULT_COLLECTION_NAME,
    use_default_collection: bool = False,
    full: bool = False,
    notes_only: bool = False,
    download_video: bool = True,
    limit: int | None = None,
    redownload_existing: bool = False,
    max_warn_threshold: int = DEFAULT_LARGE_COLLECTION_WARN_THRESHOLD,
    confirm_large: bool = False,
) -> dict[str, Any]:
    return asyncio.run(
        sync_collection_async(
            collection_name=collection_name,
            use_default_collection=use_default_collection,
            full=full,
            notes_only=notes_only,
            download_video=download_video,
            limit=limit,
            redownload_existing=redownload_existing,
            max_warn_threshold=max_warn_threshold,
            confirm_large=confirm_large,
        )
    )


def sync_single_aweme(
    aweme_id_or_url: str,
    download_video: bool = True,
    source_label: str = "手动URL添加",
) -> dict[str, Any]:
    return asyncio.run(
        sync_single_aweme_async(
            aweme_id_or_url=aweme_id_or_url,
            download_video=download_video,
            source_label=source_label,
        )
    )
