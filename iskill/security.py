"""单密码门禁鉴权模块（默认关闭免密直连；用户按需开启后单访问口令保护全部 API 与本地媒体流）"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import datetime, timezone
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


def _read_dotenv_dict() -> dict[str, str]:
    out: dict[str, str] = {}
    if ENV_FILE.is_file():
        try:
            for raw_line in ENV_FILE.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
        except OSError:
            pass
    return out


def _get_env_setting(key: str) -> str | None:
    if key in os.environ:
        val = os.environ[key].strip()
        if val != "":
            return val
    dotenv = _read_dotenv_dict()
    val = dotenv.get(key, "").strip()
    return val if val != "" else None


def _parse_bool_str(val: str | None) -> bool | None:
    if val is None:
        return None
    low = val.strip().lower()
    if low in ("1", "true", "yes", "on"):
        return True
    if low in ("0", "false", "no", "off"):
        return False
    return None


def _pbkdf2_hex(password: str, salt_hex: str) -> str:
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        PBKDF2_ITERATIONS,
    )
    return dk.hex()


def _load_auth_store() -> dict[str, Any]:
    """读取本地门禁配置；若不存在或为旧版自动生成文件，默认 enabled=False（不启用加密门禁）。"""
    ensure_dirs()
    if ACCESS_AUTH_FILE.is_file():
        try:
            data = json.loads(ACCESS_AUTH_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                # 兼容上一版首次自动生成但用户并未主动开启的旧配置：自动归位为默认不启用
                if "enabled" not in data:
                    data["enabled"] = False
                    data.pop("auto_generated_plain", None)
                    ACCESS_AUTH_FILE.write_text(
                        json.dumps(data, ensure_ascii=False, indent=2),
                        encoding="utf-8",
                    )
                if not data.get("signing_secret"):
                    data["signing_secret"] = secrets.token_hex(32)
                return data
        except Exception:
            pass

    return {
        "enabled": False,
        "salt": "",
        "password_hash": "",
        "signing_secret": secrets.token_hex(32),
        "updated_at": _now_iso(),
    }


def _save_auth_store(store: dict[str, Any]) -> None:
    ensure_dirs()
    store["updated_at"] = _now_iso()
    ACCESS_AUTH_FILE.write_text(
        json.dumps(store, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def is_password_protection_enabled() -> bool:
    """
    判断当前是否启用单密码门禁（默认 False 不启用！）：
    1. 若显式设置了 ISKILL_AUTH_ENABLED (true/false)，优先遵循（但开启时必须配了密码）；
    2. 若环境变量/.env 显式传入了非空 ISKILL_ACCESS_PASSWORD，则视为启用；
    3. 否则读取 .auth/access_password.json 中的 enabled 字段（默认为 False）。
    """
    env_flag = _parse_bool_str(_get_env_setting("ISKILL_AUTH_ENABLED"))
    env_pwd = _get_env_setting("ISKILL_ACCESS_PASSWORD")
    store = _load_auth_store()
    has_file_pwd = bool(store.get("salt") and store.get("password_hash"))

    if env_flag is False:
        return False
    if env_flag is True:
        return bool(env_pwd or has_file_pwd)
    if env_pwd:
        return True
    return bool(store.get("enabled", False) and has_file_pwd)


def set_access_password(new_password: str, enable: bool = True) -> dict[str, Any]:
    """设置或修改平台单访问密码，并默认开启（也可传 enable=False 仅预置密码暂不开启）。"""
    pwd = new_password.strip()
    if len(pwd) < 4:
        raise ValueError("访问密码长度至少为 4 位")
    store = _load_auth_store()
    salt_hex = secrets.token_hex(16)
    pwd_hash = _pbkdf2_hex(pwd, salt_hex)
    store["salt"] = salt_hex
    store["password_hash"] = pwd_hash
    store["enabled"] = bool(enable)
    store.pop("auto_generated_plain", None)
    if not store.get("signing_secret"):
        store["signing_secret"] = secrets.token_hex(32)
    _save_auth_store(store)
    return {
        "ok": True,
        "enabled": store["enabled"],
        "source": str(ACCESS_AUTH_FILE),
        "updated_at": store["updated_at"],
    }


def set_password_protection_enabled(enabled: bool) -> dict[str, Any]:
    """单独开启或关闭单密码门禁开关。"""
    store = _load_auth_store()
    has_file_pwd = bool(store.get("salt") and store.get("password_hash"))
    env_pwd = _get_env_setting("ISKILL_ACCESS_PASSWORD")
    if enabled and not (has_file_pwd or env_pwd):
        raise ValueError(
            '尚未设置访问密码，请先执行 `iskill auth set-password "你的密码"` 设置密码并开启。'
        )
    store["enabled"] = bool(enabled)
    _save_auth_store(store)
    return {
        "ok": True,
        "enabled": store["enabled"],
        "has_password": bool(has_file_pwd or env_pwd),
        "source": str(ACCESS_AUTH_FILE),
        "updated_at": store["updated_at"],
    }


def get_password_status() -> dict[str, Any]:
    """获取当前访问门禁开关与密码来源状态。"""
    store = _load_auth_store()
    env_flag = _parse_bool_str(_get_env_setting("ISKILL_AUTH_ENABLED"))
    env_pwd = _get_env_setting("ISKILL_ACCESS_PASSWORD")
    has_file_pwd = bool(store.get("salt") and store.get("password_hash"))
    enabled = is_password_protection_enabled()

    if env_flag is False:
        source = "env (ISKILL_AUTH_ENABLED=false 强制关闭)"
    elif env_pwd:
        source = "env (ISKILL_ACCESS_PASSWORD)"
    elif has_file_pwd:
        source = "file (.auth/access_password.json)"
    else:
        source = "未配置（默认关闭免密直连）"

    return {
        "enabled": enabled,
        "has_password": bool(env_pwd or has_file_pwd),
        "source": source,
        "updated_at": store.get("updated_at"),
        "auth_file": str(ACCESS_AUTH_FILE),
    }


def _active_verifier() -> tuple[str, str]:
    """返回 (signing_secret, current_password_fingerprint_16)。"""
    store = _load_auth_store()
    if not ACCESS_AUTH_FILE.is_file():
        _save_auth_store(store)
    signing_secret = str(store["signing_secret"])
    env_pwd = _get_env_setting("ISKILL_ACCESS_PASSWORD")
    if env_pwd:
        fp = hashlib.sha256(
            f"env:{signing_secret}:{env_pwd}".encode("utf-8")
        ).hexdigest()[:16]
        return signing_secret, fp
    fp = hashlib.sha256(
        f"file:{store.get('salt', '')}:{store.get('password_hash', '')}".encode("utf-8")
    ).hexdigest()[:16]
    return signing_secret, fp


def check_rate_limit(client_ip: str) -> int:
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
    if not is_password_protection_enabled():
        return True
    if not candidate:
        return False
    store = _load_auth_store()
    env_pwd = _get_env_setting("ISKILL_ACCESS_PASSWORD")
    if env_pwd:
        a = hashlib.sha256(candidate.encode("utf-8")).digest()
        b = hashlib.sha256(env_pwd.encode("utf-8")).digest()
        return hmac.compare_digest(a, b)
    salt = str(store.get("salt", ""))
    pwd_hash = str(store.get("password_hash", ""))
    if not salt or not pwd_hash:
        return False
    cand_hash = _pbkdf2_hex(candidate, salt)
    return hmac.compare_digest(cand_hash, pwd_hash)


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
    if not is_password_protection_enabled():
        return True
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
