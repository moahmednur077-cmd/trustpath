# cURL examples

Base URL `http://127.0.0.1:8000`. Demo user ids: 1 Genuine Consultant, 2 Fake Consultant, 3 Genuine Student, 4 Suspicious Student.

```
# List demo accounts
curl http://127.0.0.1:8000/api/users

# Login (returns a token; use it as TOKEN below)
curl -X POST http://127.0.0.1:8000/api/login -H "Content-Type: application/json" -d '{"user_id": 1}'

# Profile and trust score (consent applied for the viewer)
curl http://127.0.0.1:8000/api/profile/3 -H "Authorization: Bearer $TOKEN"

# Read chat with a peer
curl http://127.0.0.1:8000/api/messages/3 -H "Authorization: Bearer $TOKEN"

# Send a message (returns flags)
curl -X POST http://127.0.0.1:8000/api/messages -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"to_id": 3, "text": "Hello, happy to help"}'

# Get consent (student token)
curl http://127.0.0.1:8000/api/consent -H "Authorization: Bearer $TOKEN"

# Set consent (student token)
curl -X PUT http://127.0.0.1:8000/api/consent -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"share_gpa": true, "share_countries": false}'

# Start handshake
curl -X POST http://127.0.0.1:8000/api/handshake -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"peer_id": 3}'

# Public verification page
curl http://127.0.0.1:8000/verify/CODE
```
