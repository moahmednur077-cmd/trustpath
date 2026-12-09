# TrustPath

Verify before you trust. Both sides. A small FastAPI + SQLite demo that scores consultants and students, flags risky chat messages, enforces student consent and gates a handshake.

## Install and run

```
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000 (page) or http://127.0.0.1:8000/docs (Swagger). The demo database `trustpath.db` is reset from `seed_data.py` on every start.

## Test

```
pytest -q
```

See `curl_examples.md` for one cURL per API.
