import os
import sqlite3
from datetime import date
from pathlib import Path

from flask import Flask, jsonify, request
from werkzeug.security import generate_password_hash

# AI-assisted (ChatGPT), reviewed and tested by me.
app = Flask(__name__)

DATABASE_PATH = os.environ.get("DATABASE_PATH", "arena.db")
APP_ENV = os.environ.get("APP_ENV", "development")

app.config["SECRET_KEY"] = os.environ.get(
    "SECRET_KEY", "dev-only-secret"
)
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

SEED_PASSWORDS = {
    "nandhini@aadukalam.in": "Staff@2026",
    "arun@example.com": "Arun@2026",
    "divya@example.com": "Divya@2026",
    "farhan@example.com": "Farhan@2026",
}


def get_db():
    db = sqlite3.connect(DATABASE_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db():
    db = get_db()

    try:
        schema = Path("schema.sql").read_text(encoding="utf-8-sig")
        seed = Path("seed.sql").read_text(encoding="utf-8-sig")

        db.executescript(schema)
        db.executescript(seed)

        for email, password in SEED_PASSWORDS.items():
            password_hash = generate_password_hash(password)
            db.execute(
                "UPDATE users SET password_hash = ? WHERE email = ?",
                (password_hash, email),
            )

        db.commit()
    finally:
        db.close()


# Initialize the database only when it does not already exist.
if not Path(DATABASE_PATH).exists():
    init_db()


@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "Not found"}), 404


@app.errorhandler(405)
def method_not_allowed(error):
    return jsonify({"error": "Method not allowed"}), 405


@app.errorhandler(500)
def internal_server_error(error):
    return jsonify({"error": "Internal server error"}), 500


@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "env": APP_ENV,
    }), 200


@app.get("/api/courts")
def list_courts():
    sport = request.args.get("sport")

    db = get_db()
    try:
        if sport:
            rows = db.execute(
                """
                SELECT id, name, sport, price_per_hour
                FROM courts
                WHERE is_active = 1
                  AND LOWER(sport) = LOWER(?)
                ORDER BY id
                """,
                (sport,),
            ).fetchall()
        else:
            rows = db.execute(
                """
                SELECT id, name, sport, price_per_hour
                FROM courts
                WHERE is_active = 1
                ORDER BY id
                """
            ).fetchall()

        return jsonify([dict(row) for row in rows]), 200
    finally:
        db.close()


@app.get("/api/courts/<int:court_id>")
def court_details(court_id):
    db = get_db()
    try:
        row = db.execute(
            """
            SELECT id, name, sport, price_per_hour
            FROM courts
            WHERE id = ? AND is_active = 1
            """,
            (court_id,),
        ).fetchone()

        if row is None:
            return jsonify({"error": "Not found"}), 404

        return jsonify(dict(row)), 200
    finally:
        db.close()


@app.get("/api/courts/<int:court_id>/slots")
def court_slots(court_id):
    requested_date = request.args.get("date")

    if not requested_date:
        return jsonify({
            "error": "Invalid date",
            "details": "A date in YYYY-MM-DD format is required.",
        }), 400

    try:
        parsed_date = date.fromisoformat(requested_date)
        if parsed_date.isoformat() != requested_date:
            raise ValueError
    except ValueError:
        return jsonify({
            "error": "Invalid date",
            "details": "Use a valid date in YYYY-MM-DD format.",
        }), 400

    db = get_db()
    try:
        court = db.execute(
            """
            SELECT id
            FROM courts
            WHERE id = ? AND is_active = 1
            """,
            (court_id,),
        ).fetchone()

        if court is None:
            return jsonify({"error": "Not found"}), 404

        bookings = db.execute(
            """
            SELECT start_hour, hours
            FROM bookings
            WHERE court_id = ?
              AND play_date = ?
              AND status = 'booked'
            """,
            (court_id, requested_date),
        ).fetchall()

        slots = []

        for hour in range(6, 22):
            available = not any(
                hour >= booking["start_hour"]
                and hour < booking["start_hour"] + booking["hours"]
                for booking in bookings
            )

            slots.append({
                "hour": hour,
                "available": available,
            })

        return jsonify({
            "court_id": court_id,
            "date": requested_date,
            "slots": slots,
        }), 200
    finally:
        db.close()


if __name__ == "__main__":
    app.run(debug=(APP_ENV == "development"))
