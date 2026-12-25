"""
iskill CLI — 抖音面试收藏夹增量同步、多模态提取入库与面试题库增删查改（CRUD）命令行工具
"""

import json
import sys
from pathlib import Path
from typing import Optional

import typer
import uvicorn
from pydantic import ValidationError
from rich.console import Console
from rich.panel import Panel
from rich.table import Table

from . import db
from .auth import get_auth_status, interactive_login
from .config import DEFAULT_COLLECTION_NAME, RAW_DIR
from .douyin_sync import list_remote_collections, sync_collection, sync_single_aweme
from .models import (
    AnswerSaveInput,
    ExtractCommitBatch,
    ExtractedQuestionItem,
    QuestionUpdateInput,
)
from .snapshot import (
    SNAPSHOT_DIR,
    check_missing_local_media,
    export_db_to_snapshot,
    restore_db_from_snapshot,
)

app = typer.Typer(
    name="iskill",
    help="抖音『面试』收藏夹 × Agent 协作面试知识库 CLI 工具",
    no_args_is_help=True,
)
auth_app = typer.Typer(help="抖音登录态与收藏夹查看")
source_app = typer.Typer(help="收藏夹源作品（图文/长文/视频包）管理")
extract_app = typer.Typer(help="Agent 多模态客观提取入库（物理拦截答案字段）")
question_app = typer.Typer(help="面试题库增删查改（CRUD）")
answer_app = typer.Typer(help="人机共创讨论后的正式答案保存")
snapshot_app = typer.Typer(help="SQLite <-> Git JSON 快照导出与恢复（不含图片/视频）")

app.add_typer(auth_app, name="auth")
app.add_typer(source_app, name="source")
app.add_typer(extract_app, name="extract")
app.add_typer(question_app, name="question")
app.add_typer(answer_app, name="answer")
app.add_typer(snapshot_app, name="snapshot")

console = Console()


def _print_json(data) -> None:
    sys.stdout.buffer.write(
        (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    )
    sys.stdout.buffer.flush()


# ======================== AUTH ========================


@auth_app.command("status")
def auth_status(as_json: bool = typer.Option(False, "--json", help="输出 JSON")):
    """检查本地抖音登录 Cookie 状态。"""
    st = get_auth_status()
    if as_json:
        _print_json(st)
        return
    status_str = "[bold green]已登录[/]" if st["logged_in"] else "[bold red]未登录[/]"
    user = st.get("user_info") or {}
    console.print(
        Panel(
            f"状态: {status_str}\n"
            f"账号: {user.get('nickname', '-')} (抖音号: {user.get('unique_id', '-')})\n"
            f"Cookie 数量: {st['cookie_count']} | UIFID 签名凭证: {'✅' if st['has_uifid'] else '❌'}\n"
            f"文件位置: {st['cookies_file']}",
            title="抖音登录态",
        )
    )


@auth_app.command("login")
def auth_login(
    auto_close: bool = typer.Option(
        False, "--auto-close", help="检测到有效登录态后自动关闭浏览器窗口"
    ),
):
    """启动可见的本地 Chrome/Edge 浏览器扫码登录抖音并持久化保存 Cookie。"""
    console.print("[cyan]正在打开可见浏览器窗口，请在页面中扫码登录抖音（登录完成后关闭窗口即可）...[/]")
    st = interactive_login(auto_close_after_login=auto_close)
    console.print(
        f"[green]登录态已更新: logged_in={st['logged_in']}, cookies={st['cookie_count']}[/]"
    )


@auth_app.command("collections")
def auth_collections(as_json: bool = typer.Option(False, "--json", help="输出 JSON")):
    """列出当前登录抖音账号下的所有自定义收藏夹。"""
    cols = list_remote_collections()
    if as_json:
        _print_json(cols)
        return
    t = Table(title="抖音账号收藏夹列表")
    t.add_column("收藏夹 ID", style="cyan")
    t.add_column("名称", style="bold")
    t.add_column("作品总数", justify="right", style="green")
    for c in cols:
        t.add_row(c["collects_id"], c["collects_name"], str(c["total_number"]))
    console.print(t)


@auth_app.command("set-password")
def auth_set_password(
    password: str = typer.Argument(
        ..., help="要设置的 Web / PWA 平台单访问密码（至少 4 位，修改后旧会话立即失效）"
    ),
    enable: bool = typer.Option(
        True,
        "--enable/--no-enable",
        help="设置密码的同时是否立即开启门禁（默认开启；传 --no-enable 可仅预置密码暂不启用）",
    ),
):
    """设置 Web / PWA 平台的单访问密码并默认启用门禁（无需账号）。"""
    from .security import set_access_password

    try:
        res = set_access_password(password, enable=enable)
    except ValueError as exc:
        console.print(f"[red]设置失败: {exc}[/]")
        raise typer.Exit(1)
    state_label = (
        "[bold green]已开启（未验证口令的全部接口与媒体流将 401 拦截）[/]"
        if res["enabled"]
        else "[yellow]未启用（密码已保存，后续可执行 `iskill auth enable-password` 开启）[/]"
    )
    console.print(
        Panel(
            f"[bold green]✔ 平台访问密码已保存！[/]\n"
            f"当前门禁状态: {state_label}\n"
            f"密码哈希文件: {res['source']}（已被 Git 忽略）\n"
            f"关闭门禁命令: [cyan]iskill auth disable-password[/]",
            title="Web / PWA 访问门禁",
        )
    )


@auth_app.command("enable-password")
def auth_enable_password():
    """开启 Web / PWA 平台单密码访问门禁（需已设置密码）。"""
    from .security import set_password_protection_enabled

    try:
        res = set_password_protection_enabled(True)
    except ValueError as exc:
        console.print(f"[red]开启失败: {exc}[/]")
        raise typer.Exit(1)
    console.print(
        f"[bold green]🔒 已开启平台单密码门禁！[/] (更新时间: {res['updated_at']})"
    )


@auth_app.command("disable-password")
def auth_disable_password():
    """关闭 Web / PWA 平台密码门禁（恢复默认免密直接访问）。"""
    from .security import set_password_protection_enabled

    res = set_password_protection_enabled(False)
    console.print(
        f"[bold green]🔓 已关闭平台密码门禁（当前为默认免密直连模式）！[/] (更新时间: {res['updated_at']})"
    )


@auth_app.command("password-status")
def auth_password_status(
    as_json: bool = typer.Option(False, "--json", help="输出 JSON")
):
    """查看当前 Web / PWA 访问密码门禁开关状态。"""
    from .security import get_password_status

    st = get_password_status()
    if as_json:
        _print_json(st)
        return
    gate_str = (
        "[bold green]🔒 已开启（未登录请求全部 401 拦截）[/]"
        if st["enabled"]
        else "[bold cyan]🔓 未启用（默认免密直连）[/]"
    )
    console.print(
        Panel(
            f"门禁开关: {gate_str}\n"
            f"是否已配密码: {'是' if st['has_password'] else '否'}\n"
            f"配置来源: {st['source']}\n"
            f"[dim]开启命令: `iskill auth set-password \"密码\"` 或 `iskill auth enable-password`\n"
            f"关闭命令: `iskill auth disable-password`[/]",
            title="Web / PWA 访问门禁状态",
        )
    )


# ======================== SYNC & FETCH ========================


@app.command("sync")
def cmd_sync(
    collection: str = typer.Option(
        DEFAULT_COLLECTION_NAME, "--collection", "-c", help="目标自定义收藏夹名称（如 面试）；若传 default/默认 则同步默认收藏夹"
    ),
    default_collection: bool = typer.Option(
        False, "--default-collection", help="没有专门的面试收藏夹时，同步抖音『默认全部收藏』列表"
    ),
    full: bool = typer.Option(
        False, "--full", help="全量扫描收藏夹所有分页（默认仅增量拉取最新收藏）"
    ),
    notes_only: bool = typer.Option(
        False, "--notes-only", help="仅拉取图文/长文类型作品，跳过纯视频"
    ),
    download_video: bool = typer.Option(
        True, "--download-video/--no-download-video", help="对视频类作品自动下载完整无水印 mp4，便于 Agent 进行音视频多模态知识点提取与前端直接播放"
    ),
    limit: Optional[int] = typer.Option(
        None, "--limit", "-n", help="最多归档最近新增的前 N 条作品"
    ),
    max_warn: int = typer.Option(
        80, "--max-warn", help="单次预计拉取作品数超过此阈值时先发出预警请求用户确认"
    ),
    yes: bool = typer.Option(
        False, "--yes", "-y", help="确认已知悉默认收藏夹或超量收藏夹风险并继续同步"
    ),
    redownload: bool = typer.Option(
        False, "--redownload", help="强制重新检查已入库作品的缺失媒体文件（只增不删，不覆盖已失效作品）"
    ),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON（适合 Agent 调用）"),
):
    """增量拉取抖音收藏夹最新内容（支持指定收藏夹或回退默认收藏夹，内置超量预警与只增不删保护）。"""
    target_label = "默认全部收藏" if default_collection else collection
    if not as_json:
        mode_label = "全量扫描" if full else "增量更新"
        console.print(f"[cyan]正在执行『{target_label}』{mode_label}...[/]")
    res = sync_collection(
        collection_name=collection,
        use_default_collection=default_collection,
        full=full,
        notes_only=notes_only,
        download_video=download_video,
        limit=limit,
        redownload_existing=redownload,
        max_warn_threshold=max_warn,
        confirm_large=yes,
    )
    if res.get("requires_confirmation"):
        if as_json:
            _print_json(res)
            return
        console.print(Panel(f"[bold yellow]{res['warning']}[/]", title="收藏夹体量 / 默认收藏夹预警"))
        if typer.confirm("是否确认现在继续执行同步？"):
            res = sync_collection(
                collection_name=collection,
                use_default_collection=default_collection,
                full=full,
                notes_only=notes_only,
                download_video=download_video,
                limit=limit,
                redownload_existing=redownload,
                max_warn_threshold=max_warn,
                confirm_large=True,
            )
        else:
            console.print("[dim]已取消同步。你可新建独立『面试』收藏夹，或添加 `--limit 30 --yes` 仅拉取最近 30 条。[/]")
            raise typer.Exit(0)

    if as_json:
        _print_json(res)
        return

    console.print(
        f"[bold green]同步完成！[/] 远端总数: [bold]{res['remote_total']}[/] | "
        f"本次前已入库: {res['existing_in_db_before']} | "
        f"本次新增归档: [bold yellow]{res['newly_archived_count']}[/]"
    )
    if res["archived_items"]:
        t = Table(title=f"本次归档作品（共 {len(res['archived_items'])} 条，状态均为 pending 待提取）")
        t.add_column("aweme_id", style="cyan")
        t.add_column("类型", style="magenta")
        t.add_column("发布日期")
        t.add_column("作者")
        t.add_column("文件数", justify="right")
        t.add_column("简介/正文预览")
        for item in res["archived_items"][:30]:
            t.add_row(
                item["aweme_id"],
                item["media_type"],
                (item["published_at"] or "")[:10],
                item["author_name"][:14],
                str(item["image_or_file_count"]),
                item["desc_preview"][:48],
            )
        console.print(t)


@app.command("fetch")
def cmd_fetch(
    target: str = typer.Argument(..., help="抖音作品链接（支持长短链）或 aweme_id"),
    download_video: bool = typer.Option(
        True, "--download-video/--no-download-video", help="若为视频作品是否下载完整 mp4"
    ),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """通过单条抖音 URL 或 aweme_id 下载图文/视频到本地（亦可用于按需补下某条视频 mp4）。"""
    rec = sync_single_aweme(target, download_video=download_video)
    if as_json:
        _print_json(rec)
        return
    console.print(
        f"[green]已归档作品 {rec['aweme_id']} ({rec['media_type']}) -> {rec['media_dir']}[/] "
        f"(媒体文件 {len(rec['media_files'])} 个)"
    )


# ======================== SOURCE ========================


def _enrich_source_paths(src: dict) -> dict:
    abs_files = [str((RAW_DIR / rel).resolve()) for rel in src.get("media_files", [])]
    src["abs_media_files"] = abs_files
    art_path = RAW_DIR / src["aweme_id"] / "article.md"
    src["abs_article_md"] = str(art_path.resolve()) if art_path.exists() else None
    return src


@source_app.command("list")
def source_list(
    status: Optional[str] = typer.Option(
        None, "--status", "-s", help="按状态筛选: pending | extracted | skipped | failed"
    ),
    media_type: Optional[str] = typer.Option(
        None, "--type", "-t", help="按类型筛选: note | video"
    ),
    limit: int = typer.Option(50, "--limit", "-n", help="返回条数上限"),
    as_json: bool = typer.Option(False, "--json", help="输出含绝对文件路径的 JSON（供 Agent 多模态读取）"),
):
    """列出本地已归档的抖音收藏源作品。"""
    rows = [_enrich_source_paths(r) for r in db.list_sources(status=status, media_type=media_type, limit=limit)]
    if as_json:
        _print_json(rows)
        return
    t = Table(title=f"收藏源作品列表 (共 {len(rows)} 条)")
    t.add_column("aweme_id", style="cyan")
    t.add_column("类型")
    t.add_column("提取状态")
    t.add_column("题目数", justify="right")
    t.add_column("媒体数", justify="right")
    t.add_column("发布日期")
    t.add_column("作者")
    t.add_column("简介/正文摘要")
    for r in rows:
        st_color = {
            "pending": "yellow",
            "extracted": "green",
            "skipped": "dim",
            "failed": "red",
        }.get(r["extract_status"], "white")
        t.add_row(
            r["aweme_id"],
            r["media_type"],
            f"[{st_color}]{r['extract_status']}[/]",
            str(r.get("question_count", 0)),
            str(len(r["media_files"])),
            (r["published_at"] or "")[:10],
            (r["author_name"] or "")[:14],
            (r["desc_text"] or "").replace("\n", " ")[:46],
        )
    console.print(t)


@source_app.command("show")
def source_show(
    aweme_id: str = typer.Argument(..., help="作品 aweme_id"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """查看单条源作品详情及所有本地高清图片/视频绝对路径。"""
    src = db.get_source(aweme_id)
    if not src:
        console.print(f"[red]未找到源作品: {aweme_id}[/]")
        raise typer.Exit(1)
    src = _enrich_source_paths(src)
    if as_json:
        _print_json(src)
        return
    files_str = "\n".join(f"  [{i}] {p}" for i, p in enumerate(src["abs_media_files"], 1))
    console.print(
        Panel(
            f"aweme_id: [cyan]{src['aweme_id']}[/] | 类型: [magenta]{src['media_type']}[/] | 状态: [bold]{src['extract_status']}[/]\n"
            f"原帖链接: {src['url']}\n"
            f"作者: {src['author_name']} ({src['author_unique_id']}) | 发布时间: {src['published_at']}\n"
            f"话题标签: {', '.join(src['tags']) or '-'}\n\n"
            f"[bold]简介/长文正文:[/]\n{src['desc_text'] or '(空)'}\n\n"
            f"[bold]本地媒体文件 ({len(src['abs_media_files'])}):[/]\n{files_str or '  (无)'}",
            title=f"源作品详情 {aweme_id}",
        )
    )


@source_app.command("add")
def source_add(
    targets: Optional[list[str]] = typer.Argument(
        None,
        help="一个或多个抖音作品 URL、modal_id 链接、v.douyin.com 短链、完整分享口令文本或 aweme_id",
    ),
    from_file: Optional[Path] = typer.Option(
        None, "--from-file", "-f", help="从文本文件批量导入 URL（每行一条）"
    ),
    download_video: bool = typer.Option(
        True, "--download-video/--no-download-video", help="若为视频作品是否同时下载无水印 mp4"
    ),
    label: str = typer.Option(
        "手动URL添加", "--label", help="标记来源分组名称"
    ),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON（含本地绝对文件路径，方便 Agent 紧接着多模态提取）"),
):
    """
    通过用户给出的抖音 URL / 分享口令主动添加新信息源（只增不删，下载无水印图文/长文/视频并登记为 pending）。
    """
    inputs: list[str] = list(targets or [])
    if from_file:
        if not from_file.exists():
            console.print(f"[red]文件不存在: {from_file}[/]")
            raise typer.Exit(1)
        for line in from_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                inputs.append(line)

    if not inputs:
        console.print("[red]请至少提供一个抖音 URL / 分享口令，或使用 --from-file 指定链接列表文件[/]")
        raise typer.Exit(1)

    results = []
    errors = []
    for raw in inputs:
        try:
            rec = sync_single_aweme(raw, download_video=download_video, source_label=label)
            rec["abs_media_files"] = [
                str((RAW_DIR / rel).resolve()) for rel in rec.get("media_files", [])
            ]
            results.append(rec)
            if not as_json:
                tag_new = "新增入库" if rec.get("is_new") else "已存在(无损更新)"
                console.print(
                    f"[green]✔ [{tag_new}] {rec['aweme_id']} ({rec['media_type']}) "
                    f"@{rec['author_name']} | 文件数: {len(rec['media_files'])} -> {rec['media_dir']}[/]"
                )
        except Exception as exc:
            errors.append({"input": raw, "error": str(exc)})
            if not as_json:
                console.print(f"[red]✘ 解析添加失败 ({raw[:60]}): {exc}[/]")

    if as_json:
        _print_json({"added": results, "errors": errors})
    if errors and not results:
        raise typer.Exit(1)


@source_app.command("purge")
def source_purge(
    aweme_id: str = typer.Argument(..., help="要清空提取题目的源作品 aweme_id"),
    reset: bool = typer.Option(
        True, "--reset/--no-reset", help="清空题目后是否将该源作品状态重置为 pending 以便重新提取"
    ),
    force: bool = typer.Option(
        False, "--force", help="强制删除（包含已共创回答的真题与星标题；默认保护这些记录不被删除）"
    ),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """清空某个抖音视频/图文作品下拆出的不准确题目，并可重置为 pending 重新提取。"""
    if not db.get_source(aweme_id):
        console.print(f"[red]未找到源作品 {aweme_id}[/]")
        raise typer.Exit(1)
    res = db.delete_questions_batch(
        source_aweme_id=aweme_id,
        reset_source_pending=reset,
        force=force,
    )
    if as_json:
        _print_json(res)
        return
    console.print(
        f"[green]✔ 已从源作品 {aweme_id} 清理 {res['deleted_count']} 条记录"
        + (f"（已自动保护 {len(res['protected_ids'])} 条已共创/星标题: {res['protected_ids']}）" if res["protected_ids"] else "")
        + ("，作品状态已重置为 pending 待重新提取。" if res["source_reset_to_pending"] else "")
        + "[/]"
    )


@source_app.command("mark")
def source_mark(
    aweme_id: str = typer.Argument(..., help="作品 aweme_id"),
    status: str = typer.Option(..., "--status", "-s", help="pending | extracted | skipped | failed"),
    note: str = typer.Option("", "--note", help="备注原因（如 非面试内容）"),
):
    """手动标记源作品提取状态（如跳过非面试类收藏视频）。"""
    ok = db.update_source_status(aweme_id, status=status, note=note)
    if not ok:
        console.print(f"[red]未找到源作品 {aweme_id}[/]")
        raise typer.Exit(1)
    console.print(f"[green]已将 {aweme_id} 标记为 {status}[/]")


# ======================== EXTRACT (STRICT NO-ANSWER) ========================


@extract_app.command("schema")
def extract_schema():
    """打印 Agent 提取提交 JSON Schema（供 Agent 核对字段约束，严禁包含 my_answer）。"""
    _print_json(ExtractCommitBatch.model_json_schema())


@extract_app.command("commit")
def extract_commit(
    file: Path = typer.Option(..., "--file", "-f", help="包含 ExtractCommitBatch JSON 的文件路径"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """
    提交 Agent 多模态客观提取的面试题批次。
    硬性边界：若 JSON 中夹带 my_answer / answer / discussion_notes 等字段将直接报错拦截！
    """
    if not file.exists():
        console.print(f"[red]文件不存在: {file}[/]")
        raise typer.Exit(1)
    raw_text = file.read_text(encoding="utf-8")
    try:
        payload = json.loads(raw_text)
        batch = ExtractCommitBatch.model_validate(payload)
    except ValidationError as exc:
        console.print(
            "[bold red]Schema 校验失败！注意：Agent 提取阶段严禁填写 my_answer 等解答字段，只能填原帖已有客观信息！[/]"
        )
        console.print(str(exc))
        raise typer.Exit(2)

    for aid in batch.replace_sources:
        db.delete_questions_batch(source_aweme_id=aid, force=False)
    inserted_ids = [db.insert_extracted_question(item) for item in batch.items]
    for aid in batch.mark_sources_extracted:
        db.update_source_status(aid, "extracted")
    for aid in batch.mark_sources_skipped:
        db.update_source_status(aid, "skipped", note="Agent 甄别为非面试/非技术相关收藏")

    extracted_cnt = len(batch.mark_sources_extracted)
    skipped_cnt = len(batch.mark_sources_skipped)
    batch_total_sources = extracted_cnt + skipped_cnt
    noise_warning: str | None = None
    if skipped_cnt >= 3 and batch_total_sources > 0 and (skipped_cnt / batch_total_sources) >= 0.25:
        pct = round(skipped_cnt * 100 / batch_total_sources)
        noise_warning = (
            f"检测到本批次收藏作品中有 {skipped_cnt}/{batch_total_sources} 条（占比 {pct}%）为非面试/非技术相关内容（已自动甄别跳过，未污染题库）。"
            "强烈建议提醒用户在抖音中单独建立一个『面试』专项收藏夹来归类技术与面经收藏，以大幅提升后续同步效率！"
        )

    res = {
        "ok": True,
        "inserted_or_matched_count": len(inserted_ids),
        "question_ids": inserted_ids,
        "marked_extracted": batch.mark_sources_extracted,
        "marked_skipped": batch.mark_sources_skipped,
        "noise_warning": noise_warning,
    }
    if as_json:
        _print_json(res)
        return
    console.print(
        f"[bold green]提取入库成功！[/] 共处理条目 [bold]{len(inserted_ids)}[/] 条，"
        f"标记已提取作品 {extracted_cnt} 个，自动甄别跳过非技术作品 {skipped_cnt} 个。"
    )
    if noise_warning:
        console.print(Panel(f"[yellow]{noise_warning}[/]", title="收藏夹分夹建议"))


# ======================== QUESTION CRUD ========================


@question_app.command("stats")
def question_stats(as_json: bool = typer.Option(False, "--json", help="输出 JSON")):
    """查看面试题库全景统计（公司分布、技术栈分类、待讨论进度）。"""
    st = db.get_dashboard_stats()
    if as_json:
        _print_json(st)
        return
    q = st["questions"]
    s = st["sources"]
    console.print(
        Panel(
            f"收藏源作品: 总计 [bold]{s['total']}[/] | 已提取 [green]{s['extracted']}[/] | 待提取 [yellow]{s['pending']}[/]\n"
            f"面试题目库: 总计 [bold cyan]{q['total']}[/] | 待讨论(todo) [yellow]{q['todo']}[/] | "
            f"讨论中 [blue]{q['discussing']}[/] | 已攻克(done) [green]{q['done']}[/] | 待二刷 [magenta]{q['review']}[/] | ⭐ 星标 {q['starred']}\n\n"
            f"[bold]热门公司 Top 10:[/] "
            + ", ".join(f"{c['name']}({c['count']})" for c in st["companies"][:10])
            + "\n[bold]分类分布:[/] "
            + ", ".join(f"{c['name']}({c['count']})" for c in st["categories"]),
            title="InterviewSkills 知识库统计",
        )
    )


@question_app.command("tags")
def question_tags(
    item_type: Optional[str] = typer.Option(
        "question", "--type", help="question (面试真题) | knowledge (面试知识点) | all"
    ),
    company: Optional[str] = typer.Option(None, "--company", help="限定某家公司查看其高频考点词条"),
    category: Optional[str] = typer.Option(None, "--category", help="限定某个一级分类"),
    limit: int = typer.Option(30, "--limit", "-n", help="显示前 N 个高频词条"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """统计并展示 Agent 标注的高频考点词条排行榜（点击/传入 --tag 即可反查对应真题）。"""
    it = None if item_type == "all" else item_type
    st = db.get_dashboard_stats(item_type=it, company=company, category=category)
    tags = st["hot_tags"][:limit]
    if as_json:
        _print_json(tags)
        return
    scope = " / ".join(filter(None, [item_type, company, category])) or "全部"
    t = Table(title=f"高频考点词条 Top {len(tags)} (范围: {scope})")
    t.add_column("排名", justify="right", style="dim")
    t.add_column("考点词条 (Tag)", style="bold cyan")
    t.add_column("出现题数", justify="right", style="green")
    for idx, tg in enumerate(tags, 1):
        t.add_row(str(idx), tg["name"], str(tg["count"]))
    console.print(t)


@question_app.command("random")
def question_random(
    company: Optional[str] = typer.Option(None, "--company", help="按公司限定范围"),
    category: Optional[str] = typer.Option(None, "--category", help="按一级分类限定范围"),
    tag: Optional[str] = typer.Option(None, "--tag", help="按高频考点词条限定范围"),
    status: Optional[str] = typer.Option(None, "--status", help="todo | discussing | done | review"),
    item_type: str = typer.Option("question", "--type", help="默认抽取面试真题 question"),
    starred: bool = typer.Option(False, "--starred", help="仅从星标重点题中抽取"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """在指定范围内随机抽取一道面试真题（用于自测盲测或让 Agent 模拟面试提问）。"""
    q = db.get_random_question(
        company=company,
        category=category,
        tag=tag,
        status=status,
        item_type=None if item_type == "all" else item_type,
        starred_only=starred,
    )
    if not q:
        console.print("[yellow]当前筛选条件下没有可抽取的题目。[/]")
        raise typer.Exit(1)
    if as_json:
        _print_json(q)
        return
    console.print(
        Panel(
            f"题号: [bold cyan]#{q['id']}[/] | 公司: [magenta]{q['company']}[/] "
            f"({q.get('interview_round') or '-'}) | 日期: {q.get('question_date') or '-'}\n"
            f"分类: [green]{q['category']}[/] | 词条: {', '.join(q['knowledge_tags']) or '-'}\n\n"
            f"[bold yellow]{q['question_text']}[/]",
            title="随机抽题自测",
        )
    )


@question_app.command("list")
def question_list(
    company: Optional[str] = typer.Option(None, "--company", help="按公司筛选，如 字节跳动"),
    category: Optional[str] = typer.Option(None, "--category", help="按分类筛选，如 大模型与Agent"),
    tag: Optional[str] = typer.Option(None, "--tag", help="按高频考点词条精确筛选，如 MCP / RAG"),
    item_type: Optional[str] = typer.Option(None, "--type", help="按条目类型筛选: question (面试真题) | knowledge (面试知识点)"),
    status: Optional[str] = typer.Option(None, "--status", help="todo | discussing | done | review"),
    search: Optional[str] = typer.Option(None, "--search", "-q", help="关键词搜索"),
    starred: bool = typer.Option(False, "--starred", help="仅看星标重点题"),
    limit: int = typer.Option(50, "--limit", "-n", help="显示条数"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """查询与筛选面试真题与面试知识点列表。"""
    rows = db.list_questions(
        company=company,
        category=category,
        tag=tag,
        item_type=item_type,
        status=status,
        starred_only=starred,
        search=search,
        limit=limit,
    )
    if as_json:
        _print_json(rows)
        return
    t = Table(title=f"面试题与知识点列表 (共 {len(rows)} 条)")
    t.add_column("ID", style="bold cyan", justify="right")
    t.add_column("类型")
    t.add_column("状态")
    t.add_column("公司/来源", style="magenta")
    t.add_column("日期")
    t.add_column("分类", style="green")
    t.add_column("题目 / 知识点")
    t.add_column("原帖干货", justify="center")
    t.add_column("共创笔记", justify="center")
    for r in rows:
        comp = r["company"]
        if r.get("interview_round"):
            comp += f"·{r['interview_round']}"
        type_badge = "[cyan]真题[/]" if r.get("item_type") != "knowledge" else "[bold yellow]知识点[/]"
        st_badge = {
            "todo": "[yellow]待讨论[/]",
            "discussing": "[blue]讨论中[/]",
            "done": "[green]已攻克[/]",
            "review": "[magenta]待复习[/]",
        }.get(r["status"], r["status"])
        star = "⭐ " if r["is_starred"] else ""
        t.add_row(
            f"#{r['id']}",
            type_badge,
            st_badge,
            comp[:16],
            (r.get("question_date") or "")[:10],
            r["category"][:12],
            f"{star}{r['question_text'][:48]}",
            "📌" if r.get("author_reference") else "-",
            "✅" if r.get("my_answer") else "⏳",
        )
    console.print(t)


@question_app.command("show")
def question_show(
    question_id: int = typer.Argument(..., help="题目 ID（数字）"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """查看单道面试题完整详情（含原图路径、原帖参考及我们的共创答案）。"""
    q = db.get_question(question_id)
    if not q:
        console.print(f"[red]未找到题目 #{question_id}[/]")
        raise typer.Exit(1)
    q["abs_source_media_files"] = [
        str((RAW_DIR / rel).resolve()) for rel in (q.get("source_media_files") or [])
    ]
    if as_json:
        _print_json(q)
        return
    meta_line = (
        f"公司: [bold magenta]{q['company']}[/] | "
        f"岗位/部门: {q.get('department_or_role') or '-'} | "
        f"轮次: {q.get('interview_round') or '-'} | "
        f"时间: [cyan]{q.get('question_date') or '-'}[/]\n"
        f"分类: [green]{q['category']}[/] | "
        f"考点标签: {', '.join(q['knowledge_tags']) or '-'} | "
        f"状态: [bold]{q['status']}[/] {'⭐' if q['is_starred'] else ''}\n"
        f"原帖: {q.get('source_url') or '-'} (对应图序: {q['source_image_indices'] or '全部'})"
    )
    console.print(
        Panel(
            f"{meta_line}\n\n"
            f"[bold yellow]【面试题干】[/]\n{q['question_text']}\n\n"
            f"[bold dim]【📌 原帖作者参考（仅作参考，可能片面）】[/]\n{q.get('author_reference') or '(原帖未提供参考解答)'}\n\n"
            f"[bold green]【✨ 我与 Agent 的共创答案】[/]\n{q.get('my_answer') or '⏳ (尚未填写 — 请在对话中与 Agent 一起讨论分析后再写入！)'}\n\n"
            f"[bold blue]【📝 讨论与追问笔记】[/]\n{q.get('discussion_notes') or '(无)'}",
            title=f"题目详情 #{q['id']}",
        )
    )


@question_app.command("add")
def question_add(
    question_text: str = typer.Option(..., "--text", "-t", help="题目内容或知识点标题"),
    item_type: str = typer.Option("question", "--type", help="question (面试真题) | knowledge (面试知识点)"),
    company: str = typer.Option("未注明", "--company", help="所属公司（知识点可填 通用高频）"),
    category: str = typer.Option("综合", "--category", help="技术分类"),
    department_or_role: Optional[str] = typer.Option(None, "--role", help="部门或岗位"),
    interview_round: Optional[str] = typer.Option(None, "--round", help="面试轮次"),
    question_date: Optional[str] = typer.Option(None, "--date", help="日期 YYYY-MM-DD"),
    tags: Optional[str] = typer.Option(None, "--tags", help="逗号分隔的考点标签"),
    source_aweme_id: str = typer.Option("", "--source", help="关联抖音作品 ID"),
    author_reference: Optional[str] = typer.Option(None, "--ref", help="原帖参考内容或知识点原文要点"),
):
    """手动新增一道面试真题或面试知识点（同样保持 my_answer 为空，待讨论后共创）。"""
    tag_list = [x.strip() for x in (tags or "").split(",") if x.strip()]
    item = ExtractedQuestionItem(
        source_aweme_id=source_aweme_id,
        item_type=item_type,  # type: ignore[arg-type]
        question_text=question_text,
        company=company,
        department_or_role=department_or_role,
        interview_round=interview_round,
        question_date=question_date,
        category=category,
        knowledge_tags=tag_list,
        author_reference=author_reference,
    )
    qid = db.insert_extracted_question(item)
    console.print(f"[green]已新增题目 #{qid}[/]")


def _parse_id_spec(spec: str) -> list[int]:
    out: list[int] = []
    for part in spec.split(","):
        p = part.strip()
        if not p:
            continue
        if "-" in p:
            a, b = p.split("-", 1)
            out.extend(range(int(a.strip()), int(b.strip()) + 1))
        else:
            out.append(int(p))
    return sorted(set(out))


@question_app.command("update")
def question_update(
    question_id: int = typer.Argument(..., help="题目 ID"),
    text: Optional[str] = typer.Option(None, "--text", help="修改题干或标题"),
    item_type: Optional[str] = typer.Option(None, "--type", help="转换类型: question (面试真题) | knowledge (面试知识点)"),
    company: Optional[str] = typer.Option(None, "--company", help="修改公司"),
    role: Optional[str] = typer.Option(None, "--role", help="修改岗位/部门"),
    interview_round: Optional[str] = typer.Option(None, "--round", help="修改面试轮次"),
    date: Optional[str] = typer.Option(None, "--date", help="修改时间标注"),
    category: Optional[str] = typer.Option(None, "--category", help="修改分类"),
    tags: Optional[str] = typer.Option(None, "--tags", help="逗号分隔的考点标签"),
    images: Optional[str] = typer.Option(None, "--images", help="逗号分隔的原图页码，如 1,2"),
    ref: Optional[str] = typer.Option(None, "--ref", help="更新原帖作者参考内容"),
    status: Optional[str] = typer.Option(None, "--status", help="todo | discussing | done | review"),
    star: Optional[bool] = typer.Option(None, "--star/--unstar", help="设置或取消星标"),
    clear_answer: bool = typer.Option(False, "--clear-answer", help="清空 my_answer（例如知识点误判转回真题时重置留白）"),
    demote_answer: bool = typer.Option(
        True, "--demote-answer/--no-demote-answer", help="从 knowledge 转为 question 时，自动将原提炼正文降级移入折叠参考并清空 my_answer"
    ),
):
    """更新题目的元信息、状态或转换『真题 <-> 知识点』类型。"""
    kwargs: dict = {}
    if text is not None:
        kwargs["question_text"] = text
    if item_type is not None:
        kwargs["item_type"] = item_type
        if item_type == "question":
            kwargs["demote_answer_to_reference"] = demote_answer
            if demote_answer or clear_answer:
                kwargs["clear_answer"] = True
    if company is not None:
        kwargs["company"] = company
    if role is not None:
        kwargs["department_or_role"] = role
    if interview_round is not None:
        kwargs["interview_round"] = interview_round
    if date is not None:
        kwargs["question_date"] = date
    if category is not None:
        kwargs["category"] = category
    if tags is not None:
        kwargs["knowledge_tags"] = [x.strip() for x in tags.split(",") if x.strip()]
    if images is not None:
        kwargs["source_image_indices"] = [int(x.strip()) for x in images.split(",") if x.strip().isdigit()]
    if ref is not None:
        kwargs["author_reference"] = ref
    if status is not None:
        kwargs["status"] = status
    if star is not None:
        kwargs["is_starred"] = star
    if clear_answer:
        kwargs["clear_answer"] = True

    ok = db.update_question(question_id, QuestionUpdateInput(**kwargs))
    if not ok:
        console.print(f"[red]更新失败或无变更 (题目 #{question_id})[/]")
        raise typer.Exit(1)
    console.print(f"[green]✔ 已更新条目 #{question_id}[/]")


@question_app.command("delete")
def question_delete(
    question_id: Optional[int] = typer.Argument(None, help="单个题目 ID"),
    ids: Optional[str] = typer.Option(None, "--ids", help="批量 ID 或区间，如 12,15,20-28"),
    source: Optional[str] = typer.Option(None, "--source", help="删除指定源作品 aweme_id 下的所有题目"),
    force: bool = typer.Option(False, "--force", help="强制删除（默认保护已共创答案的真题与星标题）"),
):
    """删除单道或多道题目（支持 --ids 区间或 --source 按视频/图文整批删除）。"""
    target_ids: list[int] = []
    if question_id is not None:
        target_ids.append(question_id)
    if ids:
        target_ids.extend(_parse_id_spec(ids))

    if not target_ids and not source:
        console.print("[red]请指定要删除的题目 ID、--ids 区间或 --source <aweme_id>[/]")
        raise typer.Exit(1)

    res = db.delete_questions_batch(
        ids=target_ids or None,
        source_aweme_id=source,
        force=force,
    )
    console.print(
        f"[green]✔ 已删除 {res['deleted_count']} 条记录[/]"
        + (
            f" [yellow]（已自动保护 {len(res['protected_ids'])} 条已共创/星标题: {res['protected_ids']}，如需强删请加 --force）[/]"
            if res["protected_ids"]
            else ""
        )
    )


# ======================== CO-CREATED ANSWER ========================


@answer_app.command("save")
def answer_save(
    question_id: int = typer.Argument(..., help="题目 ID"),
    answer_file: Optional[Path] = typer.Option(
        None, "--answer-file", "-f", help="共创答案 Markdown 文件路径"
    ),
    answer_text: Optional[str] = typer.Option(
        None, "--answer", "-a", help="直接传入共创答案 Markdown 文本"
    ),
    notes: Optional[str] = typer.Option(
        None, "--notes", "-n", help="讨论要点、常见追问或原帖参考纠错笔记"
    ),
    status: str = typer.Option(
        "done", "--status", "-s", help="保存后状态: done | review | discussing"
    ),
):
    """
    【仅限与用户讨论确认后调用】将你与 Agent 共创分析得出的正式答案回填数据库。
    """
    if answer_file:
        if not answer_file.exists():
            console.print(f"[red]答案文件不存在: {answer_file}[/]")
            raise typer.Exit(1)
        content = answer_file.read_text(encoding="utf-8")
    elif answer_text is not None:
        content = answer_text
    else:
        console.print("[red]请提供 --answer-file 或 --answer[/]")
        raise typer.Exit(1)

    ok = db.save_answer(
        question_id,
        AnswerSaveInput(my_answer=content, discussion_notes=notes, status=status),
    )
    if not ok:
        console.print(f"[red]未找到题目 #{question_id}[/]")
        raise typer.Exit(1)
    console.print(f"[bold green]已成功保存题目 #{question_id} 的共创答案（状态: {status}）！[/]")


# ======================== SNAPSHOT (GIT JSON SYNC) ========================


@snapshot_app.command("export")
def snapshot_export(
    out_dir: Path = typer.Option(SNAPSHOT_DIR, "--out-dir", help="JSON 快照输出目录"),
    as_json: bool = typer.Option(False, "--json", help="输出 JSON"),
):
    """将本地 SQLite 数据库导出为可随 Git 同步的 JSON 快照（data/snapshots/，不含图片与视频）。"""
    res = export_db_to_snapshot(snapshot_dir=out_dir)
    if as_json:
        _print_json(res)
        return
    c = res["manifest"]["counts"]
    console.print(
        f"[bold green]✔ 快照已导出至 {res['snapshot_dir']}[/]\n"
        f"  收藏源元数据: [bold]{c['sources_total']}[/] 条 | 总条目: [bold cyan]{c['items_total']}[/] 条 "
        f"(面试真题: {c['exam_questions']}, 已共创: {c['exam_questions_answered']}, 结构化知识点: {c['knowledge_articles']})"
    )


@snapshot_app.command("restore")
def snapshot_restore(
    in_dir: Path = typer.Option(SNAPSHOT_DIR, "--in-dir", help="JSON 快照目录"),
    mode: str = typer.Option(
        "merge", "--mode", help="恢复模式: merge (幂等合并，默认) | replace (清空重建)"
    ),
    download_media: bool = typer.Option(
        False, "--download-media", help="在征得用户确认后调用本地抖音下载器补全缺失的图片与视频"
    ),
    yes: bool = typer.Option(
        False, "--yes", "-y", help="确认已授权执行覆盖重建或媒体补下"
    ),
):
    """从 Git 追踪的 JSON 快照恢复本地 SQLite 数据库（图片与视频默认不同步，需用户同意才拉取）。"""
    if mode not in ("merge", "replace"):
        console.print("[red]--mode 仅支持 merge 或 replace[/]")
        raise typer.Exit(1)
    if mode == "replace" and not yes:
        if not typer.confirm("即将清空本地 SQLite 表并按 JSON 快照全量重建，确认继续吗？"):
            raise typer.Abort()

    res = restore_db_from_snapshot(snapshot_dir=in_dir, mode=mode)  # type: ignore[arg-type]
    console.print(
        f"[bold green]✔ SQLite 数据恢复成功 (mode={res['mode']})！[/] "
        f"源记录: {res['restored_sources']} 条 | 真题与知识点: {res['restored_questions']} 条"
    )
    missing = check_missing_local_media()
    if not missing:
        console.print("[green]本地 data/raw/ 媒体文件完整。[/]")
        return

    console.print(
        f"[yellow]检测到本地缺失 {len(missing)} 条作品的图片/视频文件（Git 不存储二进制媒体）。[/]"
    )
    if not download_media:
        console.print(
            "如需补下媒体，请执行: [cyan]python scripts/restore_snapshot.py --download-media[/] 或 [cyan]iskill snapshot restore --download-media[/]"
        )
        return

    if not yes:
        if not typer.confirm(
            f"是否同意调用本地抖音下载器自动拉取这 {len(missing)} 条作品的无水印图片与视频到本地 data/raw/？"
        ):
            console.print("[dim]未获授权，已跳过媒体下载。[/]")
            return

    sync_collection(full=True, download_video=True, redownload_existing=True)
    still = check_missing_local_media()
    for m in still:
        try:
            sync_single_aweme(m["aweme_id"], download_video=True)
        except Exception as exc:
            console.print(f"[dim]跳过远端可能已失效的作品 {m['aweme_id']}: {exc}[/]")
    console.print("[bold green]本地媒体补全流程已完成！[/]")


# ======================== WEB SERVER ========================


@app.command("serve")
def cmd_serve(
    host: str = typer.Option(
        "127.0.0.1", "--host", help="监听地址（部署服务器/手机局域网访问可传 0.0.0.0）"
    ),
    port: int = typer.Option(8765, "--port", "-p", help="监听端口"),
    auth: bool | None = typer.Option(
        None,
        "--auth/--no-auth",
        help="本次启动是否启用单密码门禁（默认不传则按本地配置，初始默认为关闭免密）",
    ),
    password: str | None = typer.Option(
        None, "--password", help="可选：本次启动启用并指定平台访问密码"
    ),
    reload: bool = typer.Option(False, "--reload", help="开发热重载"),
):
    """启动 InterviewSkills 本地知识库后端与 Web / PWA 前端服务（默认免密，可按需开启单密码门禁）。"""
    import os
    import socket
    from .security import get_password_status

    if password:
        if len(password.strip()) < 4:
            console.print("[red]--password 长度至少为 4 位[/]")
            raise typer.Exit(1)
        os.environ["ISKILL_ACCESS_PASSWORD"] = password.strip()
        if auth is None:
            os.environ["ISKILL_AUTH_ENABLED"] = "true"

    if auth is True:
        os.environ["ISKILL_AUTH_ENABLED"] = "true"
        st_check = get_password_status()
        if not st_check["has_password"]:
            console.print(
                '[red]开启 --auth 需要先设置密码：请加 `--password "你的密码"` 或先执行 `iskill auth set-password "你的密码"`[/]'
            )
            raise typer.Exit(1)
    elif auth is False:
        os.environ["ISKILL_AUTH_ENABLED"] = "false"

    pwd_st = get_password_status()
    if pwd_st["enabled"]:
        console.print(
            f"[bold yellow]🔒 单密码访问门禁: 已开启[/] (来源: {pwd_st['source']}) — 未登录请求全部 401 拦截"
        )
    else:
        console.print(
            "[dim]🔓 单密码访问门禁: 未启用（默认免密模式；如需开启可执行 `iskill auth set-password \"密码\"` 或传 `--auth`）[/]"
        )

    if not reload and host in ("127.0.0.1", "localhost"):
        sockets: list[socket.socket] = []
        s4 = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s4.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s4.bind(("127.0.0.1", port))
        sockets.append(s4)
        try:
            s6 = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
            s6.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            if hasattr(socket, "IPV6_V6ONLY"):
                s6.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
            s6.bind(("::1", port))
            sockets.append(s6)
        except OSError:
            pass

        console.print(
            f"[bold green]正在启动 InterviewSkills 知识库服务 (IPv4+IPv6 本地双栈): "
            f"http://127.0.0.1:{port} / http://localhost:{port}[/]"
        )
        config = uvicorn.Config("iskill.server:app", host="127.0.0.1", port=port)
        server = uvicorn.Server(config)
        try:
            server.run(sockets=sockets)
        finally:
            for s in sockets:
                try:
                    s.close()
                except OSError:
                    pass
        return

    console.print(
        f"[bold green]正在启动 InterviewSkills 知识库服务: http://{host}:{port}[/]"
    )
    uvicorn.run("iskill.server:app", host=host, port=port, reload=reload)


if __name__ == "__main__":
    app()
