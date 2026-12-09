import json
import os
import re
import secrets
import sqlite3
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel

from seed_data import seed

DB = os.environ.get("TRUSTPATH_DB", "trustpath.db")
STATIC = Path(__file__).parent / "static"
SESSIONS: dict[str, int] = {}

app = FastAPI(title="TrustPath", description="Verify before you trust. Both sides.")


def db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = sqlite3.connect(DB)
    seed(conn, flag_text)
    conn.close()
    SESSIONS.clear()


# ---------- trust scoring ----------
def _norm(s):
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def compute_trust(conn, user) -> dict:
    d = json.loads(user["data"])
    checks = []  # (label, passed, points)
    if user["role"] == "consultant":
        reg = conn.execute("SELECT * FROM mock_registry WHERE license_no=?", (d["license_no"],)).fetchone()
        checks.append(("License found in registry", reg is not None, 40,
                       "License %s is not in the registry" % d["license_no"]))
        match = reg is not None and _norm(reg["business_name"]) == _norm(d["business_name"])
        checks.append(("Business name matches registry", match, 30,
                       "Business name does not match the registry record"))
        valid = reg is not None and reg["expiry"] >= date.today().isoformat()
        checks.append(("License is not expired", valid, 30,
                       "License is expired or cannot be checked"))
    else:
        checks.append(("Transcript name matches profile", _norm(d["transcript_name"]) == _norm(user["name"]), 50,
                       "Transcript name does not match the profile name"))
        checks.append(("Transcript GPA matches profile", abs(d["transcript_gpa"] - d["gpa"]) < 0.05, 50,
                       "Profile GPA %.1f differs from transcript GPA %.1f" % (d["gpa"], d["transcript_gpa"])))
    score = sum(p for _, ok, p, _ in checks if ok)
    reasons = [{"ok": True, "text": l} if ok else {"ok": False, "text": bad} for l, ok, _, bad in checks]
    risk = "low" if score >= 80 else "medium" if score >= 50 else "high"
    return {"score": score, "risk": risk, "status": "verified" if score >= 80 else "flagged", "reasons": reasons}


# ---------- chat flags ----------
RULES = [
    ("guarantee", "high", r"guarantee|100% (?:approval|success)|sure (?:visa|approval)",
     "Guarantee claim: no one can promise visa or admission outcomes."),
    ("pay_now", "high", r"pay (?:now|today|immediately)|send (?:the )?(?:money|payment|fee)|wire transfer|advance (?:fee|payment)",
     "Pressure to pay right away. Check the license and get a written agreement first."),
    ("urgency", "medium", r"urgent|hurry|last chance|offer ends|limited slots?|today only|act now|right now",
     "Urgency language is often used to rush decisions."),
    ("credentials", "high", r"password|otp|one[- ]time (?:code|password)|verification code|pin number",
     "Asks for a password or OTP. Never share these."),
]


def flag_text(text: str) -> list[dict]:
    return [{"type": t, "risk": r, "reason": why} for t, r, rx, why in RULES if re.search(rx, text, re.I)]


# ---------- auth / helpers ----------
def current_user(authorization: str = Header(default="")):
    uid = SESSIONS.get(authorization.replace("Bearer ", "").strip())
    if uid is None:
        raise HTTPException(401, "Log in first")
    return uid


def get_user(conn, uid):
    u = conn.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    if not u:
        raise HTTPException(404, "User not found")
    return u


def pair(me, other):
    if me["role"] == other["role"]:
        raise HTTPException(400, "Chat is between a consultant and a student")
    return (me["id"], other["id"]) if me["role"] == "consultant" else (other["id"], me["id"])


def handshake_for(conn, cid, sid):
    return conn.execute("SELECT * FROM handshakes WHERE consultant_id=? AND student_id=?", (cid, sid)).fetchone()


def consent_of(conn, sid):
    c = conn.execute("SELECT * FROM consent WHERE student_id=?", (sid,)).fetchone()
    return {"share_gpa": bool(c["share_gpa"]), "share_countries": bool(c["share_countries"])}


# ---------- API ----------
class LoginIn(BaseModel):
    user_id: int


class MessageIn(BaseModel):
    to_id: int
    text: str


class ConsentIn(BaseModel):
    share_gpa: bool
    share_countries: bool


class HandshakeIn(BaseModel):
    peer_id: int


@app.get("/api/users")
def list_users():
    with db() as conn:
        return [{"id": u["id"], "name": u["name"], "role": u["role"]} for u in conn.execute("SELECT * FROM users")]


@app.post("/api/login")
def login(body: LoginIn):
    with db() as conn:
        u = get_user(conn, body.user_id)
    token = secrets.token_hex(16)
    SESSIONS[token] = u["id"]
    return {"token": token, "user": {"id": u["id"], "name": u["name"], "role": u["role"]}}


@app.get("/api/profile/{user_id}")
def profile(user_id: int, me: int = Depends(current_user)):
    with db() as conn:
        viewer, target = get_user(conn, me), get_user(conn, user_id)
        d = json.loads(target["data"])
        out = {"id": target["id"], "name": target["name"], "role": target["role"],
               "trust": compute_trust(conn, target), "is_self": me == user_id}
        if me == user_id:
            out.update(d, email=target["email"], phone=target["phone"], contact="visible")
            if target["role"] == "student":
                out["consent"] = consent_of(conn, user_id)
            return out
        if viewer["role"] == target["role"]:
            raise HTTPException(403, "You can only view the other side")
        cid, sid = pair(viewer, target)
        if target["role"] == "consultant":
            out.update(business_name=d["business_name"], license_no=d["license_no"])
        else:  # consent enforced here on the server
            c = consent_of(conn, target["id"])
            if c["share_gpa"]:
                out["gpa"] = d["gpa"]
            if c["share_countries"]:
                out["countries"] = d["countries"]
            out["shared"] = [k for k, v in (("gpa", c["share_gpa"]), ("countries", c["share_countries"])) if v]
        if handshake_for(conn, cid, sid):
            out.update(email=target["email"], phone=target["phone"], contact="visible")
        else:
            out["contact"] = "locked"
        return out


@app.get("/api/messages/{peer_id}")
def get_messages(peer_id: int, me: int = Depends(current_user)):
    with db() as conn:
        cid, sid = pair(get_user(conn, me), get_user(conn, peer_id))
        rows = conn.execute("SELECT * FROM messages WHERE consultant_id=? AND student_id=? ORDER BY id", (cid, sid))
        return [{"id": r["id"], "sender_id": r["sender_id"], "text": r["text"],
                 "flags": json.loads(r["flags"]), "created": r["created"]} for r in rows]


@app.post("/api/messages")
def send_message(body: MessageIn, me: int = Depends(current_user)):
    text = body.text.strip()
    if not text:
        raise HTTPException(400, "Message is empty")
    flags = flag_text(text)
    with db() as conn:
        cid, sid = pair(get_user(conn, me), get_user(conn, body.to_id))
        cur = conn.execute("INSERT INTO messages(consultant_id,student_id,sender_id,text,flags) VALUES(?,?,?,?,?)",
                           (cid, sid, me, text, json.dumps(flags)))
    return {"id": cur.lastrowid, "text": text, "flags": flags,
            "note": "Flags are warnings, not verdicts." if flags else ""}


@app.get("/api/consent")
def get_consent(me: int = Depends(current_user)):
    with db() as conn:
        if get_user(conn, me)["role"] != "student":
            raise HTTPException(403, "Only students have consent settings")
        return consent_of(conn, me)


@app.put("/api/consent")
def set_consent(body: ConsentIn, me: int = Depends(current_user)):
    with db() as conn:
        if get_user(conn, me)["role"] != "student":
            raise HTTPException(403, "Only students have consent settings")
        conn.execute("UPDATE consent SET share_gpa=?, share_countries=? WHERE student_id=?",
                     (int(body.share_gpa), int(body.share_countries), me))
    return {"share_gpa": body.share_gpa, "share_countries": body.share_countries}


@app.post("/api/handshake")
def handshake(body: HandshakeIn, me: int = Depends(current_user)):
    with db() as conn:
        cid, sid = pair(get_user(conn, me), get_user(conn, body.peer_id))
        existing = handshake_for(conn, cid, sid)
        if existing:
            return {"code": existing["code"], "url": "/verify/" + existing["code"], "existing": True}
        problems = []
        for u in (get_user(conn, cid), get_user(conn, sid)):
            t = compute_trust(conn, u)
            if t["status"] != "verified":
                problems.append("%s is not verified (score %d)" % (u["name"], t["score"]))
        for r in conn.execute("SELECT flags FROM messages WHERE consultant_id=? AND student_id=?", (cid, sid)):
            if any(f["risk"] == "high" for f in json.loads(r["flags"])):
                problems.append("A high-risk flag was raised in this chat")
                break
        if problems:
            raise HTTPException(409, "Handshake blocked: " + "; ".join(problems) + ".")
        code = secrets.token_urlsafe(6)
        conn.execute("INSERT INTO handshakes(code,consultant_id,student_id) VALUES(?,?,?)", (code, cid, sid))
    return {"code": code, "url": "/verify/" + code, "existing": False}


@app.get("/verify/{code}", response_class=HTMLResponse)
def verify_page(code: str):
    with db() as conn:
        h = conn.execute("SELECT * FROM handshakes WHERE code=?", (code,)).fetchone()
        if not h:
            return HTMLResponse(_page("Not found", "<p>No handshake with this code.</p>"), 404)
        rows = ""
        for uid in (h["consultant_id"], h["student_id"]):
            u = get_user(conn, uid)
            t = compute_trust(conn, u)
            rows += '<div class="row"><b>%s</b> <i>%s</i><span class="chip %s">%s %d/100</span></div>' % (
                _esc(u["name"]), u["role"], "green" if t["status"] == "verified" else "red", t["status"], t["score"])
        body = "<p>Both sides were verified and no high-risk flags were found when this handshake was created on %s.</p>%s" % (
            _esc(h["created"]), rows)
    return HTMLResponse(_page("Handshake " + _esc(code), body))


def _esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def _page(title, body):
    return ("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
            "<title>TrustPath</title><style>body{font-family:system-ui;background:#f4f6fb;margin:0}"
            "header{background:#0a1f44;color:#fff;padding:18px 32px;font-weight:700}main{max-width:560px;margin:32px auto;"
            "background:#fff;padding:28px;border-radius:14px;box-shadow:0 4px 18px #0a1f4422;color:#0a1f44}"
            ".row{display:flex;gap:10px;align-items:center;padding:12px 0;border-top:1px solid #e3e8f2}.row span{margin-left:auto}"
            ".chip{padding:4px 12px;border-radius:99px;font-size:13px;font-weight:600}"
            ".green{background:#d9f5e3;color:#126c35}.red{background:#fde0e0;color:#a31f1f}</style>"
            "<header>TrustPath</header><main><h2>%s</h2>%s</main>" % (title, body))


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(STATIC / "index.html")


init_db()
