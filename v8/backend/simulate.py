"""Run: python simulate.py   (no server needed). Shows what the backend would do."""
from datetime import datetime
from geofence import decide

u = {"name": "Aarav Shah", "coins": 35, "consent": True, "last_ping": None}
noon = datetime(2026, 11, 30, 13, 10)
cases = [
    ("Walking, 900 m away", 19.2631, 72.9769, noon, u),
    ("Walking, 240 m away (afternoon)", 19.2573, 72.9769, noon, u),
    ("Same person 30 min later", 19.2570, 72.9769, datetime(2026, 11, 30, 13, 40), {**u, "last_ping": noon}),
    ("240 m away at 11:15 PM", 19.2573, 72.9769, datetime(2026, 11, 30, 23, 15), u),
    ("240 m away, no consent", 19.2573, 72.9769, noon, {**u, "consent": False}),
]
for label, lat, lng, t, user in cases:
    send, title, body, why = decide(user, lat, lng, t)
    print(f"{label:38s} -> {'PUSH' if send else 'no push'} ({why})")
    if send:
        print(f"    {title}\n    {body}")
