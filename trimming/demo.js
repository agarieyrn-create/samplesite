/*
 * デモ用の起動処理。
 * - 初回はこのブラウザに架空データを作る
 * - google.script.run をブラウザ内のサーバーコード呼び出しに置き換える
 * - デモの説明バー（お客様の画面／お店の管理画面の切り替え・リセット）を出す
 * - メールの代わりに、認証コードや「送ったはずのメール」を画面に表示する
 * - ワンクリックでログインできるお客様アカウントを出す
 */
(function () {
  'use strict';

  var gas = window.__GAS;
  var server = window.__SERVER;
  var SHOP_NAME = server.shop.name;
  var OTP_FUNCTIONS = { sendOTP: true, sendPasswordResetOTP: true };

  function ensureData() {
    if (gas.load()) return;
    gas.freshState();
    server.seed();
    gas.save();
    gas.takeOutbox(); // データ作成時のメールは表示しない
  }
  ensureData();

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
            var otp = '';
            try {
              var fn = server.api[name];
              if (typeof fn !== 'function') throw new Error('Script function not found: ' + name);
              ensureData();
              result = fn.apply(null, args);
              result = result === undefined ? undefined : JSON.parse(JSON.stringify(result));
              if (OTP_FUNCTIONS[name] && result && result.success) otp = server.latestOtp(args[0]);
              if (gas.save() === false) throw new Error("デモの変更を保存できませんでした。");
            } catch (err) {
              gas.takeOutbox();
              if (onFailure) onFailure(err);
              return;
            }
            showMails(gas.takeOutbox());
            if (onSuccess) onSuccess(result);
            if (otp) showOtp(otp, name === 'sendOTP' ? 'otp-section' : 'reset-otp-step');
          }
          // 別タブとの読み込み・更新・保存の競合を防ぐ
          setTimeout(function () {
            if (!navigator.locks) return runDemoAction();
            navigator.locks.request('samplesite-trimming', runDemoAction).catch(function (err) {
              if (onFailure) onFailure(err);
              else console.error(err);
            });
          }, 150);
        };
      }
    });
  }

  window.google = { script: { run: runner(null, null) } };

  // ---------- 部品 ----------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function isAdminPage() {
    return !!document.getElementById('admin-toast');
  }

  // ---------- 説明バー ----------
  function resetDemo() {
    if (!window.confirm('デモのデータを最初の状態に戻します。よろしいですか？')) return;
    try {
      window.localStorage.removeItem('trimming_token');
      window.localStorage.removeItem('trimming_settings');
    } catch (e) { /* noop */ }
    gas.reset();
    window.location.reload();
  }

  function addBanner() {
    var bar = el('div', 'demo-bar');
    bar.setAttribute('role', 'note');
    var home = el('a', null, '← 制作実績一覧');
    home.href = 'https://agarieyrn-create.github.io/#work-samplesite-trimming';
    home.style.cssText = 'color:white;text-decoration:underline;font-size:13px;padding:6px;white-space:nowrap';
    bar.appendChild(home);
    var text = el('p', 'demo-bar-text');
    text.appendChild(el('strong', null, 'デモ版'));
    text.appendChild(document.createTextNode('　架空のペットサロン「' + SHOP_NAME + '」のデータです。犬は再来なら即時確定。初回・猫は「お店の管理画面」で承認できます。操作はこのブラウザ内だけに保存されます。'));

    var nav = el('nav', 'demo-bar-nav');
    nav.setAttribute('aria-label', 'デモの画面切り替え');
    var admin = isAdminPage();
    [['index.html', 'お客様の画面', !admin], ['admin.html', 'お店の管理画面', admin]].forEach(function (item) {
      var a = el('a', 'demo-bar-link', item[1]);
      a.href = item[0];
      if (item[2]) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    var reset = el('button', 'demo-bar-reset', '最初の状態に戻す');
    reset.type = 'button';
    reset.addEventListener('click', resetDemo);
    nav.appendChild(reset);

    bar.appendChild(text);
    bar.appendChild(nav);
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('has-demo-bar');
    // スマホでは説明が2行以上になるので、高さに合わせて固定ヘッダーをずらす
    function syncHeight() {
      document.documentElement.style.setProperty('--demo-bar-h', bar.offsetHeight + 'px');
    }
    syncHeight();
    window.addEventListener('resize', syncHeight);
  }

  // ---------- 店名の表示（画面のコードは変えず、見出しの文字だけ差し替える） ----------
  function applyShopName() {
    var title = document.querySelector('#login-screen .login-hero-title');
    var sub = document.querySelector('#login-screen .login-hero-sub');
    if (title) title.textContent = SHOP_NAME;
    if (sub) sub.textContent = 'トリミングのWeb予約｜' + server.shop.area + '（架空のお店）';
    var adminTitle = document.querySelector('.admin-header h1');
    if (adminTitle) adminTitle.textContent = SHOP_NAME + '　予約管理';
  }

  // ---------- メールの代わりの表示 ----------
  var mailBox = null;
  function showMails(mails) {
    mails = (mails || []).filter(function (m) { return m.subject && m.subject.indexOf('認証コード') === -1; });
    if (!mails.length) return;
    if (!mailBox) {
      mailBox = el('div', 'demo-mails');
      mailBox.setAttribute('aria-live', 'polite');
      document.body.appendChild(mailBox);
    }
    mails.forEach(function (m) {
      var item = el('div', 'demo-mail');
      item.appendChild(el('span', 'demo-mail-label', '📧 メール送信（デモのため実際には送っていません）'));
      item.appendChild(el('span', 'demo-mail-subject', m.subject));
      item.appendChild(el('span', 'demo-mail-to', '宛先: ' + (m.to === server.shop.adminEmail ? 'お店（' + m.to + '）' : m.to)));
      mailBox.appendChild(item);
      setTimeout(function () {
        item.classList.add('is-hiding');
        setTimeout(function () { item.remove(); }, 400);
      }, 6500);
    });
  }

  function showOtp(code, sectionId) {
    var section = document.getElementById(sectionId);
    if (!section) return;
    var box = section.querySelector('.demo-otp');
    if (!box) {
      box = el('div', 'demo-otp');
      box.setAttribute('role', 'status');
      section.insertBefore(box, section.firstChild);
    }
    box.textContent = '';
    box.appendChild(el('p', 'demo-otp-text', 'デモのため、メールの代わりに確認コードを表示しています: '));
    box.appendChild(el('span', 'demo-otp-code', code));
    var fill = el('button', 'demo-otp-fill', 'コードを入力する');
    fill.type = 'button';
    fill.addEventListener('click', function () {
      var inputs = section.querySelectorAll('.otp-digit');
      for (var i = 0; i < inputs.length; i++) inputs[i].value = code.charAt(i) || '';
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    box.appendChild(fill);
  }

  // ---------- ワンクリックログイン（お客様の画面） ----------
  function addQuickLogin() {
    var step = document.getElementById('email-step');
    if (!step) return;
    var box = el('div', 'demo-accounts');
    box.appendChild(el('p', 'demo-accounts-title', 'デモ用のお客様アカウントでログイン'));

    server.accounts.forEach(function (a) {
      var btn = el('button', 'demo-account');
      btn.type = 'button';
      btn.appendChild(el('span', 'demo-account-name', a.name + ' さん'));
      btn.appendChild(el('span', 'demo-account-note', a.note));
      btn.addEventListener('click', function () {
        document.getElementById('login-email').value = a.email;
        var pw = document.getElementById('login-password');
        pw.value = a.password;
        App.doLoginWithPassword();
        // 送信時に読み取り済みなので、入力欄には残さない
        pw.value = '';
      });
      box.appendChild(btn);
    });

    var guest = el('button', 'demo-account demo-account-new');
    guest.type = 'button';
    guest.appendChild(el('span', 'demo-account-name', 'はじめてのお客様として試す'));
    guest.appendChild(el('span', 'demo-account-note', '認証コードで新規登録（コードはメールの代わりに画面に表示）'));
    guest.addEventListener('click', function () {
      var n = Math.floor(1000 + Math.random() * 9000);
      document.getElementById('login-email').value = 'guest' + n + '@example.com';
      App.checkEmail();
    });
    box.appendChild(guest);

    var pw = el('details', 'demo-accounts-pw');
    pw.appendChild(el('summary', '', 'メールアドレスとパスワードを手入力する場合'));
    pw.appendChild(el('p', '', server.accounts.map(function (a) { return a.email + ' / ' + a.password; }).join('、')));
    box.appendChild(pw);

    step.insertBefore(box, step.firstChild);
  }

  document.addEventListener('DOMContentLoaded', function () {
    addBanner();
    applyShopName();
    addQuickLogin();
  });
})();
