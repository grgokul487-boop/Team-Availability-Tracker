"""Team Availability Tracker - a small Flask + SQLite application."""

import sqlite3
from contextlib import closing
from pathlib import Path

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

# The database file always lives next to this file,
# no matter which folder you run the command from.
DATABASE = Path(__file__).resolve().parent / "team.db"

SAMPLE_MEMBERS = [
    ("Gokul Raj", "Team Lead"),
    ("Arun Kumar", "Frontend Developer"),
    ("Priya", "Backend Developer"),
    ("Karthik", "UI/UX Designer"),
    ("Divya", "Python Developer"),
    ("Rahul", "Tester"),
    ("Sanjay", "Database Developer"),
]

# Largest integer SQLite can store. Bigger IDs cannot exist.
MAX_SQLITE_INT = 2**63 - 1

app = Flask(__name__)
app.json.sort_keys = False


def get_connection():
    """Open a new connection whose rows can be read by column name."""
    connection = sqlite3.connect(DATABASE, timeout=5)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    """Create the table, and add sample members only on the very first run."""
    with closing(get_connection()) as connection:
        # "with connection" commits on success and rolls back on an error.
        with connection:
            # Lock first, so two starting processes cannot both insert samples.
            connection.execute("BEGIN IMMEDIATE")
            table_exists = connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?",
                ("table", "members"),
            ).fetchone()
            if table_exists:
                return

            connection.execute(
                """
                CREATE TABLE members (
                    id        INTEGER PRIMARY KEY AUTOINCREMENT,
                    name      TEXT    NOT NULL,
                    role      TEXT    NOT NULL,
                    available BOOLEAN DEFAULT TRUE
                )
                """
            )
            connection.executemany(
                "INSERT INTO members (name, role) VALUES (?, ?)", SAMPLE_MEMBERS
            )


def member_to_dict(row):
    """SQLite stores booleans as 0/1, so convert them to real true/false."""
    return {
        "id": row["id"],
        "name": row["name"],
        "role": row["role"],
        "available": bool(row["available"]),
    }


def error_response(message, status):
    return jsonify({"error": message}), status


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/members")
def get_members():
    with closing(get_connection()) as connection:
        rows = connection.execute(
            "SELECT id, name, role, available FROM members ORDER BY id"
        ).fetchall()

    response = jsonify([member_to_dict(row) for row in rows])
    response.headers["Cache-Control"] = "no-store"  # always serve fresh data
    return response


@app.patch("/members/<member_id>")
def update_member(member_id):
    # 1. Validate the ID.
    if not (member_id.isascii() and member_id.isdecimal() and len(member_id) <= 19):
        return error_response(f"Member '{member_id}' was not found.", 404)
    member_id = int(member_id)
    if member_id > MAX_SQLITE_INT:
        return error_response(f"Member {member_id} was not found.", 404)

    # 2. Validate the request body.
    if not request.is_json:
        return error_response("Content-Type must be application/json.", 415)

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("Request body must be a valid JSON object.", 400)
    if "available" not in data:
        return error_response("The 'available' field is required.", 400)
    if set(data) != {"available"}:
        return error_response("Only the 'available' field can be updated.", 400)
    if not isinstance(data["available"], bool):
        return error_response("'available' must be true or false.", 400)

    # 3. Save the change and read back what was stored.
    with closing(get_connection()) as connection:
        with connection:
            cursor = connection.execute(
                "UPDATE members SET available = ? WHERE id = ?",
                (int(data["available"]), member_id),
            )
            if cursor.rowcount == 0:
                return error_response(f"Member {member_id} was not found.", 404)
            row = connection.execute(
                "SELECT id, name, role, available FROM members WHERE id = ?",
                (member_id,),
            ).fetchone()

    return jsonify(member_to_dict(row))


@app.errorhandler(sqlite3.Error)
def handle_database_error(error):
    app.logger.exception("Database error: %s", error)
    return error_response("A database error occurred. Please try again.", 500)


@app.errorhandler(HTTPException)
def handle_http_error(error):
    response = error.get_response()
    response.data = app.json.dumps({"error": error.description})
    response.content_type = "application/json"
    return response


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    app.logger.exception("Unexpected error: %s", error)
    return error_response("Something went wrong on the server. Please try again.", 500)


init_db()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
