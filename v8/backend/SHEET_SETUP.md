# Connect the Google Sheet (5 minutes, free)

The Sheet stores every customer form, the Wi-Fi password, and the cafe's network. Customers only get the password after the form.

## 1. Make the Sheet
1. Open sheets.new and name it **Third Place Brew Wi-Fi**.
2. Open **Extensions > Apps Script**.
3. Delete what is there, paste all of `wifi_sheet.gs`, and press **Save**.
4. Pick **setup** in the function menu at the top, then press **Run**. Allow access when Google asks (it is your own script).
5. Go back to the Sheet. There is a new tab called **Settings**. Fill in:
   - `wifi_name`: the guest Wi-Fi name, exactly as the phone shows it
   - `wifi_password`: the guest Wi-Fi password
   - `owner_key`: a secret word only the owner knows (not `change-me`)

## 2. Put it online
1. In Apps Script, press **Deploy > New deployment**.
2. Type: **Web app**. Execute as: **Me**. Who has access: **Anyone**.
3. Press **Deploy** and copy the **Web app URL** (it ends in `/exec`).
4. Send the URL to Claude. It goes into `const API=''` in `index.html`, then the app is pushed.

## 3. At the cafe, once
1. Join the **guest** Wi-Fi on the owner's phone.
2. Open the app with `?owner`, then **Settings**, type the owner key, and tap **This phone is on the cafe Wi-Fi now**.

## Changing the password
1. Change it in the router (JioHome app, or tplinkwifi.net for the TP-Link).
2. In the app, open **Owner > Settings**, type the new password, and tap **Save new password**.

Customers who already signed up see **New Wi-Fi password** on their Home screen and get it with no form.

Use a Wi-Fi network that the cameras do **not** use as the guest Wi-Fi, so changing its password never knocks the cameras off.
