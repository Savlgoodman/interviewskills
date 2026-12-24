"""抖音登录态管理（基于 Playwright 本地持久化浏览器 Profile）"""

import json
import time
from pathlib import Path
from typing import Any

from .config import AUTH_DIR, COOKIE_TXT, COOKIES_JSON, PROBE_STATUS_JSON, PROFILE_DIR


def load_cookie_bundle() -> tuple[str, dict[str, str]]:
    """读取本地保存的抖音 Cookie 字符串与键值字典。"""
    if COOKIES_JSON.exists():
        try:
            cookies = json.loads(COOKIES_JSON.read_text(encoding="utf-8"))
            cmap = {c["name"]: c["value"] for c in cookies if c.get("name")}
            cstr = "; ".join(f"{c['name']}={c['value']}" for c in cookies if c.get("name"))
            return cstr, cmap
        except Exception:
            pass
    if COOKIE_TXT.exists():
        cstr = COOKIE_TXT.read_text(encoding="utf-8").strip()
        cmap: dict[str, str] = {}
        for part in cstr.split(";"):
            if "=" in part:
                k, v = part.strip().split("=", 1)
                cmap[k] = v
        return cstr, cmap
    return "", {}


def get_auth_status() -> dict[str, Any]:
    """检查本地是否拥有有效登录态 Cookie。"""
    cstr, cmap = load_cookie_bundle()
    logged_in = bool(
        cmap.get("sessionid")
        or cmap.get("sessionid_ss")
        or cmap.get("LOGIN_STATUS") == "1"
    )
    user_info = None
    if PROBE_STATUS_JSON.exists():
        try:
            user_info = json.loads(
                PROBE_STATUS_JSON.read_text(encoding="utf-8")
            ).get("user_info")
        except Exception:
            pass
    return {
        "logged_in": logged_in,
        "cookie_count": len(cmap),
        "has_uifid": bool(cmap.get("UIFID") or cmap.get("uifid")),
        "user_info": user_info,
        "cookies_file": str(COOKIES_JSON),
    }


def interactive_login(
    target_url: str = "https://www.douyin.com/user/self?showTab=favorite_collection",
    auto_close_after_login: bool = False,
) -> dict[str, Any]:
    """
    启动可见的本地 Chrome / Edge 浏览器窗口供用户扫码登录抖音。
    不会触碰或绕过任何验证码，完全由用户在可见界面自主操作。
    """
    from playwright.sync_api import sync_playwright

    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    user_info: dict[str, Any] | None = None

    with sync_playwright() as p:
        context = None
        for channel in ("chrome", "msedge"):
            try:
                context = p.chromium.launch_persistent_context(
                    user_data_dir=str(PROFILE_DIR),
                    channel=channel,
                    headless=False,
                    no_viewport=True,
                    args=["--start-maximized"],
                )
                break
            except Exception:
                continue
        if context is None:
            context = p.chromium.launch_persistent_context(
                user_data_dir=str(PROFILE_DIR),
                headless=False,
                no_viewport=True,
            )

        def on_response(resp) -> None:
            nonlocal user_info
            try:
                if "/aweme/v1/web/user/profile/self/" in resp.url and resp.status == 200:
                    data = resp.json()
                    u = data.get("user") or {}
                    if u:
                        user_info = {
                            "nickname": u.get("nickname"),
                            "unique_id": u.get("unique_id"),
                            "short_id": u.get("short_id"),
                            "sec_uid": u.get("sec_uid"),
                        }
            except Exception:
                pass

        context.on("response", on_response)
        page = context.pages[0] if context.pages else context.new_page()
        try:
            page.goto(target_url, wait_until="domcontentloaded", timeout=45000)
        except Exception:
            pass

        closed = False

        def on_close(*_args):
            nonlocal closed
            closed = True

        context.on("close", on_close)

        while not closed:
            try:
                if not context.pages:
                    break
                cookies = context.cookies("https://www.douyin.com")
                if cookies:
                    COOKIES_JSON.write_text(
                        json.dumps(cookies, ensure_ascii=False, indent=2),
                        encoding="utf-8",
                    )
                    cstr = "; ".join(f"{c['name']}={c['value']}" for c in cookies)
                    COOKIE_TXT.write_text(cstr, encoding="utf-8")
                    cmap = {c["name"]: c["value"] for c in cookies}
                    is_logged = bool(
                        cmap.get("sessionid")
                        or cmap.get("sessionid_ss")
                        or cmap.get("LOGIN_STATUS") == "1"
                    )
                    if user_info or is_logged:
                        PROBE_STATUS_JSON.write_text(
                            json.dumps(
                                {
                                    "updated_at": int(time.time()),
                                    "logged_in": is_logged,
                                    "cookie_count": len(cookies),
                                    "user_info": user_info,
                                },
                                ensure_ascii=False,
                                indent=2,
                            ),
                            encoding="utf-8",
                        )
                    if auto_close_after_login and is_logged and (
                        cmap.get("UIFID") or cmap.get("uifid")
                    ):
                        page.wait_for_timeout(1500)
                        context.close()
                        break
                page.wait_for_timeout(1000)
            except Exception:
                break

    return get_auth_status()
