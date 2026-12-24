"""全局路径与默认配置"""

from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
AUTH_DIR = ROOT_DIR / ".auth"
PROFILE_DIR = AUTH_DIR / "browser_profile"
COOKIES_JSON = AUTH_DIR / "cookies.json"
COOKIE_TXT = AUTH_DIR / "cookie_header.txt"
PROBE_STATUS_JSON = AUTH_DIR / "probe_status.json"

VENDOR_DIR = ROOT_DIR / "vendor"
TIKTOK_DOWNLOADER_DIR = VENDOR_DIR / "TikTokDownloader"

DATA_DIR = ROOT_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
DB_PATH = DATA_DIR / "interview.db"

WEB_DIR = ROOT_DIR / "web"
WEB_DIST_DIR = WEB_DIR / "dist"

DEFAULT_COLLECTION_NAME = "面试"
DEFAULT_DOUYIN_UNIQUE_ID = "Diamondore76"


def ensure_dirs() -> None:
    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
