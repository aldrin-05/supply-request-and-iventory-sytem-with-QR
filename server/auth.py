import hashlib
import re
import secrets
from flask import request, redirect, render_template, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
import psycopg

permissions = {
    "Requester": ("Submitted",),
    "Supervisor": ("Approved", "Rejected"),
    "Supply staff": ("Receipt", "Adjustment", "Change minimum", "Released"),
    "Management": (),
}
departments = (
    "Registrar",
    "College of Engineering",
    "Human Resources",
    "University Library",
    "Finance Office",
)
dummy = generate_password_hash(secrets.token_hex())


def initialize_auth(conn):
    conn.execute("""CREATE TABLE IF NOT EXISTS desk_users (
        username text PRIMARY KEY, password text NOT NULL, role text NOT NULL,
        department text, failures int NOT NULL DEFAULT 0, blocked_until timestamptz)""")
    conn.execute("""CREATE TABLE IF NOT EXISTS desk_sessions (
        digest text PRIMARY KEY, username text NOT NULL REFERENCES desk_users ON DELETE CASCADE,
        expires timestamptz NOT NULL DEFAULT now()+interval '8 hours')""")


def provision(conn, name, password, role, department=None):
    if not re.fullmatch("[a-z0-9_.-]{3,40}", name) or not 12 <= len(password) <= 128:
        raise ValueError(
            "Use 3–40 lowercase letters, digits, dots, hyphens or underscores and a 12–128 character password."
        )
    if role not in permissions or (
        role == "Requester" and department not in departments
    ):
        raise ValueError("Unknown role or department")
    conn.execute(
        """INSERT INTO desk_users(username,password,role,department) VALUES (%s,%s,%s,%s)
        ON CONFLICT(username) DO UPDATE SET password=excluded.password,role=excluded.role,
        department=excluded.department,failures=0,blocked_until=NULL""",
        (name, generate_password_hash(password), role, department),
    )
    conn.execute("DELETE FROM desk_sessions WHERE username=%s", (name,))


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current(conn):
    row = conn.execute(
        """SELECT username,role,department FROM desk_sessions
        JOIN desk_users USING(username) WHERE digest=%s AND expires>now() FOR SHARE""",
        (digest(request.cookies.get("desk_session", "")),),
    ).fetchone()
    if row:
        return dict(username=row[0], role=row[1], department=row[2])


def register(app):
    @app.before_request
    def guard():
        if (
            request.method == "POST"
            and request.headers.get("Origin") != "http://127.0.0.1:8080"
        ):
            return jsonify(error="Origin rejected"), 403

    @app.after_request
    def headers(response):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.post("/login")
    def login():
        name = request.form.get("username", "").strip().lower()
        password = request.form.get("password", "")
        with psycopg.connect(**app.config["DB"]) as conn:
            row = conn.execute(
                "SELECT password, blocked_until>now() FROM desk_users WHERE username=%s FOR UPDATE",
                (name,),
            ).fetchone()
            valid = check_password_hash(
                row[0] if row and not row[1] else dummy, password
            )
            if not row or row[1] or not valid:
                if row and not row[1]:
                    conn.execute(
                        """UPDATE desk_users SET failures=mod(failures+1,5),
                        blocked_until=CASE WHEN failures=4 THEN now()+interval '5 minutes' END
                        WHERE username=%s""",
                        (name,),
                    )
                return render_template("login.html", failed=True), 401
            conn.execute(
                "UPDATE desk_users SET failures=0,blocked_until=NULL WHERE username=%s",
                (name,),
            )
            conn.execute(
                "DELETE FROM desk_sessions WHERE expires<=now() OR digest=%s",
                (digest(request.cookies.get("desk_session", "")),),
            )
            token = secrets.token_urlsafe(32)
            conn.execute(
                "INSERT INTO desk_sessions(digest,username) VALUES (%s,%s)",
                (digest(token), name),
            )
        response = redirect("/", 303)
        response.set_cookie("desk_session", token, httponly=True, samesite="Strict")
        return response

    @app.post("/logout")
    def logout():
        with psycopg.connect(**app.config["DB"]) as conn:
            conn.execute(
                "DELETE FROM desk_sessions WHERE digest=%s",
                (digest(request.cookies.get("desk_session", "")),),
            )
        response = redirect("/", 303)
        response.delete_cookie("desk_session")
        return response
