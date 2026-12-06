from getpass import getpass
import psycopg
from auth import departments, permissions, provision


def choose(options):
    for i, value in enumerate(options, 1):
        print(i, value)
    n = int(input("Enter number: "))
    if not 1 <= n <= len(options):
        raise ValueError("Invalid selection")
    return options[n - 1]


def manage(params):
    with psycopg.connect(**params, autocommit=True) as conn:
        while True:
            users = dict(
                conn.execute("SELECT username,role FROM desk_users ORDER BY username")
            )
            for name, role in users.items():
                print(name, role)
            name = (
                input("Username to create or manage (Enter to exit): ").strip().lower()
            )
            if not name:
                return
            try:
                if name in users:
                    action = choose(
                        ["Reset password and assign role", "Revoke access", "Cancel"]
                    )
                    if action == "Cancel":
                        continue
                    if action == "Revoke access":
                        if input("Retype username to revoke: ") == name:
                            conn.execute(
                                "DELETE FROM desk_users WHERE username=%s", (name,)
                            )
                        continue
                role = choose(list(permissions))
                department = choose(departments) if role == "Requester" else None
                password = getpass("New password (12–128 characters): ")
                if password != getpass("Repeat password: "):
                    raise ValueError("Passwords differ")
                with conn.transaction():
                    provision(conn, name, password, role, department)
                print("Account saved. Previous sessions revoked.")
            except ValueError as error:
                print(error)
