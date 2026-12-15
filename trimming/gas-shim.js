/*
 * トリミング予約システム ブラウザ版デモ用の Apps Script 互換レイヤー。
 * 本番は Google スプレッドシートに保存するが、デモではこのブラウザの localStorage にだけ保存する。
 * サーバー側のコード（src/*.js）は書き換えずにそのまま動かす。
 * メールは送らず、送ったはずの内容を outbox に残すだけ（画面のお知らせ表示に使う）。
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'trimming-demo.v1';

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

  /** Apps Script と同じく -128〜127 の配列で返す */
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

  // ---------- 日付の書式 ----------
  // 本番はスクリプトのタイムゾーン（Asia/Tokyo）で動く。サーバーコードは getMonth() などの
  // ローカル時刻と formatDate('Asia/Tokyo') を混ぜて使っているため、デモでは両方を
  // 「見ている人のブラウザの時刻」にそろえる（日本で見れば本番と同じ）。
  function pad(n) { return String(n).padStart(2, '0'); }
  function formatLocal(date, format) {
    var d = new Date(date);
    if (isNaN(d.getTime())) throw new Error('日付が正しくありません');
    var map = {
      yyyy: String(d.getFullYear()),
      MM: pad(d.getMonth() + 1), M: String(d.getMonth() + 1),
      dd: pad(d.getDate()), d: String(d.getDate()),
      HH: pad(d.getHours()), H: String(d.getHours()),
      mm: pad(d.getMinutes()), ss: pad(d.getSeconds())
    };
    return String(format).replace(/yyyy|MM|M|dd|d|HH|H|mm|ss/g, function (t) { return map[t]; });
  }

  // ---------- 保存 ----------
  var state = null;
  var outbox = []; // 送ったはずのメール（保存しない）

  function load() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      state = raw ? JSON.parse(raw) : null;
    } catch (e) {
      state = null;
    }
    if (!state || !state.sheets) state = null;
    return state;
  }

  function save() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
    // 新しいスプレッドシートと同じく「シート1」が1枚ある状態から始める
    state = { sheets: { 'シート1': { id: 1, data: [] } }, order: ['シート1'], nextSheetId: 2, properties: {} };
    return state;
  }

  // ---------- SpreadsheetApp ----------
  function FakeRange(sheet, row, col, numRows, numCols) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.numRows = numRows || 1;
    this.numCols = numCols || 1;
  }
  FakeRange.prototype.getValues = function () {
    var data = this.sheet._data();
    var out = [];
    for (var r = 0; r < this.numRows; r++) {
      var src = data[this.row - 1 + r] || [];
      var line = [];
      for (var c = 0; c < this.numCols; c++) {
        var v = src[this.col - 1 + c];
        line.push(v === undefined || v === null ? '' : v);
      }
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
        data[index][this.col - 1 + c] = convert(values[r][c]);
      }
    }
    return this;
  };
  FakeRange.prototype.setValue = function (value) {
    return this.setValues([[value]]);
  };
  ['setFontWeight', 'setBackground', 'setFontColor', 'setNumberFormat', 'setHorizontalAlignment'].forEach(function (name) {
    FakeRange.prototype[name] = function () { return this; };
  });

  /** スプレッドシートの「'」付き入力（文字列固定）と日付セルを再現 */
  function convert(value) {
    if (typeof value === 'string' && value.charAt(0) === "'") return value.slice(1);
    if (value instanceof Date) return formatLocal(value, 'yyyy/MM/dd HH:mm:ss');
    return value;
  }

  function FakeSheet(name) {
    this.name = name;
  }
  FakeSheet.prototype._data = function () {
    return state.sheets[this.name].data;
  };
  FakeSheet.prototype.getDataRange = function () {
    var data = this._data();
    var width = data.reduce(function (max, row) { return Math.max(max, row.length); }, 0);
    return new FakeRange(this, 1, 1, Math.max(data.length, 1), Math.max(width, 1));
  };
  FakeSheet.prototype.getRange = function (row, col, numRows, numCols) {
    if (typeof row === 'string') return new FakeRange(this, 1, 1, 0, 0); // 'B:B' などの書式設定用（デモでは何もしない）
    return new FakeRange(this, row, col, numRows, numCols);
  };
  FakeSheet.prototype.appendRow = function (row) {
    this._data().push(row.map(convert));
    return this;
  };
  FakeSheet.prototype.deleteRow = function (row) {
    this._data().splice(row - 1, 1);
    return this;
  };
  FakeSheet.prototype.getLastRow = function () { return this._data().length; };
  FakeSheet.prototype.getLastColumn = function () {
    return this._data().reduce(function (max, row) { return Math.max(max, row.length); }, 0);
  };
  FakeSheet.prototype.getName = function () { return this.name; };
  FakeSheet.prototype.setName = function (name) {
    if (name === this.name) return this;
    state.sheets[name] = state.sheets[this.name];
    delete state.sheets[this.name];
    state.order[state.order.indexOf(this.name)] = name;
    this.name = name;
    return this;
  };
  FakeSheet.prototype.getSheetId = function () { return state.sheets[this.name].id; };
  ['setFrozenRows', 'setColumnWidth', 'autoResizeColumns', 'hideSheet'].forEach(function (name) {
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
    getId: function () { return 'demo'; },
    getName: function () { return 'デモ用データ'; },
    getUrl: function () { return ''; },
    getSpreadsheetTimeZone: function () { return 'Asia/Tokyo'; }
  };

  // ---------- Utilities ----------
  var Utilities = {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
    formatDate: function (date, tz, format) { return formatLocal(date, format); },
    getUuid: uuid,
    computeDigest: function (alg, value) {
      return toSigned(sha256(toBytes(value)));
    },
    sleep: function () {}
  };

  // ---------- ScriptApp（トリガー設定はデモでは何もしない） ----------
  function triggerBuilder() {
    var b = {};
    ['timeBased', 'atHour', 'everyDays', 'onMonthDay', 'everyHours', 'nearMinute'].forEach(function (name) {
      b[name] = function () { return b; };
    });
    b.create = function () { return {}; };
    return b;
  }

  var noop = function () {};
  var gas = {
    SpreadsheetApp: {
      openById: function () { return spreadsheet; },
      getActiveSpreadsheet: function () { return spreadsheet; },
      create: function () { return spreadsheet; },
      flush: noop
    },
    PropertiesService: {
      getScriptProperties: function () {
        return {
          // 読み込み直後（データ作成前）に呼ばれても落ちないようにする
          getProperty: function (key) {
            if (!state) return null;
            return Object.prototype.hasOwnProperty.call(state.properties, key) ? state.properties[key] : null;
          },
          setProperty: function (key, value) { state.properties[key] = String(value); },
          deleteProperty: function (key) { delete state.properties[key]; }
        };
      }
    },
    LockService: {
      getScriptLock: function () {
        return { tryLock: function () { return true; }, waitLock: noop, releaseLock: noop, hasLock: function () { return true; } };
      }
    },
    // デモではメールを送らない。内容だけ控えておき、画面に「送った想定」として表示する
    MailApp: {
      sendEmail: function (message) {
        var m = typeof message === 'object' ? message : { to: arguments[0], subject: arguments[1], body: arguments[2] };
        outbox.push({ to: m.to, subject: m.subject });
      },
      getRemainingDailyQuota: function () { return 0; }
    },
    ScriptApp: {
      getProjectTriggers: function () { return []; },
      deleteTrigger: noop,
      newTrigger: function () { return triggerBuilder(); }
    },
    Logger: { log: noop },
    Utilities: Utilities,
    // doGet / include は静的な HTML に置き換えたため、デモでは使わない
    HtmlService: { XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' } },
    load: load,
    save: save,
    freshState: freshState,
    takeOutbox: function () {
      var mails = outbox;
      outbox = [];
      return mails;
    },
    reset: function () {
      try { global.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
      state = null;
    }
  };

  global.__GAS = gas;
})(window);
