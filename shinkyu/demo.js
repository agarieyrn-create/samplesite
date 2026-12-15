/*
 * デモ用の起動処理。
 * - 初回（と日付が変わったとき）はこのブラウザに架空データを作る
 * - google.script.run をブラウザ内のサーバーコード呼び出しに置き換える
 * - 本番の ?page=booking / mypage / admin の切り替えを、それぞれの HTML ファイルへ振り分ける
 * - デモの説明バーと、ワンクリックでログインできるボタンを出す
 * - メールは送らず、確認コードは画面に表示する。Googleログインは架空のボタンで代用する
 */
(function () {
  'use strict';

  var gas = window.__GAS;
  var server = window.__SERVER;
  var PAGES = { booking: 'index.html', mypage: 'mypage.html', admin: 'admin.html', guide: 'guide.html' };
  var currentPage = document.documentElement.getAttribute('data-demo-page') || 'booking';

  // ---------- 画面の振り分け（本番は1つのURLを ?page= で切り替えている） ----------
  function demoHref(href) {
    try {
      var url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return href;
      var page = url.searchParams.get('page');
      if (!page || !PAGES[page]) return href;
      url.searchParams.delete('page');
      var dir = url.pathname.replace(/[^/]*$/, '');
      return dir + PAGES[page] + (url.searchParams.toString() ? '?' + url.searchParams.toString() : '') + url.hash;
    } catch (e) {
      return href;
    }
  }
  (function redirectIfNeeded() {
    var page = new URLSearchParams(window.location.search).get('page');
    if (page && PAGES[page] && page !== currentPage) window.location.replace(demoHref(window.location.href));
  })();
  function rewriteLink(event) {
    var a = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (a && a.getAttribute('href').indexOf('page=') >= 0) a.setAttribute('href', demoHref(a.href));
  }
  document.addEventListener('click', rewriteLink, true);
  document.addEventListener('auxclick', rewriteLink, true);

  // ---------- データ ----------
  function todayYmd() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // 架空データは「今日」を基準に作るので、日付が変わっていたら作り直す
  function ensureData() {
    var loaded = gas.load();
    if (loaded && loaded.properties && loaded.properties.DEMO_SEEDED_ON === todayYmd()) return;
    try { window.sessionStorage.removeItem('customerSession'); } catch (e) { /* noop */ }
    gas.freshState();
    server.seed();
    gas.save();
  }
  ensureData();

  // 本番ではテンプレートに埋め込まれる店舗設定（app）。開いた時点の設定を使う
  window.__DEMO_APP__ = JSON.parse(JSON.stringify(server.api.getInitialData({ storeId: 'default' })));

  // 呼び出し後にデモ用の表示を足す処理（サーバーの戻り値は変えない）
  var after = {};

  function runner(onSuccess, onFailure) {
    return new Proxy({}, {
      get: function (_, name) {
        if (name === 'withSuccessHandler') return function (fn) { return runner(fn, onFailure); };
        if (name === 'withFailureHandler') return function (fn) { return runner(onSuccess, fn); };
        if (name === 'withUserObject') return function () { return runner(onSuccess, onFailure); };
        return function () {
          // 本番と同じく引数と戻り値は JSON で受け渡す（非同期）
          var args = JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments)));
          function runDemoAction() {
            var result;
            try {
              var fn = server.api[name];
              if (typeof fn !== 'function') throw new Error('Script function not found: ' + name);
              ensureData(); // 別のタブで操作した内容も読み直す
              result = fn.apply(null, args);
              result = result === undefined ? undefined : JSON.parse(JSON.stringify(result));
              if (gas.save() === false) throw new Error("デモの変更を保存できませんでした。");
            } catch (err) {
              if (window.console) console.error(err);
              if (onFailure) onFailure(err);
              return;
            }
            if (onSuccess) onSuccess(result);
            if (after[name]) after[name](args[0], result);
          }
          // 別タブとの読み込み・更新・保存の競合を防ぐ
          setTimeout(function () {
            if (!navigator.locks) return runDemoAction();
            navigator.locks.request('samplesite-shinkyu', runDemoAction).catch(function (err) {
              if (onFailure) onFailure(err);
              else console.error(err);
            });
          }, 120);
        };
      }
    });
  }

  // ---------- Googleログイン（デモ用。本物のGoogleには接続しない） ----------
  var googleDemo = {
    initialize: function (options) { googleDemo.options = options || {}; },
    renderButton: function (target) {
      if (!target) return;
      var account = server.customers.filter(function (c) { return c.login; })[0];
      target.innerHTML = '';
      var btn = el('button', 'demo-google-button');
      btn.type = 'button';
      btn.appendChild(el('span', 'demo-google-mark', 'G'));
      btn.appendChild(document.createTextNode('Googleでログイン（デモ）'));
      btn.addEventListener('click', function () {
        var opts = googleDemo.options || {};
        if (typeof opts.callback === 'function') {
          opts.callback({ credential: ['demo-google', opts.client_id || '', account.email].join('|') });
        }
      });
      target.appendChild(btn);
      target.appendChild(el('p', 'demo-note', 'デモでは本物のGoogleには接続せず、「' + account.name + '」さんのGoogleアカウントでログインしたものとして動きます。'));
    }
  };

  window.google = { script: { run: runner(null, null) }, accounts: { id: googleDemo } };

  // ---------- 説明バー ----------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function resetDemo() {
    if (!window.confirm('デモのデータを最初の状態に戻します。よろしいですか？')) return;
    try { window.sessionStorage.removeItem('customerSession'); } catch (e) { /* noop */ }
    gas.reset();
    window.location.reload();
  }

  function addBanner() {
    var bar = el('div', 'demo-bar');
    bar.setAttribute('role', 'note');
    var home = el('a', null, '← 制作実績一覧');
    home.href = 'https://agarieyrn-create.github.io/#work-samplesite-shinkyu';
    home.style.cssText = 'color:white;text-decoration:underline;font-size:13px;padding:6px;white-space:nowrap';
    bar.appendChild(home);
    var text = el('p', 'demo-bar-text');
    text.appendChild(el('strong', null, 'デモ版'));
    text.appendChild(document.createTextNode('　架空の治療院「' + server.storeName + '」のデータです。入力例で予約 → お店の管理画面で承認。データはこのブラウザ内に保存され、日付が変わると初期化されます。'));
    var nav = el('nav', 'demo-bar-nav');
    nav.setAttribute('aria-label', 'デモの画面');
    [['booking', '予約画面'], ['mypage', 'マイページ'], ['admin', 'お店の管理画面'], ['guide', '使い方']].forEach(function (item) {
      var a = el('a', 'demo-bar-link' + (item[0] === currentPage ? ' is-current' : ''), item[1]);
      a.href = PAGES[item[0]];
      if (item[0] === currentPage) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    var reset = el('button', 'demo-bar-reset', '最初の状態に戻す');
    reset.type = 'button';
    reset.addEventListener('click', resetDemo);
    nav.appendChild(reset);
    bar.appendChild(text);
    bar.appendChild(nav);
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('has-demo-bar', 'demo-page-' + currentPage);
    // スマホでは説明が複数行になるので、高さに合わせて本文をずらす
    function syncHeight() {
      document.documentElement.style.setProperty('--demo-bar-h', bar.offsetHeight + 'px');
    }
    syncHeight();
    window.addEventListener('resize', syncHeight);
  }

  // ---------- 予約画面 ----------
  function setupBooking() {
    var step3 = document.querySelector('.step[data-step="3"] h2');
    if (step3) {
      var fill = el('button', 'demo-inline-button', 'デモ用の入力例を入れる');
      fill.type = 'button';
      fill.addEventListener('click', function () {
        document.getElementById('name').value = '試用 太郎';
        document.getElementById('phone').value = '09000000009';
        document.getElementById('email').value = 'taro.trial@example.com';
        document.getElementById('notes').value = '肩と首のこりが気になります。';
      });
      step3.parentNode.insertBefore(fill, step3.nextSibling);
    }
    after.createBooking = function (input, res) {
      if (!res || !res.ok) return;
      var card = document.querySelector('.complete .card');
      if (!card) return;
      var note = el('p', 'demo-note demo-note-box', 'デモのため、実際のメールは送信されません。「予約内容の確認・変更はこちら」から、入力したメールアドレス（' + input.email + '）でマイページにログインできます（確認コードは画面に表示されます）。この予約は「お店の管理画面」で承認待ちとして表示されます。');
      card.parentNode.insertBefore(note, card.nextSibling);
    };
  }

  // ---------- マイページ ----------
  var autoVerify = false;

  function latestOtp(email) {
    var target = String(email || '').trim().toLowerCase();
    var mails = gas.outbox().filter(function (m) {
      return m.to === target && m.subject.indexOf('確認コード') >= 0 && Date.now() - m.at < 10 * 60000;
    });
    var last = mails[mails.length - 1];
    var match = last && last.body.match(/(\d{6})/);
    return match ? match[1] : '';
  }

  function setupMypage() {
    var card = document.getElementById('loginCard');
    if (!card) return;
    var box = el('div', 'demo-accounts');
    box.appendChild(el('p', 'demo-accounts-title', 'デモ用のお客様でログイン'));
    server.customers.filter(function (c) { return c.login; }).forEach(function (c) {
      var btn = el('button', 'demo-account');
      btn.type = 'button';
      btn.appendChild(el('span', 'demo-account-role', 'お客様'));
      btn.appendChild(el('span', 'demo-account-name', c.name));
      btn.appendChild(el('span', 'demo-account-note', c.email + '（' + c.note + '）'));
      btn.addEventListener('click', function () {
        document.getElementById('loginEmail').value = c.email;
        autoVerify = true;
        if (typeof window.requestOtp === 'function') window.requestOtp();
      });
      box.appendChild(btn);
    });
    box.appendChild(el('p', 'demo-note', 'ボタンを押すと、メール認証（確認コードの発行と入力）をそのまま行います。メールアドレスを手で入力した場合も、確認コードはこの画面に表示されます。'));
    var heading = card.querySelector('h2');
    card.insertBefore(box, heading ? heading.nextSibling : card.firstChild);

    var otpNote = el('div', 'demo-otp');
    otpNote.hidden = true;
    var otpArea = document.getElementById('otpArea');
    otpArea.parentNode.insertBefore(otpNote, otpArea);

    after.requestCustomerOtp = function (input, res) {
      if (!res || !res.ok) return;
      var code = latestOtp(input.email);
      otpNote.hidden = false;
      if (!code) {
        autoVerify = false;
        otpNote.textContent = 'デモ: このメールアドレスは登録されていないため、確認コードは発行されていません（本番と同じく、画面では登録の有無が分からないようにしています）。上のデモ用ボタンをお試しください。';
        return;
      }
      otpNote.textContent = 'デモのため、メールの代わりに確認コードを表示しています: ' + code;
      document.getElementById('otpCode').value = code;
      if (autoVerify && typeof window.verifyOtp === 'function') {
        autoVerify = false;
        setTimeout(window.verifyOtp, 300);
      }
    };
    after.verifyCustomerOtp = function (input, res) { if (res && res.ok) otpNote.hidden = true; };
  }

  // ---------- 管理画面 ----------
  function setupAdmin() {
    var login = document.getElementById('login');
    if (!login) return;
    var box = el('div', 'demo-accounts');
    box.appendChild(el('p', 'demo-accounts-title', 'デモ用の管理PIN: ' + server.adminPin));
    var btn = el('button', 'demo-account demo-account-single');
    btn.type = 'button';
    btn.appendChild(el('span', 'demo-account-role', '院長'));
    btn.appendChild(el('span', 'demo-account-name', 'このPINで管理画面を開く'));
    btn.appendChild(el('span', 'demo-account-note', '予約の承認・却下、手動予約、予約ブロック、設定の変更を試せます'));
    btn.addEventListener('click', function () {
      document.getElementById('pin').value = server.adminPin;
      if (typeof window.login === 'function') window.login();
    });
    box.appendChild(btn);
    var heading = login.querySelector('h2');
    login.insertBefore(box, heading ? heading.nextSibling : login.firstChild);

    var line = document.querySelector('#lineSettings .card .muted');
    if (line) line.parentNode.insertBefore(el('p', 'demo-note demo-note-box', 'デモ版では LINE への送信や LINE の読み込みは行いません。入力した内容はこのブラウザの中にだけ保存されます。'), line.nextSibling);
    var events = document.querySelector('#events .card .muted');
    if (events) events.parentNode.insertBefore(el('p', 'demo-note demo-note-box', 'デモ版では本物のGoogleカレンダーの代わりに、このブラウザの中の架空のカレンダーを使っています。'), events.nextSibling);
  }

  document.addEventListener('DOMContentLoaded', function () {
    addBanner();
    if (currentPage === 'booking') setupBooking();
    if (currentPage === 'mypage') setupMypage();
    if (currentPage === 'admin') setupAdmin();
  });
})();
