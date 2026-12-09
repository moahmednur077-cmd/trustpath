"""Demo data. Run `python seed_data.py` to reset the database."""
import json
import sqlite3

SCHEMA = """
DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS mock_registry; DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS consent; DROP TABLE IF EXISTS handshakes;
CREATE TABLE users(id INTEGER PRIMARY KEY, role TEXT, name TEXT, email TEXT, phone TEXT, data TEXT);
CREATE TABLE mock_registry(license_no TEXT PRIMARY KEY, business_name TEXT, expiry TEXT);
CREATE TABLE messages(id INTEGER PRIMARY KEY, consultant_id INT, student_id INT, sender_id INT,
  text TEXT, flags TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE consent(student_id INTEGER PRIMARY KEY, share_gpa INT DEFAULT 0, share_countries INT DEFAULT 0);
CREATE TABLE handshakes(code TEXT PRIMARY KEY, consultant_id INT, student_id INT, created TEXT DEFAULT CURRENT_TIMESTAMP);
"""

REGISTRY = [
    ("LIC-1001", "Bright Path Education Consulting", "2030-12-31"),
    ("LIC-1002", "Global Gateway Advisors", "2031-06-30"),
    ("LIC-0457", "Old Harbor Study Services", "2022-03-01"),
]

# data: consultant -> business_name, license_no ; student -> gpa, transcript_name, transcript_gpa, countries
USERS = [
    (1, "consultant", "Genuine Consultant", "ayesha@brightpath.example", "+1-555-0101",
     {"business_name": "Bright Path Education Consulting", "license_no": "LIC-1001"}),
    (2, "consultant", "Fake Consultant", "deals@fastvisa.example", "+1-555-0199",
     {"business_name": "Elite Visa Masters", "license_no": "LIC-9999"}),
    (3, "student", "Genuine Student", "maria@student.example", "+1-555-0103",
     {"gpa": 3.7, "transcript_name": "Genuine Student", "transcript_gpa": 3.7,
      "countries": ["Canada", "Germany"]}),
    (4, "student", "Suspicious Student", "alex@student.example", "+1-555-0104",
     {"gpa": 3.9, "transcript_name": "Suspicious Student", "transcript_gpa": 2.4,
      "countries": ["USA", "UK"]}),
]

MESSAGES = [
    (1, 3, 1, "Hi Maria, happy to review your Canada and Germany options. Share what you can."),
    (2, 3, 2, "Guaranteed visa approval! Pay now to lock your spot, offer ends today."),
]


def seed(conn: sqlite3.Connection, flagger=None):
    conn.executescript(SCHEMA)
    conn.executemany("INSERT INTO mock_registry VALUES(?,?,?)", REGISTRY)
    for uid, role, name, email, phone, data in USERS:
        conn.execute("INSERT INTO users VALUES(?,?,?,?,?,?)", (uid, role, name, email, phone, json.dumps(data)))
        if role == "student":
            conn.execute("INSERT INTO consent(student_id) VALUES(?)", (uid,))
    for cid, sid, sender, text in MESSAGES:
        flags = json.dumps(flagger(text) if flagger else [])
        conn.execute("INSERT INTO messages(consultant_id,student_id,sender_id,text,flags) VALUES(?,?,?,?,?)",
                     (cid, sid, sender, text, flags))
    conn.commit()


if __name__ == "__main__":
    from app.main import DB, flag_text
    c = sqlite3.connect(DB)
    seed(c, flag_text)
    print("seeded", DB)
