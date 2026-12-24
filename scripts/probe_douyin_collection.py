"""
Douyin Login & Collection Passive Probe
Launches a visible Chrome/Edge window with an isolated persistent profile so the user
can log in via QR code / SMS and open their '面试' collection folder.
Passively captures cookies and Douyin Web collection API responses into .auth/.
"""

import json
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent
AUTH_DIR = ROOT_DIR / ".auth"
PROFILE_DIR = AUTH_DIR / "browser_profile"
COOKIES_JSON = AUTH_DIR / "cookies.json"
COOKIE_TXT = AUTH_DIR / "cookie_header.txt"
COLLECTS_LIST_JSON = AUTH_DIR / "collects_list.json"
COLLECTS_ITEMS_JSON = AUTH_DIR / "collects_items.json"
STATUS_JSON = AUTH_DIR / "probe_status.json"

TARGET_URL = "https://www.douyin.com/user/self?showTab=favorite_collection"


def save_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def summarize_aweme(item: dict) -> dict:
    aweme_id = str(item.get("aweme_id", ""))
    images = item.get("images") or []
    is_note = bool(images) or item.get("aweme_type") == 68
    author = item.get("author") or {}
    return {
        "aweme_id": aweme_id,
        "media_type": "note" if is_note else "video",
        "url": f"https://www.douyin.com/{'note' if is_note else 'video'}/{aweme_id}",
        "desc": item.get("desc", ""),
        "create_time": item.get("create_time"),
        "image_count": len(images),
        "author_nickname": author.get("nickname", ""),
        "author_unique_id": author.get("unique_id") or author.get("short_id") or "",
        "author_sec_uid": author.get("sec_uid", ""),
    }


def main() -> None:
    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    state = {
        "started_at": int(time.time()),
        "logged_in": False,
        "cookie_count": 0,
        "user_info": None,
        "collections": [],
        "captured_items_by_collection": {},
    }
    if COLLECTS_ITEMS_JSON.exists():
        try:
            state["captured_items_by_collection"] = json.loads(
                COLLECTS_ITEMS_JSON.read_text(encoding="utf-8")
            )
        except Exception:
            pass

    save_json(STATUS_JSON, state)

    with sync_playwright() as p:
        context = None
        for channel in ("chrome", "msedge"):
            try:
                print(f"[probe] Launching visible {channel} browser...", flush=True)
                context = p.chromium.launch_persistent_context(
                    user_data_dir=str(PROFILE_DIR),
                    channel=channel,
                    headless=False,
                    no_viewport=True,
                    args=["--start-maximized"],
                )
                print(f"[probe] Successfully launched {channel}.", flush=True)
                break
            except Exception as exc:
                print(f"[probe] Could not launch {channel}: {exc}", flush=True)

        if context is None:
            print("[probe] Failed to launch Chrome or Edge.", flush=True)
            sys.exit(1)

        def on_response(response) -> None:
            url = response.url
            try:
                if "/aweme/v1/web/user/profile/self/" in url and response.status == 200:
                    data = response.json()
                    user = data.get("user") or {}
                    if user:
                        state["user_info"] = {
                            "nickname": user.get("nickname"),
                            "unique_id": user.get("unique_id"),
                            "short_id": user.get("short_id"),
                            "sec_uid": user.get("sec_uid"),
                        }
                        print(
                            f"[probe] Detected user profile: {state['user_info']}",
                            flush=True,
                        )
                        save_json(STATUS_JSON, state)

                elif "/aweme/v1/web/collects/list/" in url and response.status == 200:
                    data = response.json()
                    raw_list = data.get("collects_list") or (
                        (data.get("data") or {}).get("collects_list")
                    ) or []
                    cols = []
                    for c in raw_list:
                        cols.append(
                            {
                                "collects_id": str(
                                    c.get("collects_id_str")
                                    or c.get("collects_id")
                                    or ""
                                ),
                                "collects_name": c.get("collects_name", ""),
                                "total_number": c.get("total_number", 0),
                                "create_time": c.get("create_time"),
                            }
                        )
                    if cols:
                        # Merge with existing collections
                        existing = {x["collects_id"]: x for x in state["collections"]}
                        for col in cols:
                            existing[col["collects_id"]] = col
                        state["collections"] = list(existing.values())
                        save_json(COLLECTS_LIST_JSON, state["collections"])
                        save_json(STATUS_JSON, state)
                        print(
                            f"[probe] Captured {len(state['collections'])} collections: "
                            + ", ".join(
                                f"{c['collects_name']}({c['total_number']})"
                                for c in state["collections"]
                            ),
                            flush=True,
                        )

                elif (
                    "/aweme/v1/web/collects/video/list/" in url
                    and response.status == 200
                ):
                    parsed = urlparse(url)
                    qs = parse_qs(parsed.query)
                    cid = (qs.get("collects_id") or ["unknown"])[0]
                    data = response.json()
                    aweme_list = data.get("aweme_list") or []
                    bucket = state["captured_items_by_collection"].setdefault(cid, {})
                    for item in aweme_list:
                        summary = summarize_aweme(item)
                        if summary["aweme_id"]:
                            bucket[summary["aweme_id"]] = summary
                    save_json(
                        COLLECTS_ITEMS_JSON, state["captured_items_by_collection"]
                    )
                    # Also dump raw page sample for schema verification
                    raw_sample_path = AUTH_DIR / f"raw_collect_{cid}_latest.json"
                    save_json(raw_sample_path, data)
                    save_json(STATUS_JSON, state)
                    print(
                        f"[probe] Captured {len(aweme_list)} items for collects_id={cid} "
                        f"(total unique={len(bucket)})",
                        flush=True,
                    )
            except Exception as exc:
                print(f"[probe] Response parse warning for {url[:80]}: {exc}", flush=True)

        context.on("response", on_response)

        page = context.pages[0] if context.pages else context.new_page()
        print(f"[probe] Navigating to {TARGET_URL}", flush=True)
        try:
            page.goto(TARGET_URL, wait_until="domcontentloaded", timeout=45000)
        except Exception as exc:
            print(f"[probe] Initial navigation warning: {exc}", flush=True)

        print(
            "[probe] Browser is open! Waiting for user login & collection browsing...",
            flush=True,
        )

        browser_closed = False

        def on_close(*_args):
            nonlocal browser_closed
            browser_closed = True

        context.on("close", on_close)

        last_cookie_dump = 0.0
        while not browser_closed:
            try:
                if not context.pages:
                    break
                now = time.time()
                if now - last_cookie_dump >= 3.0:
                    cookies = context.cookies("https://www.douyin.com")
                    names = {c["name"]: c["value"] for c in cookies}
                    is_logged = bool(
                        names.get("sessionid")
                        or names.get("sessionid_ss")
                        or names.get("LOGIN_STATUS") == "1"
                    )
                    if cookies:
                        save_json(COOKIES_JSON, cookies)
                        cookie_str = "; ".join(
                            f"{c['name']}={c['value']}" for c in cookies
                        )
                        COOKIE_TXT.write_text(cookie_str, encoding="utf-8")
                    if is_logged != state["logged_in"] or len(cookies) != state["cookie_count"]:
                        state["logged_in"] = is_logged
                        state["cookie_count"] = len(cookies)
                        save_json(STATUS_JSON, state)
                        if is_logged:
                            print(
                                f"[probe] Login session active! Saved {len(cookies)} cookies.",
                                flush=True,
                            )
                    last_cookie_dump = now
                page.wait_for_timeout(1000)
            except Exception:
                break

        print("[probe] Browser closed cleanly.", flush=True)


if __name__ == "__main__":
    main()
