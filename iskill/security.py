"""单密码门禁鉴权模块（无需账号，单访问口令保护全部 API 与本地媒体流）"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import string
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import AUTH_DIR, ROOT_DIR, ensure_dirs

ACCESS_AUTH_FILE = AUTH_DIR / "access_password.json"
ENV_FILE = ROOT_DIR / ".env"
COOKIE_NAME = "iskill_session"
SESSION_TTL_SECONDS = 30 * 24 * 3600  # 30 天免重复输密码（适配手机 PWA 桌面应用）
PBKDF2_ITERATIONS = 200_000

# 简易内存防爆破计数: ip -> (fail_count, lock_until_ts)
_FAILED_ATTEMPTS: dict[str, tuple[int, float]] = {}
MAX_FAIL_ATTEMPTS = 6
LOCKOUT_SECONDS = 60


def _now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def _read_dotenv_password() -> str | None:
    """支持从环境变量或项目根目录 .env 读取 ISKILL_ACCESS_PASSWORD。"""
    env_val = os.environ.get("ISKILL_ACCESS_PASSWORD", "").strip()
    if env_val:
        return env_val
    if not ENV_FILE.is_file():
        return None
    try:
        for raw_line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            if k.strip() == "ISKILL_ACCESS_PASSWORD":
                cleaned = v.strip().strip('"').strip("'")
                if cleaned:
                    return cleaned
    except OSError:
        return None
    return None


def _pbkdf2_hex(password: str, salt_hex: str) -> str:
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        PBKDF2_ITERATIONS,
    )
    return dk.hex()


def _load_or_init_auth_store() -> dict[str, Any]:
    ensure_dirs()
    if ACCESS_AUTH_FILE.is_file():
        try:
            data = json.loads(ACCESS_AUTH_FILE.read_text(encoding="utf-8"))
            if (
                isinstance(data, dict)
                and data.get("salt")
                and data.get("password_hash")
                and data.get("signing_secret")
            ):
                return data
        except Exception:
            pass

    # 首次启动自动初始化一个随机 8 位安全访问密码（保存在已被 gitignore 的 .auth/ 目录中）
    alphabet = string.ascii_letters + string.digits
    initial_pwd = "".join(secrets.choice(alphabet) for _ in range(8))
    salt_hex = secrets.token_hex(16)
    pwd_hash = _pbkdf2_hex(initial_pwd, salt_hex)
    store = {
        "salt": salt_hex,
        "password_hash": pwd_hash,
        "signing_secret": secrets.token_hex(32),
        "auto_generated_plain": initial_pwd,
        "updated_at": _now_iso(),
    }
    ACCESS_AUTH_FILE.write_text(
        json.dumps(store, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return store


def set_access_password(new_password: str) -> dict[str, Any]:
    """设置或修改平台单访问密码（立即使所有旧登录会话失效）。"""
    pwd = new_password.strip()
    if len(pwd) < 4:
        raise ValueError("访问密码长度至少为 4 位")
    ensure_dirs()
    existing_secret = None
    if ACCESS_AUTH_FILE.is_file():
        try:
            old = json.loads(ACCESS_AUTH_FILE.read_text(encoding="utf-8"))
            existing_secret = old.get("signing_secret")
        except Exception:
            existing_secret = None

    salt_hex = secrets.token_hex(16)
    pwd_hash = _pbkdf2_hex(pwd, salt_hex)
    store = {
        "salt": salt_hex,
        "password_hash": pwd_hash,
        "signing_secret": existing_secret or secrets.token_hex(32),
        "auto_generated_plain": None,
        "updated_at": _now_iso(),
    }
    ACCESS_AUTH_FILE.write_text(
        json.dumps(store, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return {
        "ok": True,
        "source": str(ACCESS_AUTH_FILE),
        "updated_at": store["updated_at"],
    }


def get_password_status() -> dict[str, Any]:
    """获取当前生效的访问密码来源状态（供 CLI 查看与服务启动提示）。"""
    store = _load_or_init_auth_store()
    env_pwd = _read_dotenv_password()
    if env_pwd:
        return {
            "enabled": True,
            "source": "env (ISKILL_ACCESS_PASSWORD)",
            "auto_generated_plain": None,
            "updated_at": store.get("updated_at"),
            "auth_file": str(ACCESS_AUTH_FILE),
        }
    return {
        "enabled": True,
        "source": "file (.auth/access_password.json)",
        "auto_generated_plain": store.get("auto_generated_plain"),
        "updated_at": store.get("updated_at"),
        "auth_file": str(ACCESS_AUTH_FILE),
    }


def _active_verifier() -> tuple[str, str]:
    """返回 (signing_secret, current_password_fingerprint_16)。"""
    store = _load_or_init_auth_store()
    signing_secret = str(store["signing_secret"])
    env_pwd = _read_dotenv_password()
    if env_pwd:
        fp = hashlib.sha256(
            f"env:{signing_secret}:{env_pwd}".encode("utf-8")
        ).hexdigest()[:16]
        return signing_secret, fp
    fp = hashlib.sha256(
        f"file:{store['salt']}:{store['password_hash']}".encode("utf-8")
    ).hexdigest()[:16]
    return signing_secret, fp


def check_rate_limit(client_ip: str) -> int:
    """若处于锁定冷却期，返回剩余秒数；否则返回 0。"""
    rec = _FAILED_ATTEMPTS.get(client_ip)
    if not rec:
        return 0
    _, lock_until = rec
    now = time.time()
    if lock_until > now:
        return int(lock_until - now) + 1
    return 0


def record_login_result(client_ip: str, success: bool) -> None:
    if success:
        _FAILED_ATTEMPTS.pop(client_ip, None)
        return
    now = time.time()
    cnt, lock_until = _FAILED_ATTEMPTS.get(client_ip, (0, 0.0))
    if lock_until and now >= lock_until:
        cnt = 0
    cnt += 1
    if cnt >= MAX_FAIL_ATTEMPTS:
        _FAILED_ATTEMPTS[client_ip] = (cnt, now + LOCKOUT_SECONDS)
    else:
        _FAILED_ATTEMPTS[client_ip] = (cnt, 0.0)


def verify_access_password(candidate: str) -> bool:
    """恒定时间校验输入的访问密码是否正确。"""
    if not candidate:
        return False
    store = _load_or_init_auth_store()
    env_pwd = _read_dotenv_password()
    if env_pwd:
        a = hashlib.sha256(candidate.encode("utf-8")).digest()
        b = hashlib.sha256(env_pwd.encode("utf-8")).digest()
        return hmac.compare_digest(a, b)
    cand_hash = _pbkdf2_hex(candidate, str(store["salt"]))
    return hmac.compare_digest(cand_hash, str(store["password_hash"]))


def issue_session_token(ttl_seconds: int = SESSION_TTL_SECONDS) -> str:
    signing_secret, fp = _active_verifier()
    exp = int(time.time()) + ttl_seconds
    nonce = secrets.token_hex(6)
    payload = f"{exp}.{fp}.{nonce}"
    sig = hmac.new(
        signing_secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{payload}.{sig}"


def verify_session_token(token: str | None) -> bool:
    if not token:
        return False
    parts = token.strip().split(".")
    if len(parts) != 4:
        return False
    exp_str, token_fp, nonce, sig = parts
    try:
        exp = int(exp_str)
    except ValueError:
        return False
    if exp < int(time.time()):
        return False

    signing_secret, current_fp = _active_verifier()
    if not hmac.compare_digest(token_fp, current_fp):
        return False

    payload = f"{exp_str}.{token_fp}.{nonce}"
    expected_sig = hmac.new(
        signing_secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(sig, expected_sig)
