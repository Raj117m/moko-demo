# Nearby hello (backend)

No part of this is shown in the customer screens. The customer only sees one optional switch when joining the Wi-Fi.

How it works in production
1. The customer ticks the optional "quiet hello" switch at Wi-Fi join (explicit consent, can be switched off any time).
2. Their phone reports location in the background. A website cannot do this when closed, so ship it in the cafe's small Android/iOS app (OS geofencing around the cafe) or an installed PWA with push; the app calls `POST /ping {user, lat, lng}`.
3. `geofence.py` decides: consent, inside 300 m, once a day, never 10 PM to 8 AM. If yes, send one push (Firebase Cloud Messaging) with a premium line from `messages.json`.
4. Location is used for the check only and not stored.

Try it: `python simulate.py`
