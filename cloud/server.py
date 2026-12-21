"""Personal, authenticated loopback-only Google Cloud French speech service."""
import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# France French only. Keep the original Neural2 choices for compatibility.
# Chirp 3 HD names from Google Cloud's supported language list.
CHIRP3_NAMES = (
    "Achernar", "Achird", "Algenib", "Algieba", "Alnilam", "Aoede",
    "Autonoe", "Callirrhoe", "Charon", "Despina", "Enceladus", "Erinome",
    "Fenrir", "Gacrux", "Iapetus", "Kore", "Laomedeia", "Leda", "Orus",
    "Puck", "Pulcherrima", "Rasalgethi", "Sadachbia", "Sadaltager", "Schedar",
    "Sulafat", "Umbriel", "Vindemiatrix", "Zephyr", "Zubenelgenubi",
)
VOICES = {f"fr-FR-Neural2-{letter}" for letter in "ABCD"} | {
    f"fr-FR-Chirp3-HD-{name}" for name in CHIRP3_NAMES
}
LIMIT = 700_000  # UTF-8 bytes: conservative limit below 1M characters
DATA = Path.home() / ".parle-tcf"
TOKEN_FILE = DATA / "token"
LOCK = threading.Lock()


class RequestError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def validate(data):
    if not isinstance(data, dict):
        raise RequestError("无效请求")
    text = data.get("text")
    voice = data.get("voice")
    rate = data.get("rate")
    if not isinstance(text, str) or not 1 <= len(text.strip()) <= 1000:
        raise RequestError("文本长度必须为 1–1000 字符")
    if not isinstance(voice, str) or voice not in VOICES:
        raise RequestError("不支持的法语声音")
    if type(rate) not in (float, int) or not .5 <= rate <= 1.5:
        raise RequestError("无效语速")
    return " ".join(text.split()), voice, round(rate, 2)


class SpeechStore:
    def __init__(self, directory, synthesize, limit=LIMIT):
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.db = directory / "speech.sqlite3"
        self.synthesize = synthesize
        self.limit = limit
        with sqlite3.connect(self.db) as db:
            db.execute("CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, audio BLOB NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS usage (month TEXT PRIMARY KEY, chars INTEGER NOT NULL)")

    def speak(self, data):
        text, voice, rate = validate(data)
        key = hashlib.sha256(json.dumps([text, voice, rate], ensure_ascii=False).encode()).hexdigest()
        with LOCK:
            with sqlite3.connect(self.db) as db:
                cached = db.execute("SELECT audio FROM cache WHERE key=?", (key,)).fetchone()
                if cached:
                    return cached[0], True
                month = datetime.now(timezone.utc).strftime("%Y-%m")
                db.execute("BEGIN IMMEDIATE")
                used = db.execute("SELECT chars FROM usage WHERE month=?", (month,)).fetchone()
                total = (used[0] if used else 0) + len(text.encode("utf-8"))
                if total > self.limit:
                    raise RequestError("已达本服务月度用量上限；请切换为本机语音。", 429)
                db.execute("INSERT INTO usage VALUES (?,?) ON CONFLICT(month) DO UPDATE SET chars=excluded.chars", (month,total))
            # Reserve before sending. Failed requests count conservatively.
            audio = self.synthesize(text, voice, rate)
            with sqlite3.connect(self.db) as db:
                db.execute("INSERT OR REPLACE INTO cache VALUES (?,?)", (key,audio))
            return audio, False


def google_synthesize(text, voice, rate):
    from google.cloud import texttospeech
    client = texttospeech.TextToSpeechClient()
    response = client.synthesize_speech(
        input=texttospeech.SynthesisInput(text=text),
        voice=texttospeech.VoiceSelectionParams(language_code="fr-FR", name=voice),
        audio_config=texttospeech.AudioConfig(audio_encoding=texttospeech.AudioEncoding.MP3, speaking_rate=rate),
        timeout=20,
    )
    return response.audio_content


def make_handler(token, store):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, status, payload):
            content = json.dumps(payload, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def do_POST(self):
            if self.path != "/speak" or self.headers.get("Host") != "127.0.0.1:8765":
                return self.reply(404, {"error":"Not found"})
            if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer "+token).encode()):
                return self.reply(403, {"error":"本地服务 Token 无效"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 1 <= length <= 8192:
                    raise RequestError("请求大小无效", 413)
                data = json.loads(self.rfile.read(length))
                audio, cached = store.speak(data)
                self.reply(200, {"audio":base64.b64encode(audio).decode(), "cached":cached})
            except RequestError as err:
                self.reply(err.status, {"error":str(err)})
            except (ValueError, TypeError):
                self.reply(400, {"error":"请求参数无效"})
            except Exception as err:
                # Do not expose credentials or text in logs.
                print("Cloud synthesis error:", type(err).__name__, flush=True)
                self.reply(502, {"error":"Google Cloud 请求失败。检查 ADC 登录、项目、账单、API 是否启用。"})
    return Handler


def main():
    DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
    if not TOKEN_FILE.exists():
        fd = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd,"w") as f:
            f.write(secrets.token_urlsafe(32))
    token = TOKEN_FILE.read_text().strip()
    store = SpeechStore(DATA, google_synthesize)
    server = ThreadingHTTPServer(("127.0.0.1",8765), make_handler(token,store))
    print("Parle TCF 本地服务: http://127.0.0.1:8765")
    print("请将下面的 Token 填入 Chrome 插件设置（勿分享）:")
    print(token, flush=True)
    print("按 Ctrl+C 停止服务。", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
