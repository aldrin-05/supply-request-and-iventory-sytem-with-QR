"""Integration check against an isolated schema on the running local database."""

from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import psycopg
from app import ROOT, app, initialize


def test_transactions():
    schema = "test_" + uuid4().hex
    params = dict(
        host="127.0.0.1",
        port=55432,
        dbname="postgres",
        user="desk",
        password=(ROOT.parent / "supplydesk-data/password").read_text(),
    )
    base = "http://127.0.0.1:8080"

    import auth

    clients = {}

    def post(rev, role, kind, **fields):
        client = app.test_client()
        client.set_cookie(
            "desk_session",
            clients[role].get_cookie("desk_session", domain="127.0.0.1").value,
            domain="127.0.0.1",
        )
        return client.post(
            "/api/state",
            base_url=base,
            headers={"Origin": base},
            json=dict(
                revision=rev,
                username=role.lower().replace(" ", "-"),
                role="Supervisor",
                kind=kind,
                **fields
            ),
        )

    with psycopg.connect(**params, autocommit=True) as admin:
        admin.execute("CREATE SCHEMA " + schema)
        try:
            app.config["DB"] = dict(**params, options="-csearch_path=" + schema)
            initialize()
            assert app.test_client().get("/api/state", base_url=base).status_code == 401
            for role in auth.permissions:
                name = role.lower().replace(" ", "-")
                password = uuid4().hex
                with psycopg.connect(**app.config["DB"]) as conn:
                    auth.provision(
                        conn,
                        name,
                        password,
                        role,
                        "Finance Office" if role == "Requester" else None,
                    )
                client = clients[role] = app.test_client()
                assert (
                    client.post(
                        "/login",
                        base_url=base,
                        headers={"Origin": base},
                        data=dict(username=name, password=password),
                    ).status_code
                    == 303
                )
            assert post(0, "Management", "Receipt").status_code == 403
            assert post(0, "Requester", "Approved").status_code == 403
            staff = "Supply staff"
            ref = post(
                0, "Requester", "Submitted", lines=[[0, 1], [3, 1]], reason="Demo"
            ).json["data"]["req"][0]["id"]
            assert post(1, staff, "Approved", id=ref, reason="OK").status_code == 403
            approved = post(1, "Supervisor", "Approved", id=ref, reason="OK").json
            assert approved["data"]["items"][0]["q"] == 62

            def release(rev):
                return post(
                    rev,
                    staff,
                    "Released",
                    id=ref,
                    codes=["SUP-001", "SUP-004"],
                    confirmed=True,
                ).status_code

            assert release(2) == 400
            assert (
                clients["Supervisor"].get("/api/state", base_url=base).json == approved
            )
            assert post(2, staff, "Receipt", i=3, q=1, reason="Demo").status_code == 200
            with ThreadPoolExecutor(2) as pool:
                assert sorted(pool.map(release, [3, 3])) == [200, 409]
            assert release(4) == 400
            initialize()
            saved = clients["Supervisor"].get("/api/state", base_url=base).json
            assert saved["revision"] == 4 and saved["data"]["items"][0]["q"] == 61
            requester = clients["Requester"]
            scoped = requester.get("/api/state", base_url=base).json["data"]
            assert all(r["d"] == "Finance Office" for r in scoped["req"])
            assert scoped["req"][0]["id"] == ref
            assert all(
                l["ref"] in {r["id"] for r in scoped["req"]} for l in scoped["log"]
            )
            assert saved["data"]["log"][0]["actor"] == "supply-staff"
            requester.post("/logout", base_url=base, headers={"Origin": base})
            assert requester.get("/api/state", base_url=base).status_code == 401
            print("PostgreSQL transaction checks passed")
        finally:
            admin.execute("DROP SCHEMA " + schema + " CASCADE")


if __name__ == "__main__":
    test_transactions()
