/**
 * TBR Live Workbook — Google Apps Script backend
 * ------------------------------------------------
 * Serves the live workbook (participants) and the facilitator dashboard,
 * and keeps every answer in this Google Sheet.
 *
 * SET UP (about 10 minutes, once):
 *  1. Create a new Google Sheet named "TBR Live Workbook — 12 Nov 2026".
 *  2. In the Sheet: Extensions → Apps Script.
 *  3. Replace the contents of Code.gs with this file.
 *  4. File → New → HTML file, name it exactly  index  (Apps Script adds .html).
 *     Paste the whole of public/tbr-form.html (from the Cerebre Plus repo) into it.
 *     The same file works on cerebreplus.com and here, so this link stays a fallback.
 *  5. Change FACILITATOR_PIN below to a 4–6 digit number only Dr Wale and Kalu know. Save.
 *  6. Run the function  setup  once (Run button, choose "setup"), and allow the permissions.
 *  7. Deploy → New deployment → Select type: Web app.
 *       Description: TBR Live Workbook
 *       Execute as: Me
 *       Who has access: Anyone
 *     Deploy, then copy the Web app URL (it ends in /exec).
 *
 * CONNECT CEREBREPLUS.COM:
 *   Set TBR_WORKBOOK_SCRIPT_URL to the Web app URL in Vercel (or .env.local), then redeploy
 *   the site. The page at /tbr-form talks to doPost below via /api/tbr-form.
 *
 * LINKS TO SHARE (on the site; the Web app URL works the same way as a fallback):
 *   Each participant (their own link, so their answers stay theirs):
 *     https://www.cerebreplus.com/tbr-form?p=benedict
 *     https://www.cerebreplus.com/tbr-form?p=oluwatosin
 *     https://www.cerebreplus.com/tbr-form?p=shedrack
 *   Facilitator dashboard (enter the PIN once on that device):
 *     https://www.cerebreplus.com/tbr-form?view=board
 *
 *   Fallback, straight from Apps Script:
 *     <Web app URL>?p=benedict
 *     <Web app URL>?p=oluwatosin
 *     <Web app URL>?p=shedrack
 *   Facilitator dashboard (enter the PIN once on that device):
 *     <Web app URL>?view=board
 *
 * During or after the session: dashboard → "Outcome pack" → "Save to the Google Sheet"
 * writes the agreed outcomes, by TBR's three needs, into an "Outcome pack" tab.
 * After a rehearsal, open the dashboard → Settings → "Clear all answers".
 * If you edit this code later: Deploy → Manage deployments → Edit → Version: New version,
 * so the same URL keeps working.
 */

const FACILITATOR_PIN = '2611'; // CHANGE THIS before sharing any links.
const ANSWERS_SHEET = 'Answers';
const BOARD_SHEET = 'Board';
const HEADER = ['Key', 'Person', 'Name', 'Role', 'Page', 'Submitted', 'Updated', 'Readable', 'Data'];
const ID_RE = /^[a-z0-9_-]{1,40}$/;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('TBR Live Workbook')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/**
 * JSON entry point for the workbook when it is hosted outside Apps Script
 * (cerebreplus.com/tbr-form, via /api/tbr-form). Same ops as api().
 * POST {op: ...}  →  {ok: true, result} or {ok: false, error}
 */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_({ ok: true, result: api(req) });
  } catch (err) {
    return json_({ ok: false, error: (err && err.message) ? err.message : String(err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to create the sheets and grant permissions. */
function setup() {
  answersSheet_();
  boardSheet_();
  const url = spreadsheet_().getUrl();
  console.log('Ready. Answers are kept in: ' + url);
  return 'Ready: ' + url;
}

/**
 * The Sheet that holds the answers. Uses the Sheet this script is attached to
 * (Extensions → Apps Script). If the script was created on its own at
 * script.google.com, setup() creates a Sheet once and remembers it.
 */
function spreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const created = SpreadsheetApp.create('TBR Live Workbook — 12 Nov 2026');
  props.setProperty('SHEET_ID', created.getId());
  return created;
}

/** Single entry point for the page: google.script.run.api({op: ...}) */
function api(req) {
  req = req || {};
  switch (req.op) {
    case 'state': return state_(req);
    case 'save': return save_(req);
    case 'board': return board_(req);
    case 'pin': return { ok: isFacilitator_(req.pin) };
    case 'reset': return reset_(req);
    case 'summary': return summary_(req);
    default: throw new Error('Unknown request.');
  }
}

function isFacilitator_(pin) {
  return String(pin || '') === String(FACILITATOR_PIN);
}

function state_(req) {
  const now = Date.now();
  const presence = touchPresence_(req, now);
  const board = readBoard_();
  const revealed = board.revealed || {};
  const fac = isFacilitator_(req.pin);
  const all = readAnswers_();
  const status = all.map(function (a) {
    return { person: a.person, name: a.name, role: a.role, page: a.page, submitted: a.submitted, updated: a.updated, filled: a.filled };
  });
  const answers = all.filter(function (a) {
    return fac || a.person === req.person || revealed[a.page] === true;
  });
  return { now: now, facilitator: fac, board: board, presence: presence, status: status, answers: answers };
}

function save_(req) {
  const person = String(req.person || '');
  const page = String(req.page || '');
  if (!ID_RE.test(person) || !ID_RE.test(page)) throw new Error('Choose your name first.');
  const data = (req.data && typeof req.data === 'object') ? req.data : {};
  const json = JSON.stringify(data);
  if (json.length > 45000) throw new Error('That answer is too long to save. Please shorten it.');
  const now = Date.now();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = answersSheet_();
    const key = person + '|' + page;
    const last = sheet.getLastRow();
    let rowIndex = -1;
    if (last > 1) {
      const keys = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < keys.length; i++) {
        if (keys[i][0] === key) { rowIndex = i + 2; break; }
      }
    }
    const row = [
      key, person, String(req.name || '').slice(0, 80), String(req.role || '').slice(0, 80), page,
      req.submitted ? 'yes' : '', new Date(now), String(req.readable || '').slice(0, 45000), json
    ];
    if (rowIndex === -1) sheet.appendRow(row);
    else sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, updated: now };
}

function board_(req) {
  if (!isFacilitator_(req.pin)) throw new Error('Wrong facilitator PIN.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const board = readBoard_();
    merge_(board, (req.patch && typeof req.patch === 'object') ? req.patch : {});
    board.updatedAt = Date.now();
    writeBoard_(board);
    return { ok: true, board: board };
  } finally {
    lock.releaseLock();
  }
}

function reset_(req) {
  if (!isFacilitator_(req.pin)) throw new Error('Wrong facilitator PIN.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = answersSheet_();
    const last = sheet.getLastRow();
    if (last > 1) sheet.deleteRows(2, last - 1);
    writeBoard_({ resetAt: Date.now() });
    CacheService.getScriptCache().remove('presence');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** Writes the dashboard's Outcome pack into its own tab, one line per row. */
function summary_(req) {
  if (!isFacilitator_(req.pin)) throw new Error('Wrong facilitator PIN.');
  const ss = spreadsheet_();
  let sh = ss.getSheetByName('Outcome pack');
  if (!sh) sh = ss.insertSheet('Outcome pack');
  sh.clear();
  const rows = String(req.text || '').slice(0, 45000).split('\n').map(function (t) { return [t]; });
  if (rows.length) sh.getRange(1, 1, rows.length, 1).setValues(rows);
  sh.setColumnWidth(1, 900);
  return { ok: true, rows: rows.length };
}

// ---------- storage helpers ----------

function answersSheet_() {
  const ss = spreadsheet_();
  let sh = ss.getSheetByName(ANSWERS_SHEET);
  if (!sh) sh = ss.insertSheet(ANSWERS_SHEET);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADER.length).setValues([HEADER]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(8, 420);
  }
  return sh;
}

function boardSheet_() {
  const ss = spreadsheet_();
  let sh = ss.getSheetByName(BOARD_SHEET);
  if (!sh) {
    sh = ss.insertSheet(BOARD_SHEET);
    sh.getRange(1, 1).setValue('{}');
    sh.getRange(2, 1).setValue('The facilitator dashboard keeps its state (reveals, agreed answers, decisions) in cell A1.');
  }
  return sh;
}

function readAnswers_() {
  const sh = answersSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, HEADER.length).getValues();
  const out = [];
  rows.forEach(function (r) {
    if (!r[0]) return;
    let data = {};
    try { data = JSON.parse(r[8] || '{}'); } catch (e) { data = {}; }
    const updated = (r[6] instanceof Date) ? r[6].getTime() : (Number(r[6]) || 0);
    out.push({
      person: String(r[1]), name: String(r[2]), role: String(r[3]), page: String(r[4]),
      submitted: r[5] === 'yes', updated: updated, filled: countFilled_(data), data: data
    });
  });
  return out;
}

function countFilled_(o) {
  let n = 0;
  (function walk(v, k) {
    if (k && String(k).charAt(0) === '_') return;
    if (v === null || v === undefined || v === '') return;
    if (Array.isArray(v)) { if (v.length) n++; return; }
    if (typeof v === 'object') { Object.keys(v).forEach(function (kk) { walk(v[kk], kk); }); return; }
    n++;
  })(o, '');
  return n;
}

function readBoard_() {
  const v = boardSheet_().getRange(1, 1).getValue();
  try { const b = JSON.parse(v || '{}'); return (b && typeof b === 'object') ? b : {}; } catch (e) { return {}; }
}

function writeBoard_(b) {
  const sh = boardSheet_();
  sh.getRange(1, 1).setValue(JSON.stringify(b));
  sh.getRange(3, 1).setValue('Last change: ' + new Date());
}

function merge_(target, patch) {
  Object.keys(patch).forEach(function (k) {
    const p = patch[k];
    if (p === null) { delete target[k]; return; }
    if (typeof p === 'object' && !Array.isArray(p) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
      merge_(target[k], p);
    } else {
      target[k] = p;
    }
  });
  return target;
}

function touchPresence_(req, now) {
  const cache = CacheService.getScriptCache();
  let map = {};
  try { map = JSON.parse(cache.get('presence') || '{}') || {}; } catch (e) { map = {}; }
  const person = String(req.person || '');
  if (ID_RE.test(person)) {
    const lock = LockService.getScriptLock();
    if (lock.tryLock(2000)) {
      try {
        try { map = JSON.parse(cache.get('presence') || '{}') || {}; } catch (e) { map = {}; }
        map[person] = {
          name: String(req.name || '').slice(0, 80), role: String(req.role || '').slice(0, 80),
          page: String(req.page || '').slice(0, 20), view: String(req.view || ''), at: now
        };
        cache.put('presence', JSON.stringify(map), 21600);
      } finally {
        lock.releaseLock();
      }
    }
  }
  return map;
}
