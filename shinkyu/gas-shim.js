/*
 * 鍼灸・整体院予約システム ブラウザ版デモ用の Apps Script 互換レイヤー。
 * 本番は Google スプレッドシート・Googleカレンダー・メールを使うが、
 * デモではこのブラウザの localStorage にだけ保存し、外部への通信やメール送信は一切しない。
 * サーバー側のコード（*.js）は書き換えずにそのまま動かす。
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'shinkyu-demo.v1';

  // ---------- SHA-256（Utilities.computeDigest 用。同期処理が必要なため自前実装） ----------
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var len = bytes.length;
    var total = ((len + 9 + 63) >> 6) << 6;
    var msg = new Uint8Array(total);
    msg.set(bytes);
    msg[len] = 0x80;
    var bitLen = len * 8;
    msg[total - 4] = (bitLen >>> 24) & 0xff;
    msg[total - 3] = (bitLen >>> 16) & 0xff;
    msg[total - 2] = (bitLen >>> 8) & 0xff;
    msg[total - 1] = bitLen & 0xff;
    var w = new Array(64);
    for (var off = 0; off < total; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) | (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3];
      }
      for (i = 16; i < 64; i++) {
        var a0 = w[i - 15], a1 = w[i - 2];
        var s0 = ((a0 >>> 7) | (a0 << 25)) ^ ((a0 >>> 18) | (a0 << 14)) ^ (a0 >>> 3);
        var s1 = ((a1 >>> 17) | (a1 << 15)) ^ ((a1 >>> 19) | (a1 << 13)) ^ (a1 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) {
      out[i * 4] = (h[i] >>> 24) & 0xff; out[i * 4 + 1] = (h[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (h[i] >>> 8) & 0xff; out[i * 4 + 3] = h[i] & 0xff;
    }
    return out;
  }

  function toBytes(value) {
    if (typeof value === 'string') return new TextEncoder().encode(value);
    var out = new Uint8Array(value.length);
    for (var i = 0; i < value.length; i++) out[i] = (value[i] + 256) % 256;
    return out;
  }

  function toSigned(bytes) {
    var out = [];
    for (var i = 0; i < bytes.length; i++) out.push(bytes[i] > 127 ? bytes[i] - 256 : bytes[i]);
    return out;
  }

  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    var b = new Uint8Array(16);
    global.crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var hex = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }

  // ---------- 保存（セルの日時は Date のまま扱い、保存時だけ文字列にする） ----------
  var state = null;

  function encode(key, value) {
    var raw = this[key];
    if (raw instanceof Date) return { $date: raw.getTime() };
    return value;
  }

  function decode(key, value) {
    if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, '$date')) return new Date(value.$date);
    return value;
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      state = raw ? JSON.parse(raw, decode) : null;
    } catch (e) {
      state = null;
    }
    if (!state || !state.sheets) state = null;
    return state;
  }

  function save() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state, encode));
    } catch (e) {
      if (typeof document !== 'undefined') {
        function warn() {
          if (document.getElementById('demo-storage-warning')) return;
          var msg = document.createElement('div');
          msg.id = 'demo-storage-warning';
          msg.setAttribute('role','alert');
          msg.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#fff1ce;color:#452800;padding:12px;text-align:center;font-size:14px';
          msg.textContent='保存できませんでした。ブラウザのサイトデータ保存を許可し、空き容量を確認してから再読み込みしてください。';
          document.body.appendChild(msg);
        }
        if (document.body) warn(); else document.addEventListener('DOMContentLoaded',warn,{once:true});
      }
      return false;
    }
  }

  function freshState() {
    state = {
      sheets: {}, order: [], nextSheetId: 1, cache: {}, properties: {},
      calendar: { events: [], nextId: 1 },
      outbox: []
    };
    return state;
  }

  function copyValue(v) {
    if (v === undefined || v === null) return '';
    return v instanceof Date ? new Date(v.getTime()) : v;
  }

  // ---------- SpreadsheetApp ----------
  function FakeRange(sheet, row, col, numRows, numCols) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.numRows = numRows === undefined ? 1 : numRows;
    this.numCols = numCols === undefined ? 1 : numCols;
  }
  FakeRange.prototype.getValues = function () {
    var data = this.sheet._data();
    var out = [];
    for (var r = 0; r < this.numRows; r++) {
      var src = data[this.row - 1 + r] || [];
      var line = [];
      for (var c = 0; c < this.numCols; c++) line.push(copyValue(src[this.col - 1 + c]));
      out.push(line);
    }
    return out;
  };
  FakeRange.prototype.getValue = function () {
    return this.getValues()[0][0];
  };
  FakeRange.prototype.setValues = function (values) {
    var data = this.sheet._data();
    for (var r = 0; r < values.length; r++) {
      var index = this.row - 1 + r;
      while (data.length <= index) data.push([]);
      for (var c = 0; c < values[r].length; c++) {
        var ci = this.col - 1 + c;
        while (data[index].length < ci) data[index].push('');
        data[index][ci] = copyValue(values[r][c]);
      }
    }
    return this;
  };
  FakeRange.prototype.setValue = function (value) {
    return this.setValues([[value]]);
  };
  // 書式設定は見た目だけなのでデモでは何もしない
  ['setNumberFormat', 'setFontWeight', 'setBackground', 'setHorizontalAlignment'].forEach(function (name) {
    FakeRange.prototype[name] = function () { return this; };
  });

  function FakeSheet(name) {
    this.name = name;
  }
  FakeSheet.prototype._data = function () {
    return state.sheets[this.name].data;
  };
  FakeSheet.prototype._width = function () {
    return this._data().reduce(function (max, row) { return Math.max(max, row.length); }, 0);
  };
  FakeSheet.prototype.getDataRange = function () {
    var data = this._data();
    return new FakeRange(this, 1, 1, Math.max(1, data.length), Math.max(1, this._width()));
  };
  FakeSheet.prototype.getRange = function (row, col, numRows, numCols) {
    return new FakeRange(this, row, col, numRows, numCols);
  };
  FakeSheet.prototype.appendRow = function (row) {
    this._data().push(row.map(copyValue));
    return this;
  };
  FakeSheet.prototype.deleteRow = function (rowNumber) {
    this._data().splice(rowNumber - 1, 1);
  };
  FakeSheet.prototype.clear = function () {
    state.sheets[this.name].data = [];
    return this;
  };
  FakeSheet.prototype.getLastRow = function () { return this._data().length; };
  FakeSheet.prototype.getLastColumn = function () { return this._width(); };
  // 新しいシートは本物と同じく 26 列・1000 行あるものとして扱う
  FakeSheet.prototype.getMaxColumns = function () { return Math.max(26, this._width()); };
  FakeSheet.prototype.getMaxRows = function () { return Math.max(1000, this._data().length); };
  FakeSheet.prototype.getName = function () { return this.name; };
  FakeSheet.prototype.getSheetId = function () { return state.sheets[this.name].id; };
  ['setFrozenRows', 'setColumnWidth', 'autoResizeColumns', 'hideSheet', 'insertColumnsAfter'].forEach(function (name) {
    FakeSheet.prototype[name] = function () { return this; };
  });

  var spreadsheet = {
    getSheetByName: function (name) {
      return state.sheets[name] ? new FakeSheet(name) : null;
    },
    insertSheet: function (name) {
      if (!state.sheets[name]) {
        state.sheets[name] = { id: state.nextSheetId++, data: [] };
        state.order.push(name);
      }
      return new FakeSheet(name);
    },
    getSheets: function () {
      return state.order.map(function (name) { return new FakeSheet(name); });
    },
    getId: function () { return 'demo-ledger'; },
    getName: function () { return 'デモ用の予約台帳'; },
    getSpreadsheetTimeZone: function () { return 'Asia/Tokyo'; }
  };

  // ---------- CalendarApp（このブラウザの中だけのカレンダー） ----------
  function FakeEvent(record) {
    this.record = record;
  }
  FakeEvent.prototype.getId = function () { return this.record.id; };
  FakeEvent.prototype.getTitle = function () { return this.record.title; };
  FakeEvent.prototype.getDescription = function () { return this.record.description || ''; };
  FakeEvent.prototype.getStartTime = function () { return new Date(this.record.start); };
  FakeEvent.prototype.getEndTime = function () { return new Date(this.record.end); };
  FakeEvent.prototype.isAllDayEvent = function () { return Boolean(this.record.allDay); };
  FakeEvent.prototype.setTime = function (start, end) {
    this.record.start = new Date(start).getTime();
    this.record.end = new Date(end).getTime();
    return this;
  };
  FakeEvent.prototype.setTitle = function (title) { this.record.title = String(title); return this; };
  FakeEvent.prototype.deleteEvent = function () {
    var id = this.record.id;
    state.calendar.events = state.calendar.events.filter(function (e) { return e.id !== id; });
  };

  function addEvent(title, start, end, options, allDay) {
    var record = {
      id: 'demo-event-' + (state.calendar.nextId++) + '@calendar.example.com',
      title: String(title),
      start: new Date(start).getTime(),
      end: new Date(end).getTime(),
      description: options && options.description ? String(options.description) : '',
      allDay: Boolean(allDay)
    };
    state.calendar.events.push(record);
    return new FakeEvent(record);
  }

  var calendar = {
    getId: function () { return 'demo-calendar'; },
    getName: function () { return 'デモ用カレンダー'; },
    createEvent: function (title, start, end, options) { return addEvent(title, start, end, options, false); },
    createAllDayEvent: function (title, date, options) {
      var start = new Date(date);
      start.setHours(0, 0, 0, 0);
      return addEvent(title, start, start.getTime() + 86400000, options, true);
    },
    getEvents: function (start, end) {
      var s = new Date(start).getTime();
      var e = new Date(end).getTime();
      return state.calendar.events
        .filter(function (ev) { return ev.start < e && ev.end > s; })
        .sort(function (a, b) { return a.start - b.start; })
        .map(function (ev) { return new FakeEvent(ev); });
    },
    getEventById: function (id) {
      var found = state.calendar.events.filter(function (ev) { return ev.id === String(id); })[0];
      return found ? new FakeEvent(found) : null;
    }
  };

  // ---------- Utilities ----------
  // デモはこのブラウザの時計だけで動かす。サーバーの toDate_() などが端末の時刻で日付を作るため、
  // 書式化もタイムゾーン指定にかかわらず端末の時刻で行い、日付がずれないようにしている。
  function formatDate(date, tz, format) {
    var d = new Date(date);
    function pad(n) { return String(n).padStart(2, '0'); }
    return String(format)
      .replace('yyyy', d.getFullYear())
      .replace('MM', pad(d.getMonth() + 1))
      .replace('dd', pad(d.getDate()))
      .replace('HH', pad(d.getHours()))
      .replace('mm', pad(d.getMinutes()))
      .replace('ss', pad(d.getSeconds()));
  }

  var Utilities = {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
    formatDate: formatDate,
    getUuid: uuid,
    computeDigest: function (alg, value) {
      return toSigned(sha256(toBytes(value)));
    },
    newBlob: function (str) {
      return { getBytes: function () { return toSigned(toBytes(String(str))); }, getDataAsString: function () { return String(str); } };
    },
    sleep: function () {}
  };

  // ---------- メール（送らずに、このブラウザの「送信済み控え」に残すだけ） ----------
  function sendEmail(a, b, c) {
    var mail = typeof a === 'object' && a !== null
      ? { to: a.to, subject: a.subject, body: a.body }
      : { to: a, subject: b, body: c };
    state.outbox.push({ to: String(mail.to || '').toLowerCase(), subject: String(mail.subject || ''), body: String(mail.body || ''), at: Date.now() });
    if (state.outbox.length > 30) state.outbox = state.outbox.slice(-30);
  }

  // ---------- 外部通信（デモでは一切行わない） ----------
  function fakeResponse(code, body) {
    return {
      getResponseCode: function () { return code; },
      getContentText: function () { return body; }
    };
  }
  var UrlFetchApp = {
    fetch: function (url) {
      // Googleログインの確認だけは、デモ用ボタンが作った架空の証明を読み取って返す
      var prefix = 'https://oauth2.googleapis.com/tokeninfo?id_token=';
      if (String(url).indexOf(prefix) === 0) {
        var token = decodeURIComponent(String(url).slice(prefix.length));
        var parts = token.split('|');
        if (parts[0] === 'demo-google' && parts.length === 3) {
          return fakeResponse(200, JSON.stringify({ aud: parts[1], email: parts[2], email_verified: 'true' }));
        }
        return fakeResponse(400, '{"error":"invalid_token"}');
      }
      return fakeResponse(503, 'デモ版では外部と通信しません');
    }
  };

  var noop = function () {};
  var gas = {
    SpreadsheetApp: {
      openById: function () { return spreadsheet; },
      create: function () { return spreadsheet; },
      getActiveSpreadsheet: function () { return spreadsheet; },
      flush: noop
    },
    CalendarApp: {
      getCalendarById: function (id) { return id ? calendar : null; },
      getDefaultCalendar: function () { return calendar; }
    },
    PropertiesService: {
      getScriptProperties: function () {
        return {
          getProperty: function (key) {
            return Object.prototype.hasOwnProperty.call(state.properties, key) ? state.properties[key] : null;
          },
          setProperty: function (key, value) { state.properties[key] = String(value); return this; },
          deleteProperty: function (key) { delete state.properties[key]; return this; },
          getProperties: function () { return Object.assign({}, state.properties); }
        };
      }
    },
    CacheService: {
      getScriptCache: function () {
        return {
          get: function (key) {
            var item = state.cache[key];
            if (!item) return null;
            if (item.expires && item.expires < Date.now()) {
              delete state.cache[key];
              return null;
            }
            return item.value;
          },
          put: function (key, value, seconds) {
            state.cache[key] = { value: String(value), expires: Date.now() + (seconds || 600) * 1000 };
          },
          remove: function (key) { delete state.cache[key]; }
        };
      }
    },
    LockService: {
      getScriptLock: function () {
        return { tryLock: function () { return true; }, waitLock: noop, releaseLock: noop, hasLock: function () { return true; } };
      }
    },
    Session: {
      getActiveUser: function () { return { getEmail: function () { return ''; } }; },
      getEffectiveUser: function () { return { getEmail: function () { return 'demo-owner@example.com'; } }; }
    },
    MailApp: { sendEmail: sendEmail, getRemainingDailyQuota: function () { return 100; } },
    UrlFetchApp: UrlFetchApp,
    // 画面同士のリンク先。demo.js が ?page= を見て各 HTML へ振り分ける
    ScriptApp: { getService: function () { return { getUrl: function () { return 'index.html'; } }; } },
    HtmlService: { XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' } },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: function (text) { return { setMimeType: function () { return this; }, getContent: function () { return text; } }; }
    },
    Logger: { log: noop },
    Utilities: Utilities,
    load: load,
    save: save,
    freshState: freshState,
    outbox: function () { return state ? state.outbox.slice() : []; },
    reset: function () {
      try { global.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
      state = null;
    }
  };

  global.__GAS = gas;
})(window);
