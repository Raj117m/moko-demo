/* Third Place Brew: Google Sheet backend for the Wi-Fi coins app.
   Paste this into Extensions > Apps Script of a new Google Sheet, run setup() once,
   then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
   Steps in SHEET_SETUP.md.

   Tabs it makes:
     Signups  : every customer form (time, name, phone, email, birthday, network)
     Settings : wifi_name, wifi_password, owner_key, password_changed, cafe_ips
*/
const SHEET_ID = '1jsHP4ANer-Hyr6EGvB85RMyrV1AxF6zVw6YMC7DqkGg';   // the Sheet's id from its link; empty = the Sheet this script is inside
const SS = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
const HEAD = { Signups: ['Time', 'Name', 'Phone', 'Email', 'Birthday', 'Network', 'Coins', 'Visits', 'Last visit', 'Rounds', 'Coins used'],
  Bills: ['Time', 'Name', 'Phone', 'Bill no.', 'Bill Rs', 'Coins used', 'Discount Rs', 'Paid Rs'], Settings: ['Key', 'Value'] };
const IP_DAYS = 7;      // a cafe network address is forgotten after 7 days without use
const IP_MAX = 12;      // keep at most 12 cafe network addresses

function tab(name) {
  let s = SS.getSheetByName(name);
  if (!s) { s = SS.insertSheet(name); s.appendRow(HEAD[name]); s.setFrozenRows(1); return s; }
  const h = HEAD[name], have = s.getRange(1, 1, 1, h.length).getValues()[0];
  if (have.join('|') !== h.join('|')) s.getRange(1, 1, 1, h.length).setValues([h]);   // add new columns to an old sheet
  return s;
}

// one row per customer, found by mobile number (column C)
function findRow(phone) {
  const s = tab('Signups'), n = s.getLastRow() - 1;
  if (n < 1) return 0;
  const v = s.getRange(2, 3, n, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]).replace(/\D/g, '') === phone) return i + 2;
  return 0;
}

function setup() {            // run once from the editor
  tab('Signups');
  const want = { wifi_name: '', wifi_password: '', owner_key: 'tpb-' + Utilities.getUuid().slice(0, 8), password_changed: '', cafe_ips: '', staff_pin: '1234', coin_value: '0.5' };
  const have = settings();
  Object.keys(want).forEach(k => { if (!(k in have)) tab('Settings').appendRow([k, want[k]]); });
}

function settings() {
  const o = {};
  tab('Settings').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) o[String(r[0])] = String(r[1]).trim(); });
  return o;
}

function put(k, v) {
  const s = tab('Settings'), rows = s.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (rows[i][0] === k) { s.getRange(i + 1, 2).setValue(v); return; }
  s.appendRow([k, v]);
}

// cafe_ips is stored as "address|lastSeenMs,address|lastSeenMs"
function ipList(C) {
  const now = Date.now();
  return (C.cafe_ips || '').split(',').filter(Boolean).map(x => { const p = x.split('|'); return { ip: p[0], t: +p[1] || 0 }; })
    .filter(x => now - x.t < IP_DAYS * 864e5);
}
function addIps(C, ips) {
  const now = Date.now(), list = ipList(C).filter(x => ips.indexOf(x.ip) < 0);
  ips.forEach(ip => { if (/^[0-9a-fA-F:.\/]{3,50}$/.test(ip)) list.unshift({ ip: ip, t: now }); });
  put('cafe_ips', list.slice(0, IP_MAX).map(x => x.ip + '|' + x.t).join(','));
}

const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const clean = v => String(v == null ? '' : v).slice(0, 80).replace(/^[=+\-@]/, "'$&");   // no spreadsheet formulas from the form

function doGet() { return out({ ok: true, app: 'tpb' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    const C = settings();
    const wifi = { ssid: C.wifi_name, pass: C.wifi_password, changed: C.password_changed };
    const ips = ipList(C).map(x => x.ip);
    const phones = () => tab('Signups').getRange('C2:C').getValues().map(r => String(r[0]).replace(/\D/g, ''));

    if (b.a === 'cfg') return out({ ok: true, ssid: C.wifi_name, changed: C.password_changed, ips: ips, rs: +C.coin_value || 0.5 });

    if (b.a === 'join') {        // form: new customer gets a row; a returning number gets its coins back, no second row
      if (!/^[6-9]\d{9}$/.test(b.phone || '')) return out({ ok: false, e: 'phone' });
      const row = b.demo ? 0 : findRow(b.phone);
      if (row) {
        const s = tab('Signups'), r = s.getRange(row, 1, 1, 11).getValues()[0];
        s.getRange(row, 8, 1, 2).setValues([[(+r[7] || 1) + 1, new Date()]]);
        return out({ ok: true, wifi: wifi, ips: ips, returning: true, coins: +r[6] || 0, name: String(r[1] || ''), rounds: +r[9] || 0, used: +r[10] || 0 });
      }
      if (!b.demo) tab('Signups').appendRow([new Date(), clean(b.name), "'" + b.phone, clean(b.email), clean(b.dob), clean(b.ip), 0, 1, new Date(), 0, 0]);
      return out({ ok: true, wifi: wifi, ips: ips, returning: false });
    }

    if (b.a === 'sync') {        // the phone reports its coins; first open of a new day counts as a visit
      if (!/^\d{10}$/.test(b.phone || '')) return out({ ok: false, e: 'phone' });
      const row = findRow(b.phone);
      if (!row) return out({ ok: false, e: 'unknown' });
      const s = tab('Signups'), r = s.getRange(row, 7, 1, 5).getValues()[0];
      const coins = Math.max(0, Math.min(100000, Math.round(+b.coins || 0)));
      const last = r[2] instanceof Date ? r[2] : null;
      const newDay = !last || Utilities.formatDate(last, 'Asia/Kolkata', 'yyyyMMdd') !== Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd');
      const rounds = Math.max(+r[3] || 0, Math.round(+b.rounds || 0)), used = Math.max(+r[4] || 0, Math.round(+b.used || 0));
      s.getRange(row, 7, 1, 5).setValues([[coins, (+r[1] || 1) + (b.visit && newDay ? 1 : 0), new Date(), rounds, used]]);
      return out({ ok: true });
    }

    if (b.a === 'redeem') {      // counter staff confirm a bill with the staff PIN; one use per bill number
      if (!C.staff_pin || String(b.pin || '').trim() !== C.staff_pin) return out({ ok: false, e: 'pin' });
      if (!/^\d{10}$/.test(b.phone || '')) return out({ ok: false, e: 'phone' });
      const bill = String(b.bill || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
      if (!bill) return out({ ok: false, e: 'bill' });
      const bs = tab('Bills'), n = bs.getLastRow() - 1;
      const used = n > 0 ? bs.getRange(2, 4, n, 1).getValues().map(r => String(r[0]).toUpperCase()) : [];
      if (used.indexOf(bill) >= 0) return out({ ok: false, e: 'billused' });
      const coins = Math.max(1, Math.round(+b.coins || 0));
      bs.appendRow([new Date(), clean(b.name), "'" + b.phone, "'" + bill, +b.amount || 0, coins, +b.rs || 0, +b.pay || 0]);
      const row = findRow(b.phone);
      if (row) {
        const s = tab('Signups'), r = s.getRange(row, 7, 1, 5).getValues()[0];
        s.getRange(row, 7, 1, 5).setValues([[Math.max(0, Math.round(+b.left || 0)), r[1] || 1, new Date(), +r[3] || 0, (+r[4] || 0) + coins]]);
      }
      return out({ ok: true });
    }

    if (b.a === 'wifi') {        // returning customer after a password change: no form again
      const ok = /^\d{10}$/.test(b.phone || '') && (b.demo || phones().indexOf(b.phone) >= 0);
      return out(ok ? { ok: true, wifi: wifi, ips: ips } : { ok: false, e: 'unknown' });
    }

    if (b.a === 'learn') {       // a phone on Wi-Fi inside the cafe's GPS circle reports the cafe's network
      if (Array.isArray(b.ips)) addIps(C, b.ips.slice(0, 2).map(String));
      return out({ ok: true });
    }

    // owner only below
    if (!C.owner_key || C.owner_key === 'change-me' || String(b.key || '').trim() !== C.owner_key) return out({ ok: false, e: 'key' });

    if (b.a === 'setpass') {
      const ssid = String(b.ssid || '').trim(), pass = String(b.pass || '');
      if (!ssid || pass.length < 8) return out({ ok: false, e: 'bad' });
      put('wifi_name', ssid); put('wifi_password', pass); put('password_changed', new Date().toISOString());
      return out({ ok: true });
    }
    if (b.a === 'addip') { if (Array.isArray(b.ips)) addIps(C, b.ips.slice(0, 2).map(String)); return out({ ok: true }); }
    if (b.a === 'stats') {
      const rows = tab('Signups').getDataRange().getValues().slice(1).filter(r => String(r[2]).replace(/\D/g, ''));
      return out({ ok: true, total: rows.length, ssid: C.wifi_name, changed: C.password_changed, ips: ips.length,
        last: rows.slice(-10).reverse().map(r => ({ t: r[0], name: r[1], phone: String(r[2]).slice(-4) })) });
    }
    return out({ ok: false, e: 'action' });
  } catch (err) {
    return out({ ok: false, e: 'server' });
  } finally {
    lock.releaseLock();
  }
}
