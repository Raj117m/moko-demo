"""Third Place Brew nearby-hello engine (server side, no UI).

The customer app (or the cafe's mobile app) reports the phone's location to
POST /ping. This module decides whether to send ONE push notification.
Rules, all owner-adjustable below:
  - only customers who switched the optional "quiet hello" consent ON
  - inside RADIUS_M of the cafe
  - max one hello per customer per COOLDOWN_H hours (default 24)
  - never during quiet hours (10 PM to 8 AM), the hello waits for the morning
  - message picked by time of day, premium tone, no discounts shouted
Location is used for this check only and is not stored.
"""
import json, math, random, pathlib
from datetime import datetime, timedelta

CAFE = (19.2551, 72.9769)      # Block 2, Hiranandani Meadows (approx, owner to confirm)
RADIUS_M = 300
COOLDOWN_H = 24
QUIET = (22, 8)                # no pushes from 22:00 to 08:00
MSGS = json.loads((pathlib.Path(__file__).parent / "messages.json").read_text(encoding="utf-8"))

def metres(a, b):
    r = 6371000
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp, dl = p2 - p1, math.radians(b[1] - a[1])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))

def slot(now):
    h = now.hour
    return "morning" if 5 <= h < 11 else "afternoon" if 11 <= h < 17 else "evening"

def decide(user, lat, lng, now=None):
    """user = {name, coins, consent, last_ping(datetime|None)}. Returns (send, title, body, reason)."""
    now = now or datetime.now()
    if not user.get("consent"):
        return (False, None, None, "no consent")
    d = metres(CAFE, (lat, lng))
    if d > RADIUS_M:
        return (False, None, None, f"outside radius ({d:.0f} m)")
    h = now.hour
    if h >= QUIET[0] or h < QUIET[1]:
        return (False, None, None, "quiet hours")
    lp = user.get("last_ping")
    if lp and now - lp < timedelta(hours=COOLDOWN_H):
        return (False, None, None, "already greeted today")
    m = random.choice(MSGS[slot(now)] + MSGS["any"])
    f = dict(name=user["name"].split()[0], coins=user.get("coins", 0))
    return (True, m["title"].format(**f), m["body"].format(**f), f"inside radius ({d:.0f} m)")
