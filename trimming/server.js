/* 自動生成ファイル（tools/build.js）。本番の Apps Script と同じサーバーコードです。 */
(function (__gas) {
var SpreadsheetApp = __gas.SpreadsheetApp;
var PropertiesService = __gas.PropertiesService;
var LockService = __gas.LockService;
var MailApp = __gas.MailApp;
var ScriptApp = __gas.ScriptApp;
var Logger = __gas.Logger;
var Utilities = __gas.Utilities;
var HtmlService = __gas.HtmlService;
// デモ用の小さな補正：日付だけの文字列（例 2026-04-05）を、どのタイムゾーンでも同じ日付として読む
var Date = (function (NativeDate) {
  function DemoDate() {
    var args = Array.prototype.slice.call(arguments);
    if (!new.target) return NativeDate();
    var m = args.length === 1 && typeof args[0] === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(args[0].trim());
    if (m) return new NativeDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return new (Function.prototype.bind.apply(NativeDate, [null].concat(args)))();
  }
  DemoDate.prototype = NativeDate.prototype;
  DemoDate.now = NativeDate.now;
  DemoDate.parse = NativeDate.parse;
  DemoDate.UTC = NativeDate.UTC;
  return DemoDate;
})(window.Date);
// ---- config.js ----
// =====================================================
// トリミング予約システム - 設定定数
// =====================================================

/**
 * スプレッドシートIDはsetup時に設定
 * setupInitialSpreadsheet() を実行すると自動的にプロパティに保存される
 */
function getSpreadsheetId() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('スプレッドシートIDが設定されていません。setupInitialSpreadsheet()を実行してください。');
  return id;
}

function getSpreadsheet() {
  return SpreadsheetApp.openById(getSpreadsheetId());
}

// --- シート名定数 ---
const SHEET_NAMES = {
  USERS: 'ユーザー',
  PETS: 'ペット',
  SLOTS: '予約枠',
  RESERVATIONS: '予約',
  SESSIONS: 'セッション',
  OTP: 'OTP',
  SETTINGS: '設定',
  LOGS: '操作ログ'
};

// --- 予約ステータス ---
const RESERVATION_STATUS = {
  REQUESTED: 'REQUESTED',
  CONFIRMED: 'CONFIRMED',
  REJECTED: 'REJECTED',
  CANCELED_BY_USER: 'CANCELED_BY_USER',
  CANCELED_BY_STAFF: 'CANCELED_BY_STAFF',
  NO_SHOW: 'NO_SHOW',
  COMPLETED: 'COMPLETED'
};

// --- ステータス表示名 ---
const STATUS_LABELS = {
  REQUESTED: '承認待ち',
  CONFIRMED: '確定',
  REJECTED: '不可',
  CANCELED_BY_USER: 'お客様キャンセル',
  CANCELED_BY_STAFF: 'スタッフキャンセル',
  NO_SHOW: '無断キャンセル',
  COMPLETED: '完了'
};

// --- ペット種別 ---
const SPECIES = {
  DOG: 'dog',
  CAT: 'cat'
};

// --- 固定予約枠 ---
const DEFAULT_SLOTS = [
  { time: '10:00', capacityPublic: 1, capacityHidden: 0 },
  { time: '14:00', capacityPublic: 1, capacityHidden: 0 }
];

// --- 予約枠公開設定 ---
// オンライン予約は月25日の約8:00〜8:30に自動公開。
// 電話予約受付は9:00開始のため、オンラインが約30分早く予約できる仕様。
const SLOT_PUBLISH = {
  DAY_OF_MONTH: 25,       // 毎月25日
  HOUR: 8,                // 8時台に公開（9時の電話受付より30分早くオンライン開放）
  EARLY_ACCESS_MINUTES: 30 // オンライン先行時間（分）※設定値として保持
};

// --- OTP設定 ---
const OTP_CONFIG = {
  CODE_LENGTH: 6,
  EXPIRE_MINUTES: 10,
  MAX_ATTEMPTS: 5,
  RESEND_INTERVAL_SECONDS: 60
};

// --- セッション設定 ---
const SESSION_CONFIG = {
  EXPIRE_DAYS: 30
};

// --- 管理者メールアドレス ---
const ADMIN_EMAIL = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL') || '';

// --- トリミングメニュー定義 ---
const TRIMMING_MENUS = [
  {
    id: 'shampoo_cut_small',
    name: 'シャンプー＆カットコース（小型犬）',
    description: 'シャンプー・ブロー・全身カット・爪切り・耳掃除・肛門腺絞り',
    priceRange: '5,000円〜',
    duration: 120,
    species: 'dog'
  },
  {
    id: 'shampoo_cut_medium',
    name: 'シャンプー＆カットコース（中型犬）',
    description: 'シャンプー・ブロー・全身カット・爪切り・耳掃除・肛門腺絞り',
    priceRange: '7,000円〜',
    duration: 150,
    species: 'dog'
  },
  {
    id: 'shampoo_cut_large',
    name: 'シャンプー＆カットコース（大型犬）',
    description: 'シャンプー・ブロー・全身カット・爪切り・耳掃除・肛門腺絞り',
    priceRange: '10,000円〜',
    duration: 180,
    species: 'dog'
  },
  {
    id: 'shampoo_only_small',
    name: 'シャンプーコース（小型犬）',
    description: 'シャンプー・ブロー・爪切り・耳掃除・肛門腺絞り',
    priceRange: '3,500円〜',
    duration: 60,
    species: 'dog'
  },
  {
    id: 'shampoo_only_medium',
    name: 'シャンプーコース（中型犬）',
    description: 'シャンプー・ブロー・爪切り・耳掃除・肛門腺絞り',
    priceRange: '5,000円〜',
    duration: 90,
    species: 'dog'
  },
  {
    id: 'shampoo_only_large',
    name: 'シャンプーコース（大型犬）',
    description: 'シャンプー・ブロー・爪切り・耳掃除・肛門腺絞り',
    priceRange: '7,000円〜',
    duration: 120,
    species: 'dog'
  },
  {
    id: 'cat_trim',
    name: 'トリミングコース（猫）',
    description: 'シャンプー・ブロー・カット・爪切り・耳掃除',
    priceRange: '7,000円〜',
    duration: 120,
    species: 'cat'
  }
];

// --- キャンセル規定 ---
const CANCEL_POLICY = {
  DEADLINE_HOUR: 18,  // 前日18時まで
  WEB_CANCEL_ENABLED: true
};
// ---- admin.js ----
// =====================================================
// トリミング予約システム - 管理画面API
// =====================================================

/**
 * 管理画面用：カレンダーデータ取得
 * @param {number} year
 * @param {number} month
 */
function getAdminCalendarData(year, month) {
    const slotsResult = getAllSlotsForMonth(year, month);
    if (!slotsResult.success) return slotsResult;

    // 日別にグルーピング
    const calendarMap = {};
    for (const slot of slotsResult.slots) {
        if (!calendarMap[slot.date]) {
            calendarMap[slot.date] = {
                date: slot.date,
                dateFormatted: slot.dateFormatted,
                slots: [],
                totalReservations: 0,
                pendingCount: 0
            };
        }

        const activeReservations = slot.reservations.filter(r =>
            r.status !== RESERVATION_STATUS.CANCELED_BY_USER &&
            r.status !== RESERVATION_STATUS.CANCELED_BY_STAFF &&
            r.status !== RESERVATION_STATUS.REJECTED
        );

        const pendingReservations = slot.reservations.filter(r =>
            r.status === RESERVATION_STATUS.REQUESTED
        );

        calendarMap[slot.date].slots.push({
            id: slot.id,
            time: slot.time,
            capacityPublic: slot.capacityPublic,
            capacityHidden: slot.capacityHidden,
            isOpen: slot.isOpen,
            booked: activeReservations.length,
            pending: pendingReservations.length,
            reservations: slot.reservations
        });

        calendarMap[slot.date].totalReservations += activeReservations.length;
        calendarMap[slot.date].pendingCount += pendingReservations.length;
    }

    // 配列に変換
    const calendar = Object.values(calendarMap).sort((a, b) => a.date.localeCompare(b.date));

    return { success: true, calendar: calendar, year: year, month: month };
}

/**
 * 管理画面用：ダッシュボードデータ
 */
function getAdminDashboard() {
    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const data = reservationsSheet.getDataRange().getValues();

    const today = getTodayJST();

    let pendingCount = 0;
    let todayCount = 0;
    let thisMonthCount = 0;

    for (let i = 1; i < data.length; i++) {
        const status = data[i][5];

        if (status === RESERVATION_STATUS.REQUESTED) {
            pendingCount++;
        }

        // 今日の予約数（確定のみ）
        const slotInfo = getSlotById(data[i][3]);
        if (slotInfo && status === RESERVATION_STATUS.CONFIRMED) {
            const slotDate = new Date(slotInfo.date);
            if (isSameDay(slotDate, today)) {
                todayCount++;
            }
            if (slotDate.getFullYear() === today.getFullYear() && slotDate.getMonth() === today.getMonth()) {
                thisMonthCount++;
            }
        }
    }

    return {
        success: true,
        dashboard: {
            pendingCount: pendingCount,
            todayCount: todayCount,
            thisMonthCount: thisMonthCount
        }
    };
}

/**
 * 予約承認
 */
function approveReservation(reservationId) {
    return updateReservationStatus(reservationId, RESERVATION_STATUS.CONFIRMED);
}

/**
 * 予約却下
 */
function rejectReservation(reservationId) {
    return updateReservationStatus(reservationId, RESERVATION_STATUS.REJECTED);
}

/**
 * 予約完了マーク
 */
function completeReservation(reservationId) {
    return updateReservationStatus(reservationId, RESERVATION_STATUS.COMPLETED);
}

/**
 * 無断キャンセルマーク
 */
function markNoShow(reservationId) {
    return updateReservationStatus(reservationId, RESERVATION_STATUS.NO_SHOW);
}

/**
 * スタッフ都合キャンセル（顧客への通知メールあり）
 */
function cancelReservationByStaff(reservationId) {
    const result = updateReservationStatus(reservationId, RESERVATION_STATUS.CANCELED_BY_STAFF);
    if (result.success) {
        try {
            const ss = getSpreadsheet();
            const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
            const row = findRowByColumn(reservationsSheet, 0, reservationId);
            if (row) {
                const userInfo  = getUserById(row.data[1]);
                const petInfo   = getPetById(row.data[2]);
                const slotInfo  = getSlotById(row.data[3]);
                const menu      = TRIMMING_MENUS.find(m => m.id === row.data[4]);
                notifyCancelledByStaff(userInfo, petInfo, slotInfo, menu);
            }
        } catch (e) {
            Logger.log('スタッフキャンセル通知エラー: ' + e.message);
        }
    }
    return result;
}
// ---- auth.js ----
// =====================================================
// トリミング予約システム - 認証処理
// =====================================================

function sendOTP(email) {
    try {
        if (!email || !isValidEmail(email)) {
            return { success: false, message: 'メールアドレスの形式が正しくありません。' };
        }
        const ss = getSpreadsheet();
        const otpSheet = ss.getSheetByName(SHEET_NAMES.OTP);

        const existingOTP = findRowByColumn(otpSheet, 0, email);
        if (existingOTP) {
            const expiresAt = new Date(existingOTP.data[2]);
            const now = new Date();
            const createdAt = new Date(expiresAt.getTime() - OTP_CONFIG.EXPIRE_MINUTES * 60 * 1000);
            const diffSec = (now - createdAt) / 1000;
            if (diffSec < OTP_CONFIG.RESEND_INTERVAL_SECONDS && expiresAt > now) {
                const remaining = Math.ceil(OTP_CONFIG.RESEND_INTERVAL_SECONDS - diffSec);
                return { success: false, message: 'しばらくお待ちください。' + remaining + '秒後に再送できます。' };
            }
            otpSheet.deleteRow(existingOTP.row);
        }

        const code = generateOTPCode();
        const expiresAt = new Date(new Date().getTime() + OTP_CONFIG.EXPIRE_MINUTES * 60 * 1000);
        const newRow = otpSheet.getLastRow() + 1;
        otpSheet.getRange(newRow, 1, 1, 4).setValues([[email, String(code), expiresAt, 0]]);

        MailApp.sendEmail({
            to: email,
            subject: '【トリミング予約】認証コード',
            htmlBody: createOTPEmailHtml(code)
        });
        logAction('OTP_SENT', { email: email });
        return { success: true, message: '認証コードを送信しました。メールをご確認ください。' };
    } catch (e) {
        Logger.log('OTP送信エラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。しばらく経ってからお試しください。' };
    }
}

function verifyOTP(email, code) {
    try {
        const ss = getSpreadsheet();
        const otpSheet = ss.getSheetByName(SHEET_NAMES.OTP);
        const otpRow = findRowByColumn(otpSheet, 0, email);
        if (!otpRow) return { success: false, message: '認証コードが見つかりません。再送してください。' };

        const storedCode = String(otpRow.data[1]).padStart(OTP_CONFIG.CODE_LENGTH, '0');
        const expiresAt = new Date(otpRow.data[2]);
        const attempts = Number(otpRow.data[3]) || 0;

        if (attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
            otpSheet.deleteRow(otpRow.row);
            return { success: false, message: '試行回数が上限に達しました。再度コードを送信してください。' };
        }
        if (new Date() > expiresAt) {
            otpSheet.deleteRow(otpRow.row);
            return { success: false, message: '認証コードの有効期限が切れました。再送してください。' };
        }
        if (storedCode !== String(code).trim()) {
            otpSheet.getRange(otpRow.row, 4).setValue(attempts + 1);
            return { success: false, message: '認証コードが一致しません。残り' + (OTP_CONFIG.MAX_ATTEMPTS - attempts - 1) + '回' };
        }

        otpSheet.deleteRow(otpRow.row);

        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const existingUser = findRowByColumn(usersSheet, 3, email);
        let userId;
        let isNewUser = false;

        if (existingUser) {
            userId = String(existingUser.data[0]).trim();
        } else {
            userId = generateId();
            usersSheet.appendRow([userId, '', '', email, new Date(), '', '', '', '']);
            isNewUser = true;
            logAction('USER_CREATED', { userId: userId, email: email });
        }

        const token = createSession(userId);
        logAction('LOGIN', { userId: userId, email: email });

        return { success: true, token: token, userId: userId, isNewUser: isNewUser, message: 'ログインしました。' };
    } catch (e) {
        Logger.log('OTP検証エラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。' };
    }
}

function createSession(userId) {
    const ss = getSpreadsheet();
    const sessionsSheet = ss.getSheetByName(SHEET_NAMES.SESSIONS);
    const existingSessions = findAllRowsByColumn(sessionsSheet, 1, userId);
    for (let i = existingSessions.length - 1; i >= 0; i--) {
        sessionsSheet.deleteRow(existingSessions[i].row);
    }
    const token = generateId();
    const expiresAt = new Date(new Date().getTime() + SESSION_CONFIG.EXPIRE_DAYS * 24 * 60 * 60 * 1000);
    sessionsSheet.appendRow([token, String(userId).trim(), expiresAt]);
    SpreadsheetApp.flush();
    return token;
}

function validateSession(token) {
    if (!token) return null;
    try {
        const ss = getSpreadsheet();
        const sessionsSheet = ss.getSheetByName(SHEET_NAMES.SESSIONS);
        const session = findRowByColumn(sessionsSheet, 0, token);
        if (!session) return null;
        const expiresAt = new Date(session.data[2]);
        if (new Date() > expiresAt) {
            sessionsSheet.deleteRow(session.row);
            return null;
        }
        return { userId: String(session.data[1]).trim() };
    } catch (e) {
        Logger.log('セッション検証エラー: ' + e.message);
        return null;
    }
}

function getCurrentUser(token) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。再ログインしてください。' };
    const ss = getSpreadsheet();
    const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
    const user = findRowByColumn(usersSheet, 0, session.userId);
    if (!user) return { success: false, message: 'ユーザーが見つかりません。' };

    var rawPhone = stripLeadingQuote_(String(user.data[1] || ''));
    var rawPostal = stripLeadingQuote_(String(user.data[6] || ''));

    return {
        success: true,
        user: {
            id: String(user.data[0]).trim(),
            phone: rawPhone,
            name: user.data[2],
            email: user.data[3],
            createdAt: formatDisplayDateTime(user.data[4]),
            postalCode: rawPostal,
            address: user.data[7] || '',
            memo: user.data[8] || ''
        }
    };
}

// =====================================================
// パスワード認証
// =====================================================

function hashPassword(password) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password, Utilities.Charset.UTF_8);
    return bytes.map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
}

function checkEmailExists(email) {
    if (!email || !isValidEmail(email)) {
        return { success: false, message: 'メールアドレスの形式が正しくありません。' };
    }
    try {
        const ss = getSpreadsheet();
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const user = findRowByColumn(usersSheet, 3, email);
        if (!user) return { success: true, exists: false };
        const hasPassword = user.data[5] && String(user.data[5]).length > 0;
        return { success: true, exists: true, hasPassword: !!hasPassword };
    } catch (e) {
        Logger.log('メール確認エラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。' };
    }
}

function loginWithPassword(email, password) {
    try {
        if (!email || !password) return { success: false, message: 'メールアドレスとパスワードを入力してください。' };
        const ss = getSpreadsheet();
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const user = findRowByColumn(usersSheet, 3, email);
        if (!user) return { success: false, message: 'メールアドレスまたはパスワードが正しくありません。' };
        const storedHash = String(user.data[5] || '');
        if (!storedHash) return { success: false, message: 'パスワードが設定されていません。認証コードでログインしてください。' };
        if (storedHash !== hashPassword(password)) return { success: false, message: 'メールアドレスまたはパスワードが正しくありません。' };
        const userId = String(user.data[0]);
        const token = createSession(userId);
        logAction('LOGIN_PASSWORD', { userId: userId, email: email });
        return { success: true, token: token, userId: userId, message: 'ログインしました。' };
    } catch (e) {
        Logger.log('パスワードログインエラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。' };
    }
}

// =====================================================
// パスワードリセット（OTPで認証後にパスワード再設定）
// =====================================================

/**
 * パスワードリセット用OTP送信
 * 既存ユーザーのみ対象。OTP送信成功後、クライアントでリセット画面を表示する。
 */
function sendPasswordResetOTP(email) {
    if (!email || !isValidEmail(email)) {
        return { success: false, message: 'メールアドレスの形式が正しくありません。' };
    }
    try {
        const ss = getSpreadsheet();
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const user = findRowByColumn(usersSheet, 3, email);
        if (!user) {
            // セキュリティ上、存在しないメールでも同じメッセージを返す
            return { success: true, message: '登録済みのメールアドレスの場合、認証コードを送信しました。' };
        }
        // 既存のsendOTPを再利用
        var result = sendOTP(email);
        if (result.success) {
            return { success: true, message: '認証コードを送信しました。メールをご確認ください。' };
        }
        return result;
    } catch (e) {
        Logger.log('パスワードリセットOTP送信エラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。' };
    }
}

/**
 * パスワードリセット実行（OTP認証 → 新パスワード設定）
 */
function resetPasswordWithOTP(email, code, newPassword) {
    try {
        if (!newPassword || newPassword.length < 8) {
            return { success: false, message: 'パスワードは8文字以上で入力してください。' };
        }

        // OTP検証（verifyOTPの処理を手動で行う）
        const ss = getSpreadsheet();
        const otpSheet = ss.getSheetByName(SHEET_NAMES.OTP);
        const otpRow = findRowByColumn(otpSheet, 0, email);
        if (!otpRow) return { success: false, message: '認証コードが見つかりません。再送してください。' };

        const storedCode = String(otpRow.data[1]).padStart(OTP_CONFIG.CODE_LENGTH, '0');
        const expiresAt = new Date(otpRow.data[2]);
        const attempts = Number(otpRow.data[3]) || 0;

        if (attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
            otpSheet.deleteRow(otpRow.row);
            return { success: false, message: '試行回数が上限に達しました。再度コードを送信してください。' };
        }
        if (new Date() > expiresAt) {
            otpSheet.deleteRow(otpRow.row);
            return { success: false, message: '認証コードの有効期限が切れました。再送してください。' };
        }
        if (storedCode !== String(code).trim()) {
            otpSheet.getRange(otpRow.row, 4).setValue(attempts + 1);
            return { success: false, message: '認証コードが一致しません。残り' + (OTP_CONFIG.MAX_ATTEMPTS - attempts - 1) + '回' };
        }

        // OTP削除
        otpSheet.deleteRow(otpRow.row);

        // ユーザー検索
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const user = findRowByColumn(usersSheet, 3, email);
        if (!user) return { success: false, message: 'ユーザーが見つかりません。' };

        // パスワード更新
        usersSheet.getRange(user.row, 6).setValue(hashPassword(newPassword));
        SpreadsheetApp.flush();

        logAction('PASSWORD_RESET', { email: email }, user.data[0]);

        return { success: true, message: 'パスワードをリセットしました。新しいパスワードでログインしてください。' };
    } catch (e) {
        Logger.log('パスワードリセットエラー: ' + e.message);
        return { success: false, message: 'エラーが発生しました。' };
    }
}

function createOTPEmailHtml(code) {
    return '<div style="font-family:\'Helvetica Neue\',Arial,sans-serif;max-width:480px;margin:0 auto;padding:20px;">'
        + '<div style="background:linear-gradient(135deg,#4A90D9,#357ABD);padding:24px;border-radius:12px 12px 0 0;text-align:center;">'
        + '<h1 style="color:white;margin:0;font-size:20px;">🐾 トリミング予約</h1>'
        + '<p style="color:rgba(255,255,255,0.9);margin:8px 0 0;font-size:14px;">認証コードのお知らせ</p></div>'
        + '<div style="background:white;padding:32px 24px;border:1px solid #e0e0e0;border-top:none;">'
        + '<p style="color:#333;font-size:14px;line-height:1.6;">以下の認証コードを入力してください。</p>'
        + '<div style="background:#F8F6F3;border:2px dashed #4A90D9;border-radius:8px;padding:20px;text-align:center;margin:24px 0;">'
        + '<span style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#333;">' + code + '</span></div>'
        + '<p style="color:#888;font-size:12px;line-height:1.5;">※ このコードは' + OTP_CONFIG.EXPIRE_MINUTES + '分間有効です。<br>※ 心当たりのない場合は、このメールを無視してください。</p></div>'
        + '<div style="background:#f5f5f5;padding:16px;border-radius:0 0 12px 12px;text-align:center;">'
        + '<p style="color:#999;font-size:11px;margin:0;">このメールは自動送信されています。</p></div></div>';
}
// ---- main.js ----
// =====================================================
// トリミング予約システム - エントリポイント
// =====================================================

/**
 * Webアプリのメインエントリポイント
 * URLパラメータ ?page=admin で管理画面を表示
 */
function doGet(e) {
    const page = (e && e.parameter && e.parameter.page) || 'customer';

    if (page === 'admin') {
        return HtmlService.createTemplateFromFile('html/admin')
            .evaluate()
            .setTitle('トリミング予約管理')
            .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
            .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }

    return HtmlService.createTemplateFromFile('html/index')
        .evaluate()
        .setTitle('トリミング予約')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * HTMLテンプレートのインクルード関数
 * テンプレートHTMLから include('html/style_css') のように呼び出して使用
 */
function include(filename) {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// =====================================================
// 初期セットアップ
// =====================================================

/**
 * 初期セットアップ：スプレッドシートとシートを自動作成
 * GASエディタから1回だけ手動実行する
 */
function setupInitialSpreadsheet() {
    // 新規スプレッドシート作成
    const ss = SpreadsheetApp.create('トリミング予約管理データ');
    const ssId = ss.getId();

    // スクリプトプロパティに保存
    PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ssId);

    // --- ユーザーシート ---
    const usersSheet = ss.getSheets()[0];
    usersSheet.setName(SHEET_NAMES.USERS);
    usersSheet.getRange(1, 1, 1, 9).setValues([[
        'ID', '電話番号', '氏名', 'メールアドレス', '登録日時',
        'パスワードハッシュ', '郵便番号', '住所', '備考'
    ]]);
    usersSheet.getRange(1, 1, 1, 9).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    usersSheet.getRange('B:B').setNumberFormat('@'); // 電話番号テキスト
    usersSheet.getRange('G:G').setNumberFormat('@'); // 郵便番号テキスト
    usersSheet.setFrozenRows(1);

    // --- ペットシート ---
    const petsSheet = ss.insertSheet(SHEET_NAMES.PETS);
    petsSheet.getRange(1, 1, 1, 7).setValues([['ID', 'ユーザーID', '種別', '犬種・サイズ', 'ペット名', '備考', '登録日時']]);
    petsSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    petsSheet.setFrozenRows(1);

    // --- 予約枠シート ---
    const slotsSheet = ss.insertSheet(SHEET_NAMES.SLOTS);
    slotsSheet.getRange(1, 1, 1, 7).setValues([['ID', '日付', '時間', '一般枠数', '隠し枠数', '公開フラグ', '作成日時']]);
    slotsSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    slotsSheet.setFrozenRows(1);

    // --- 予約シート ---
    const reservationsSheet = ss.insertSheet(SHEET_NAMES.RESERVATIONS);
    reservationsSheet.getRange(1, 1, 1, 12).setValues([[
        'ID', 'ユーザーID', 'ペットID', '枠ID', 'メニュー',
        'ステータス', '初回フラグ', 'ワクチン', 'ノミダニ',
        '備考', '登録日時', '更新日時'
    ]]);
    reservationsSheet.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    reservationsSheet.setFrozenRows(1);

    // --- セッションシート ---
    const sessionsSheet = ss.insertSheet(SHEET_NAMES.SESSIONS);
    sessionsSheet.getRange(1, 1, 1, 3).setValues([['トークン', 'ユーザーID', '有効期限']]);
    sessionsSheet.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    sessionsSheet.setFrozenRows(1);

    // --- OTPシート ---
    const otpSheet = ss.insertSheet(SHEET_NAMES.OTP);
    otpSheet.getRange(1, 1, 1, 4).setValues([['メールアドレス', '認証コード', '有効期限', '試行回数']]);
    otpSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    otpSheet.setFrozenRows(1);

    // --- 設定シート ---
    const settingsSheet = ss.insertSheet(SHEET_NAMES.SETTINGS);
    settingsSheet.getRange(1, 1, 1, 2).setValues([['設定キー', '設定値']]);
    settingsSheet.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    settingsSheet.setFrozenRows(1);
    // デフォルト設定を追加
    settingsSheet.appendRow(['slot_publish_day', SLOT_PUBLISH.DAY_OF_MONTH]);
    settingsSheet.appendRow(['slot_publish_hour', SLOT_PUBLISH.HOUR]);
    settingsSheet.appendRow(['early_access_minutes', SLOT_PUBLISH.EARLY_ACCESS_MINUTES]);
    settingsSheet.appendRow(['cancel_deadline_hour', CANCEL_POLICY.DEADLINE_HOUR]);

    // --- 操作ログシート ---
    const logsSheet = ss.insertSheet(SHEET_NAMES.LOGS);
    logsSheet.getRange(1, 1, 1, 4).setValues([['日時', 'ユーザーID', 'アクション', '詳細']]);
    logsSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#4A90D9').setFontColor('#FFFFFF');
    logsSheet.setFrozenRows(1);

    Logger.log('セットアップ完了！スプレッドシートID: ' + ssId);
    Logger.log('スプレッドシートURL: ' + ss.getUrl());

    logAction('SETUP', 'システム初期セットアップ完了');

    return {
        spreadsheetId: ssId,
        spreadsheetUrl: ss.getUrl()
    };
}

/**
 * 管理者メールアドレスを設定
 */
function setAdminEmail(email) {
    PropertiesService.getScriptProperties().setProperty('ADMIN_EMAIL', email);
    Logger.log('管理者メール設定完了: ' + email);
}
// ---- notifications.js ----
// =====================================================
// トリミング予約システム - 通知処理
// =====================================================

/**
 * 予約リクエスト受付通知（管理者へ）
 */
function notifyReservationRequested(userInfo, petInfo, slotInfo, menu) {
    try {
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (!adminEmail) return;

        const petLabel = petInfo ? (petInfo.name + '（' + (petInfo.species === 'dog' ? '犬' : '猫') + '）') : '不明';

        MailApp.sendEmail({
            to: adminEmail,
            subject: '【承認待ち】トリミング予約リクエスト - ' + (userInfo ? userInfo.name : '不明') + '様',
            htmlBody: createNotificationHtml({
                title: '🐾 新規予約リクエスト',
                subtitle: '承認が必要な予約リクエストがあります',
                color: '#FF8C42',
                fields: [
                    { label: 'お客様', value: userInfo ? userInfo.name + '様' : '不明' },
                    { label: '電話番号', value: userInfo ? userInfo.phone : '-' },
                    { label: 'メール', value: userInfo ? userInfo.email : '-' },
                    { label: 'ペット', value: petLabel },
                    { label: '日時', value: slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-' },
                    { label: 'メニュー', value: menu ? menu.name : '-' }
                ],
                footer: '管理画面から承認/却下の操作を行ってください。'
            })
        });
    } catch (e) {
        Logger.log('通知送信エラー（リクエスト受付）: ' + e.message);
    }
}

/**
 * 予約確定通知（顧客へ + 管理者へ）
 */
function notifyReservationConfirmed(userInfo, petInfo, slotInfo, menu) {
    try {
        // 顧客へ
        if (userInfo && userInfo.email) {
            MailApp.sendEmail({
                to: userInfo.email,
                subject: '【予約確定】トリミング予約完了のお知らせ',
                htmlBody: createNotificationHtml({
                    title: '🐾 トリミング予約確定',
                    subtitle: 'ご予約が確定しました',
                    color: '#4A90D9',
                    fields: [
                        { label: 'お名前', value: userInfo.name + '様' },
                        { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                        { label: '日時', value: slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-' },
                        { label: 'メニュー', value: menu ? menu.name : '-' },
                        { label: '料金目安', value: menu ? menu.priceRange : '-' }
                    ],
                    footer: 'キャンセルは前日' + CANCEL_POLICY.DEADLINE_HOUR + '時までWebからお手続きいただけます。\nそれ以降はお電話にてご連絡ください。'
                })
            });
        }

        // 管理者へ
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (adminEmail) {
            MailApp.sendEmail({
                to: adminEmail,
                subject: '【予約確定】' + (userInfo ? userInfo.name : '不明') + '様 - トリミング',
                body: '予約が確定しました。\n\n'
                    + 'お客様: ' + (userInfo ? userInfo.name : '不明') + '様\n'
                    + 'ペット: ' + (petInfo ? petInfo.name : '-') + '\n'
                    + '日時: ' + (slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-') + '\n'
                    + 'メニュー: ' + (menu ? menu.name : '-')
            });
        }
    } catch (e) {
        Logger.log('通知送信エラー（予約確定）: ' + e.message);
    }
}

/**
 * 承認通知（顧客へ）
 */
function notifyApproved(userInfo, petInfo, slotInfo, menu) {
    try {
        if (!userInfo || !userInfo.email) return;

        MailApp.sendEmail({
            to: userInfo.email,
            subject: '【承認されました】トリミング予約確定のお知らせ',
            htmlBody: createNotificationHtml({
                title: '🐾 予約が承認されました',
                subtitle: 'スタッフがご予約を承認しました',
                color: '#27AE60',
                fields: [
                    { label: 'お名前', value: userInfo.name + '様' },
                    { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                    { label: '日時', value: slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-' },
                    { label: 'メニュー', value: menu ? menu.name : '-' },
                    { label: '料金目安', value: menu ? menu.priceRange : '-' }
                ],
                footer: 'ご来店をお待ちしております。'
            })
        });
    } catch (e) {
        Logger.log('通知送信エラー（承認）: ' + e.message);
    }
}

/**
 * 却下通知（顧客へ）
 */
function notifyRejected(userInfo, petInfo, slotInfo, menu) {
    try {
        if (!userInfo || !userInfo.email) return;

        MailApp.sendEmail({
            to: userInfo.email,
            subject: '【予約不可】トリミング予約について',
            htmlBody: createNotificationHtml({
                title: '🐾 予約リクエストについて',
                subtitle: '恐れ入りますが、今回のご予約はお受けできません',
                color: '#E74C3C',
                fields: [
                    { label: 'お名前', value: userInfo.name + '様' },
                    { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                    { label: '希望日時', value: slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-' },
                    { label: 'メニュー', value: menu ? menu.name : '-' }
                ],
                footer: '別の日時でのご予約をご検討ください。\nご不明な点はお電話にてお問い合わせください。'
            })
        });
    } catch (e) {
        Logger.log('通知送信エラー（却下）: ' + e.message);
    }
}

/**
 * スタッフによるキャンセル通知（顧客へ）
 */
function notifyCancelledByStaff(userInfo, petInfo, slotInfo, menu) {
    try {
        if (!userInfo || !userInfo.email) return;

        MailApp.sendEmail({
            to: userInfo.email,
            subject: '【予約取消】トリミング予約キャンセルのお知らせ',
            htmlBody: createNotificationHtml({
                title: '🐾 予約キャンセルのお知らせ',
                subtitle: '誠に恐れ入りますが、以下の予約がキャンセルとなりました',
                color: '#E74C3C',
                fields: [
                    { label: 'お名前', value: userInfo.name + '様' },
                    { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                    { label: '日時', value: slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-' },
                    { label: 'メニュー', value: menu ? menu.name : '-' }
                ],
                footer: '再予約をご希望の場合は、改めてご予約ください。\nご不明な点はお電話にてお問い合わせください。'
            })
        });
    } catch (e) {
        Logger.log('通知送信エラー（スタッフキャンセル）: ' + e.message);
    }
}

/**
 * ユーザーキャンセル通知（管理者へ）
 */
function notifyCancelledByUser(userInfo, petInfo, slotInfo, menu) {
    try {
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (!adminEmail) return;

        MailApp.sendEmail({
            to: adminEmail,
            subject: '【キャンセル】' + (userInfo ? userInfo.name : '不明') + '様 - トリミング',
            body: 'お客様がキャンセルしました。\n\n'
                + 'お客様: ' + (userInfo ? userInfo.name : '不明') + '様\n'
                + 'ペット: ' + (petInfo ? petInfo.name : '-') + '\n'
                + '日時: ' + (slotInfo ? slotInfo.dateFormatted + ' ' + slotInfo.time : '-') + '\n'
                + 'メニュー: ' + (menu ? menu.name : '-')
        });
    } catch (e) {
        Logger.log('通知送信エラー（ユーザーキャンセル）: ' + e.message);
    }
}

/**
 * 前日リマインド（顧客へ）
 */
function sendReminderForDate(targetDate) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);

    const slotsData = slotsSheet.getDataRange().getValues();
    const reservationsData = reservationsSheet.getDataRange().getValues();

    // 対象日の枠IDを収集
    const slotMap = {};
    for (let i = 1; i < slotsData.length; i++) {
        if (isSameDay(new Date(slotsData[i][1]), targetDate)) {
            slotMap[String(slotsData[i][0])] = {
                date: formatDateJP(new Date(slotsData[i][1])),
                time: slotsData[i][2]
            };
        }
    }

    // 確定済み予約にリマインド送信
    let sentCount = 0;
    for (let i = 1; i < reservationsData.length; i++) {
        const slotId = String(reservationsData[i][3]);
        if (!slotMap[slotId]) continue;
        if (reservationsData[i][5] !== RESERVATION_STATUS.CONFIRMED) continue;

        const userInfo = getUserById(reservationsData[i][1]);
        const petInfo = getPetById(reservationsData[i][2]);
        const menu = TRIMMING_MENUS.find(m => m.id === reservationsData[i][4]);
        const slotInfo = slotMap[slotId];

        if (userInfo && userInfo.email) {
            try {
                MailApp.sendEmail({
                    to: userInfo.email,
                    subject: '【リマインド】明日のトリミング予約',
                    htmlBody: createNotificationHtml({
                        title: '🐾 明日のご予約リマインド',
                        subtitle: '明日のトリミング予約をお忘れなく',
                        color: '#4A90D9',
                        fields: [
                            { label: 'お名前', value: userInfo.name + '様' },
                            { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                            { label: '日時', value: slotInfo.date + ' ' + slotInfo.time },
                            { label: 'メニュー', value: menu ? menu.name : '-' }
                        ],
                        footer: 'ご来店をお待ちしております。\nキャンセルの場合はお電話にてご連絡ください。'
                    })
                });
                sentCount++;
            } catch (e) {
                Logger.log('リマインド送信エラー: ' + e.message);
            }
        }
    }

    logAction('REMINDERS_SENT', { date: formatDateISO(targetDate), count: sentCount });
    return sentCount;
}

/**
 * 予約日時変更通知（顧客・管理者へ）
 */
function notifyReservationChanged(userInfo, petInfo, oldSlotInfo, newSlotInfo, menu) {
    try {
        // 顧客へ
        if (userInfo && userInfo.email) {
            MailApp.sendEmail({
                to: userInfo.email,
                subject: '【変更完了】トリミング予約日時変更のお知らせ',
                htmlBody: createNotificationHtml({
                    title: '🐾 予約日時が変更されました',
                    subtitle: 'ご予約の日時が変更になりました',
                    color: '#4A90D9',
                    fields: [
                        { label: 'お名前', value: userInfo.name + '様' },
                        { label: 'ペット', value: petInfo ? petInfo.name : '-' },
                        { label: '変更前', value: oldSlotInfo ? oldSlotInfo.dateFormatted + ' ' + oldSlotInfo.time : '-' },
                        { label: '変更後', value: newSlotInfo ? newSlotInfo.dateFormatted + ' ' + newSlotInfo.time : '-' },
                        { label: 'メニュー', value: menu ? menu.name : '-' }
                    ],
                    footer: 'ご来店をお待ちしております。\nキャンセルは前日' + CANCEL_POLICY.DEADLINE_HOUR + '時までWebからお手続きいただけます。'
                })
            });
        }

        // 管理者へ
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (adminEmail) {
            MailApp.sendEmail({
                to: adminEmail,
                subject: '【変更】' + (userInfo ? userInfo.name : '不明') + '様 - 予約日時変更',
                body: '予約日時が変更されました。\n\n'
                    + 'お客様: ' + (userInfo ? userInfo.name : '不明') + '様\n'
                    + 'ペット: ' + (petInfo ? petInfo.name : '-') + '\n'
                    + '変更前: ' + (oldSlotInfo ? oldSlotInfo.dateFormatted + ' ' + oldSlotInfo.time : '-') + '\n'
                    + '変更後: ' + (newSlotInfo ? newSlotInfo.dateFormatted + ' ' + newSlotInfo.time : '-') + '\n'
                    + 'メニュー: ' + (menu ? menu.name : '-')
            });
        }
    } catch (e) {
        Logger.log('通知送信エラー（変更）: ' + e.message);
    }
}

/**
 * 通知メールの共通HTMLテンプレート
 */
function createNotificationHtml(options) {
    const fieldsHtml = options.fields.map(f => `
    <tr>
      <td style="padding: 8px 12px; font-weight: bold; color: #555; min-width: 80px; border-bottom: 1px solid #f0f0f0;">${f.label}</td>
      <td style="padding: 8px 12px; color: #333; border-bottom: 1px solid #f0f0f0;">${f.value}</td>
    </tr>
  `).join('');

    const footerLines = (options.footer || '').split('\n').map(line => `<p style="margin: 4px 0;">${line}</p>`).join('');

    return `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, ${options.color}, ${adjustColor(options.color, -20)}); padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 20px;">${options.title}</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0; font-size: 14px;">${options.subtitle}</p>
      </div>
      <div style="background: white; padding: 24px; border: 1px solid #e0e0e0; border-top: none;">
        <table style="width: 100%; border-collapse: collapse;">
          ${fieldsHtml}
        </table>
      </div>
      <div style="background: #f8f8f8; padding: 16px 24px; border-radius: 0 0 12px 12px; border: 1px solid #e0e0e0; border-top: none;">
        <div style="color: #666; font-size: 12px; line-height: 1.6;">${footerLines}</div>
      </div>
    </div>
  `;
}

/**
 * 色を暗く/明るく調整
 */
function adjustColor(hex, amount) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amount));
    const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
    return '#' + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
}
// ---- pets.js ----
// =====================================================
// トリミング予約システム - ペット管理
// =====================================================

/**
 * ユーザーのペット一覧を取得
 */
function getPetsByUser(token) {
    try {
        const session = validateSession(token);
        if (!session) return { success: false, message: 'セッションが無効です。' };

        var userId = String(session.userId).trim();

        const ss = getSpreadsheet();
        const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);

        if (!petsSheet) {
            return { success: false, message: 'ペットシートが見つかりません。' };
        }

        // 全データを取得してデバッグ
        var data = petsSheet.getDataRange().getValues();
        var pets = [];

        for (var i = 1; i < data.length; i++) {
            var rowUserId = stripLeadingQuote_(String(data[i][1]).trim());
            if (rowUserId === userId) {
                pets.push({
                    id: String(data[i][0]),
                    userId: rowUserId,
                    species: String(data[i][2] || ''),
                    breedOrSize: String(data[i][3] || ''),
                    name: String(data[i][4] || ''),
                    notes: String(data[i][5] || ''),
                    createdAt: formatDisplayDateTime(data[i][6])
                });
            }
        }

        // デバッグ用：一致しない場合にログを出力
        if (pets.length === 0 && data.length > 1) {
            var sampleRowUserId = String(data[1][1]).trim();
            Logger.log('[getPetsByUser] ペットが0件。検索userId="' + userId + '" (type=' + typeof session.userId + '), シート1行目B列="' + sampleRowUserId + '" (type=' + typeof data[1][1] + ')');
        }

        return { success: true, pets: pets };

    } catch (e) {
        Logger.log('getPetsByUser error: ' + e.message + ' stack: ' + e.stack);
        return { success: false, message: 'ペット情報の読み込みに失敗しました: ' + e.message };
    }
}

/**
 * ペットを新規登録
 */
function createPet(token, petData) {
    try {
        const session = validateSession(token);
        if (!session) return { success: false, message: 'セッションが無効です。' };

        if (!petData.name || !petData.name.trim()) {
            return { success: false, message: 'ペットの名前を入力してください。' };
        }
        if (!petData.species || (petData.species !== SPECIES.DOG && petData.species !== SPECIES.CAT)) {
            return { success: false, message: 'ペットの種別を選択してください。' };
        }

        var userId = String(session.userId).trim();

        const ss = getSpreadsheet();
        const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);

        const petId = generateId();

        petsSheet.appendRow([
            petId,
            userId,
            petData.species,
            petData.breedOrSize || '',
            petData.name.trim(),
            petData.notes || '',
            new Date()
        ]);
        SpreadsheetApp.flush();

        logAction('PET_CREATED', { petId: petId, name: petData.name, species: petData.species }, userId);

        return {
            success: true,
            pet: {
                id: petId,
                userId: userId,
                species: petData.species,
                breedOrSize: petData.breedOrSize || '',
                name: petData.name.trim(),
                notes: petData.notes || ''
            },
            message: petData.name + 'を登録しました。'
        };
    } catch (e) {
        Logger.log('createPet error: ' + e.message);
        return { success: false, message: 'ペット登録に失敗しました: ' + e.message };
    }
}

/**
 * ペット情報を更新
 */
function updatePet(token, petId, petData) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const ss = getSpreadsheet();
    const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);

    const pet = findRowByColumn(petsSheet, 0, petId);
    if (!pet) return { success: false, message: 'ペットが見つかりません。' };

    if (String(pet.data[1]).trim() !== String(session.userId).trim()) {
        return { success: false, message: '権限がありません。' };
    }

    if (petData.species) petsSheet.getRange(pet.row, 3).setValue(petData.species);
    if (petData.breedOrSize !== undefined) petsSheet.getRange(pet.row, 4).setValue(petData.breedOrSize);
    if (petData.name) petsSheet.getRange(pet.row, 5).setValue(petData.name.trim());
    if (petData.notes !== undefined) petsSheet.getRange(pet.row, 6).setValue(petData.notes);

    logAction('PET_UPDATED', { petId: petId }, String(session.userId));

    return { success: true, message: 'ペット情報を更新しました。' };
}

/**
 * ペットIDからペット情報を取得
 */
function getPetById(petId) {
    const ss = getSpreadsheet();
    const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);
    const pet = findRowByColumn(petsSheet, 0, petId);

    if (!pet) return null;

    return {
        id: String(pet.data[0]),
        userId: String(pet.data[1]),
        species: String(pet.data[2] || ''),
        breedOrSize: String(pet.data[3] || ''),
        name: String(pet.data[4] || ''),
        notes: String(pet.data[5] || '')
    };
}
// ---- reservations.js ----
// =====================================================
// トリミング予約システム - 予約管理
// =====================================================

function demoFutureSlot(row) {
    const day = new Date(row[1]);
    const time = String(row[2]).split(':').map(Number);
    day.setHours(time[0], time[1], 0, 0);
    return day.getTime() > Date.now();
}

function createReservation(token, data) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) {
        return { success: false, message: '処理が競合しています。もう一度お試しください。' };
    }

    try {
        const ss = getSpreadsheet();
        const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
        const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
        const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);

        const pet = findRowByColumn(petsSheet, 0, data.petId);
        if (!pet) return { success: false, message: 'ペットが見つかりません。' };
        if (String(pet.data[1]) !== String(session.userId)) return { success: false, message: '権限がありません。' };

        const slot = findRowByColumn(slotsSheet, 0, data.slotId);
        if (slot && !demoFutureSlot(slot.data)) return {success:false, message:'開始時刻を過ぎています。別の枠を選んでください。'};
        if (!slot) return { success: false, message: '予約枠が見つかりません。' };
        if (!slot.data[5]) return { success: false, message: 'この予約枠は現在公開されていません。' };

        const reservationsData = reservationsSheet.getDataRange().getValues();
        let bookedCount = 0;
        for (let i = 1; i < reservationsData.length; i++) {
            if (String(reservationsData[i][3]) === String(data.slotId) &&
                reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_USER &&
                reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_STAFF &&
                reservationsData[i][5] !== RESERVATION_STATUS.REJECTED) {
                bookedCount++;
            }
        }
        const capacity = Number(slot.data[3]) + Number(slot.data[4]);
        if (bookedCount >= capacity) return { success: false, message: 'この枠は満席です。' };

        const menu = TRIMMING_MENUS.find(m => m.id === data.menuId);
        if (!menu) return { success: false, message: 'メニューが見つかりません。' };

        const petSpecies = pet.data[2];
        const repeater = isRepeater(session.userId);
        const isFirstVisit = !repeater;
        const isCat = petSpecies === SPECIES.CAT;
        let status = (isFirstVisit || isCat) ? RESERVATION_STATUS.REQUESTED : RESERVATION_STATUS.CONFIRMED;

        const reservationId = generateId();
        const now = new Date();
        reservationsSheet.appendRow([
            reservationId, session.userId, data.petId, data.slotId, data.menuId,
            status, isFirstVisit,
            data.checklistVaccine || false, data.checklistFleatick || false,
            data.notes || '', now, now
        ]);

        logAction('RESERVATION_CREATED', { reservationId: reservationId, status: status, isFirstVisit: isFirstVisit, isCat: isCat, menuId: data.menuId }, session.userId);

        const slotInfo = getSlotById(data.slotId);
        const userInfo = getUserById(session.userId);
        const petInfo = getPetById(data.petId);

        if (status === RESERVATION_STATUS.CONFIRMED) {
            notifyReservationConfirmed(userInfo, petInfo, slotInfo, menu);
        } else {
            notifyReservationRequested(userInfo, petInfo, slotInfo, menu);
        }

        return {
            success: true,
            reservation: {
                id: reservationId, status: status, statusLabel: STATUS_LABELS[status],
                date: slotInfo ? slotInfo.dateFormatted : '', time: slotInfo ? slotInfo.time : '',
                menuName: menu.name, petName: pet.data[4], isFirstVisit: isFirstVisit
            },
            message: status === RESERVATION_STATUS.CONFIRMED ? '予約が確定しました！' : '予約リクエストを送信しました。スタッフの承認をお待ちください。'
        };
    } finally { lock.releaseLock(); }
}

function updateReservationStatus(reservationId, newStatus) {
    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const reservation = findRowByColumn(reservationsSheet, 0, reservationId);
    if (!reservation) return { success: false, message: '予約が見つかりません。' };

    const oldStatus = reservation.data[5];
    const S = RESERVATION_STATUS;
    if (![S.REQUESTED,S.CONFIRMED].includes(oldStatus) || ([S.CONFIRMED,S.REJECTED].includes(newStatus) && oldStatus !== S.REQUESTED)) return {success:false,message:'処理済みです。予約一覧を更新してください。'};
    reservationsSheet.getRange(reservation.row, 6).setValue(newStatus);
    reservationsSheet.getRange(reservation.row, 12).setValue(new Date());

    logAction('STATUS_CHANGED', { reservationId: reservationId, from: oldStatus, to: newStatus });

    const userInfo = getUserById(reservation.data[1]);
    const petInfo = getPetById(reservation.data[2]);
    const slotInfo = getSlotById(reservation.data[3]);
    const menu = TRIMMING_MENUS.find(m => m.id === reservation.data[4]);

    if (newStatus === RESERVATION_STATUS.CONFIRMED && oldStatus === RESERVATION_STATUS.REQUESTED) {
        notifyApproved(userInfo, petInfo, slotInfo, menu);
    } else if (newStatus === RESERVATION_STATUS.REJECTED) {
        notifyRejected(userInfo, petInfo, slotInfo, menu);
    } else if (newStatus === RESERVATION_STATUS.CANCELED_BY_STAFF) {
        notifyCancelledByStaff(userInfo, petInfo, slotInfo, menu);
    }
    return { success: true, message: STATUS_LABELS[newStatus] + 'に更新しました。' };
}

function cancelReservation(token, reservationId) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const reservation = findRowByColumn(reservationsSheet, 0, reservationId);
    if (!reservation) return { success: false, message: '予約が見つかりません。' };
    if (String(reservation.data[1]) !== String(session.userId)) return { success: false, message: '権限がありません。' };

    const currentStatus = reservation.data[5];
    if (currentStatus !== RESERVATION_STATUS.CONFIRMED && currentStatus !== RESERVATION_STATUS.REQUESTED) {
        return { success: false, message: 'この予約はキャンセルできません。' };
    }

    const slotInfo = getSlotById(reservation.data[3]);
    if (slotInfo && currentStatus === RESERVATION_STATUS.CONFIRMED) {
        const slotDate = new Date(slotInfo.date);
        const deadline = new Date(slotDate);
        deadline.setDate(deadline.getDate() - 1);
        deadline.setHours(CANCEL_POLICY.DEADLINE_HOUR, 0, 0, 0);
        if (new Date() > deadline) {
            return { success: false, message: '前日' + CANCEL_POLICY.DEADLINE_HOUR + '時以降のキャンセルはお電話にてお願いいたします。' };
        }
    }

    reservationsSheet.getRange(reservation.row, 6).setValue(RESERVATION_STATUS.CANCELED_BY_USER);
    reservationsSheet.getRange(reservation.row, 12).setValue(new Date());
    logAction('CANCELED_BY_USER', { reservationId: reservationId }, session.userId);

    const userInfo = getUserById(session.userId);
    const petInfo = getPetById(reservation.data[2]);
    const menu = TRIMMING_MENUS.find(m => m.id === reservation.data[4]);
    notifyCancelledByUser(userInfo, petInfo, slotInfo, menu);
    return { success: true, message: '予約をキャンセルしました。' };
}

function getReservationsByUser(token) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const data = reservationsSheet.getDataRange().getValues();
    const reservations = [];

    for (let i = 1; i < data.length; i++) {
        if (String(data[i][1]) !== String(session.userId)) continue;
        const slotInfo = getSlotById(data[i][3]);
        const petInfo = getPetById(data[i][2]);
        const menu = TRIMMING_MENUS.find(m => m.id === data[i][4]);
        reservations.push({
            id: data[i][0],
            petName: petInfo ? petInfo.name : '不明',
            petSpecies: petInfo ? petInfo.species : '',
            date: slotInfo ? slotInfo.dateFormatted : '',
            dateISO: slotInfo ? slotInfo.date : '',
            time: slotInfo ? slotInfo.time : '',
            menuName: menu ? menu.name : data[i][4],
            status: data[i][5],
            statusLabel: STATUS_LABELS[data[i][5]] || data[i][5],
            isFirstVisit: data[i][6],
            createdAt: formatDisplayDateTime(data[i][10])
        });
    }
    reservations.sort((a, b) => {
        if (!a.dateISO || !b.dateISO) return 0;
        return b.dateISO.localeCompare(a.dateISO);
    });
    return { success: true, reservations: reservations };
}

function getReservationsByDate(date) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const slotsData = slotsSheet.getDataRange().getValues();
    const reservationsData = reservationsSheet.getDataRange().getValues();
    const targetDate = new Date(date);

    const slotIds = [];
    for (let i = 1; i < slotsData.length; i++) {
        if (isSameDay(new Date(slotsData[i][1]), targetDate)) slotIds.push(String(slotsData[i][0]));
    }

    const reservations = [];
    for (let i = 1; i < reservationsData.length; i++) {
        if (slotIds.includes(String(reservationsData[i][3]))) {
            const slotInfo = getSlotById(reservationsData[i][3]);
            const userInfo = getUserById(reservationsData[i][1]);
            const petInfo = getPetById(reservationsData[i][2]);
            const menu = TRIMMING_MENUS.find(m => m.id === reservationsData[i][4]);
            reservations.push({
                id: reservationsData[i][0], userName: userInfo ? userInfo.name : '不明',
                userPhone: userInfo ? userInfo.phone : '', userEmail: userInfo ? userInfo.email : '',
                petName: petInfo ? petInfo.name : '不明', petSpecies: petInfo ? petInfo.species : '',
                petBreedOrSize: petInfo ? petInfo.breedOrSize : '', time: slotInfo ? slotInfo.time : '',
                menuName: menu ? menu.name : reservationsData[i][4], status: reservationsData[i][5],
                statusLabel: STATUS_LABELS[reservationsData[i][5]] || reservationsData[i][5],
                isFirstVisit: reservationsData[i][6], checklistVaccine: reservationsData[i][7],
                checklistFleatick: reservationsData[i][8], notes: reservationsData[i][9],
                createdAt: formatDisplayDateTime(reservationsData[i][10])
            });
        }
    }
    reservations.sort((a, b) => a.time.localeCompare(b.time));
    return { success: true, reservations: reservations, date: formatDateJP(targetDate) };
}

function getPendingRequests() {
    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const data = reservationsSheet.getDataRange().getValues();
    const pending = [];
    for (let i = 1; i < data.length; i++) {
        if (data[i][5] !== RESERVATION_STATUS.REQUESTED) continue;
        const slotInfo = getSlotById(data[i][3]);
        const userInfo = getUserById(data[i][1]);
        const petInfo = getPetById(data[i][2]);
        const menu = TRIMMING_MENUS.find(m => m.id === data[i][4]);
        pending.push({
            id: data[i][0], userName: userInfo ? userInfo.name : '不明',
            userPhone: userInfo ? userInfo.phone : '', userEmail: userInfo ? userInfo.email : '',
            petName: petInfo ? petInfo.name : '不明', petSpecies: petInfo ? petInfo.species : '',
            petBreedOrSize: petInfo ? petInfo.breedOrSize : '', date: slotInfo ? slotInfo.dateFormatted : '',
            time: slotInfo ? slotInfo.time : '', menuName: menu ? menu.name : data[i][4],
            isFirstVisit: data[i][6], notes: data[i][9],
            createdAt: formatDisplayDateTime(data[i][10])
        });
    }
    return { success: true, pending: pending };
}

function changeReservation(token, reservationId, newSlotId) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservation = findRowByColumn(reservationsSheet, 0, reservationId);
    if (!reservation) return { success: false, message: '予約が見つかりません。' };
    if (String(reservation.data[1]) !== String(session.userId)) return { success: false, message: '権限がありません。' };

    const currentStatus = reservation.data[5];
    if (currentStatus !== RESERVATION_STATUS.CONFIRMED && currentStatus !== RESERVATION_STATUS.REQUESTED) return { success: false, message: 'この予約は変更できません。' };
    if (String(reservation.data[3]) === String(newSlotId)) return { success: false, message: '現在と同じ日時です。' };

    const currentSlotInfo = getSlotById(reservation.data[3]);
    if (currentSlotInfo && currentStatus === RESERVATION_STATUS.CONFIRMED) {
        const slotDate = new Date(currentSlotInfo.date);
        const deadline = new Date(slotDate);
        deadline.setDate(deadline.getDate() - 1);
        deadline.setHours(CANCEL_POLICY.DEADLINE_HOUR, 0, 0, 0);
        if (new Date() > deadline) return { success: false, message: '前日' + CANCEL_POLICY.DEADLINE_HOUR + '時以降の変更はお電話にてお願いいたします。' };
    }

    const newSlot = findRowByColumn(slotsSheet, 0, newSlotId);
        if (newSlot && !demoFutureSlot(newSlot.data)) return {success:false, message:'開始時刻を過ぎています。別の枠を選んでください。'};
    if (!newSlot) return { success: false, message: '選択した予約枠が見つかりません。' };
    if (!newSlot.data[5]) return { success: false, message: 'この予約枠は現在公開されていません。' };

    const reservationsData = reservationsSheet.getDataRange().getValues();
    let bookedCount = 0;
    for (let i = 1; i < reservationsData.length; i++) {
        if (String(reservationsData[i][3]) === String(newSlotId) &&
            reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_USER &&
            reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_STAFF &&
            reservationsData[i][5] !== RESERVATION_STATUS.REJECTED) bookedCount++;
    }
    if (bookedCount >= Number(newSlot.data[3])) return { success: false, message: 'この枠は満席です。別の日時をお選びください。' };

    reservationsSheet.getRange(reservation.row, 4).setValue(newSlotId);
    reservationsSheet.getRange(reservation.row, 12).setValue(new Date());
    logAction('RESERVATION_CHANGED', { reservationId: reservationId, oldSlotId: reservation.data[3], newSlotId: newSlotId }, session.userId);

    const userInfo = getUserById(session.userId);
    const petInfo = getPetById(reservation.data[2]);
    const newSlotInfoFull = getSlotById(newSlotId);
    const menu = TRIMMING_MENUS.find(m => m.id === reservation.data[4]);
    notifyReservationChanged(userInfo, petInfo, currentSlotInfo, newSlotInfoFull, menu);
    return { success: true, message: '予約日時を変更しました。' };
}

function changeReservationByAdmin(reservationId, newSlotId) {
    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservation = findRowByColumn(reservationsSheet, 0, reservationId);
    if (!reservation) return { success: false, message: '予約が見つかりません。' };
    if (String(reservation.data[3]) === String(newSlotId)) return { success: false, message: '現在と同じ日時です。' };
    const newSlot = findRowByColumn(slotsSheet, 0, newSlotId);
        if (newSlot && !demoFutureSlot(newSlot.data)) return {success:false, message:'開始時刻を過ぎています。別の枠を選んでください。'};
    if (!newSlot) return { success: false, message: '選択した予約枠が見つかりません。' };
    const S = RESERVATION_STATUS;
    if (![S.REQUESTED,S.CONFIRMED].includes(reservation.data[5]) || !newSlot.data[5]) return {success:false,message:'予約または枠の状態が変わりました。'};
    const used = reservationsSheet.getDataRange().getValues().slice(1).filter(r => String(r[3]) === String(newSlotId) && ![S.CANCELED_BY_USER,S.CANCELED_BY_STAFF,S.REJECTED].includes(r[5])).length;
    if (used >= Number(newSlot.data[3]) + Number(newSlot.data[4])) return {success:false,message:'この枠は満席です。'};
    const oldSlotInfo = getSlotById(reservation.data[3]);
    reservationsSheet.getRange(reservation.row, 4).setValue(newSlotId);
    reservationsSheet.getRange(reservation.row, 12).setValue(new Date());
    logAction('RESERVATION_CHANGED_BY_ADMIN', { reservationId: reservationId, oldSlotId: reservation.data[3], newSlotId: newSlotId });
    const userInfo = getUserById(reservation.data[1]);
    const petInfo = getPetById(reservation.data[2]);
    const newSlotInfoFull = getSlotById(newSlotId);
    const menu = TRIMMING_MENUS.find(m => m.id === reservation.data[4]);
    notifyReservationChanged(userInfo, petInfo, oldSlotInfo, newSlotInfoFull, menu);
    return { success: true, message: '予約日時を変更しました。' };
}

function createPhoneReservation(data) {
    const lock = LockService.getScriptLock();
    try { lock.waitLock(10000); } catch (e) { return { success: false, message: '処理が競合しています。' }; }

    try {
        const ss = getSpreadsheet();
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        const petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);
        const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);

        const reservationsData = reservationsSheet.getDataRange().getValues();
        let bookedCount = 0;
        for (let i = 1; i < reservationsData.length; i++) {
            if (String(reservationsData[i][3]) === String(data.slotId) &&
                reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_USER &&
                reservationsData[i][5] !== RESERVATION_STATUS.CANCELED_BY_STAFF &&
                reservationsData[i][5] !== RESERVATION_STATUS.REJECTED) bookedCount++;
        }
        const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
        const slot = findRowByColumn(slotsSheet, 0, data.slotId);
        if (slot && !demoFutureSlot(slot.data)) return {success:false, message:'開始時刻を過ぎています。別の枠を選んでください。'};
        if (!slot) return { success: false, message: '予約枠が見つかりません。' };
        if (!slot.data[5]) return {success:false, message:'非公開の枠です。'};
        const totalCapacity = Number(slot.data[3]) + Number(slot.data[4]);
        if (bookedCount >= totalCapacity) return { success: false, message: 'この枠は満席です。' };

        let userId;
        var normalizedPhone = normalizePhone(data.phone);
        const existingUser = findRowByColumn(usersSheet, 1, normalizedPhone);
        if (existingUser) {
            userId = existingUser.data[0];
        } else {
            userId = generateId();
            usersSheet.appendRow([userId, "'" + normalizedPhone, data.userName || '', data.email || '', new Date(), '', '', '', '']);
        }

        let petId;
        if (data.petId) { petId = data.petId; } else {
            petId = generateId();
            petsSheet.appendRow([petId, userId, data.petSpecies || 'dog', data.petBreedOrSize || '', data.petName || '', '', new Date()]);
        }

        const reservationId = generateId();
        const now = new Date();
        reservationsSheet.appendRow([reservationId, userId, petId, data.slotId, data.menuId || '', RESERVATION_STATUS.CONFIRMED, false, data.checklistVaccine || false, data.checklistFleatick || false, data.notes || '電話予約', now, now]);
        logAction('PHONE_RESERVATION', { reservationId: reservationId, userName: data.userName, phone: data.phone });
        return { success: true, reservationId: reservationId, message: '電話予約を登録しました。' };
    } finally { lock.releaseLock(); }
}

function getMenus(species) {
    if (species) return TRIMMING_MENUS.filter(m => m.species === species);
    return TRIMMING_MENUS;
}
// ---- slots.js ----
// =====================================================
// トリミング予約システム - 予約枠管理
// =====================================================

/**
 * 指定月の空き枠を取得（顧客向け）
 * @param {string} token - セッショントークン
 * @param {number} year - 年
 * @param {number} month - 月（1-12）
 * @returns {Object} { success, slots, isEarlyAccess }
 */
function getAvailableSlots(token, year, month) {
    const session = validateSession(token);
    if (!session) return { success: false, message: 'セッションが無効です。' };

    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);

    // リピーター判定（先行アクセス用）
    const repeater = isRepeater(session.userId);

    // 予約枠データを取得
    const slotsData = slotsSheet.getDataRange().getValues();
    const reservationsData = reservationsSheet.getDataRange().getValues();

    // 対象月の枠をフィルタ
    const slots = [];
    for (let i = 1; i < slotsData.length; i++) {
        const slotDate = new Date(slotsData[i][1]);
        if (slotDate.getFullYear() !== year || (slotDate.getMonth() + 1) !== month) continue;
        if (!slotsData[i][5]) continue; // is_open = false はスキップ

        const slotId = slotsData[i][0];
        const capacityPublic = Number(slotsData[i][3]);

        // この枠の予約済み件数を集計（CANCELED系を除外）
        let bookedCount = 0;
        for (let j = 1; j < reservationsData.length; j++) {
            if (String(reservationsData[j][3]) === String(slotId) &&
                reservationsData[j][5] !== RESERVATION_STATUS.CANCELED_BY_USER &&
                reservationsData[j][5] !== RESERVATION_STATUS.CANCELED_BY_STAFF &&
                reservationsData[j][5] !== RESERVATION_STATUS.REJECTED) {
                bookedCount++;
            }
        }

        const available = demoFutureSlot(slotsData[i]) ? capacityPublic - bookedCount : 0;

        slots.push({
            id: slotId,
            date: formatDateISO(slotDate),
            time: slotsData[i][2],
            available: Math.max(0, available),
            capacity: capacityPublic,
            dateFormatted: formatDateJP(slotDate)
        });
    }

    // 日付・時間でソート
    slots.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.time.localeCompare(b.time);
    });

    return {
        success: true,
        slots: slots,
        isRepeater: repeater,
        year: year,
        month: month
    };
}

/**
 * 翌月分の予約枠を一括生成
 * @param {number} year - 年
 * @param {number} month - 月（1-12）
 */
function generateMonthlySlots(year, month) {
    const lock = LockService.getScriptLock();
    try {
        lock.waitLock(10000);
    } catch (e) {
        Logger.log('ロック取得失敗: ' + e.message);
        return { success: false, message: '処理が競合しています。しばらく経ってからお試しください。' };
    }

    try {
        const ss = getSpreadsheet();
        const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);

        const daysInMonth = getDaysInMonth(year, month);
        let createdCount = 0;

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month - 1, day);
            const dow = date.getDay();

            // 日曜は除外（必要に応じて変更）
            if (dow === 0) continue;

            for (const slot of DEFAULT_SLOTS) {
                const slotId = generateId();
                slotsSheet.appendRow([
                    slotId,
                    date,
                    slot.time,
                    slot.capacityPublic,
                    slot.capacityHidden,
                    false, // is_open は公開タイミングまで非公開
                    new Date()
                ]);
                createdCount++;
            }
        }

        logAction('SLOTS_GENERATED', { year: year, month: month, count: createdCount });
        Logger.log('予約枠生成完了: ' + year + '/' + month + ' (' + createdCount + '枠)');

        return { success: true, message: createdCount + '枠を生成しました。', count: createdCount };

    } finally {
        lock.releaseLock();
    }
}

/**
 * 予約枠を公開する（is_open を true に設定）
 * @param {number} year - 年
 * @param {number} month - 月
 */
function publishMonthlySlots(year, month) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const data = slotsSheet.getDataRange().getValues();

    let updatedCount = 0;
    for (let i = 1; i < data.length; i++) {
        const slotDate = new Date(data[i][1]);
        if (slotDate.getFullYear() === year && (slotDate.getMonth() + 1) === month) {
            slotsSheet.getRange(i + 1, 6).setValue(true); // is_open = true
            updatedCount++;
        }
    }

    logAction('SLOTS_PUBLISHED', { year: year, month: month, count: updatedCount });
    Logger.log('予約枠公開完了: ' + year + '/' + month + ' (' + updatedCount + '枠)');

    return { success: true, message: updatedCount + '枠を公開しました。' };
}

/**
 * 臨時枠を追加（管理者用）
 */
function addExtraSlot(date, time, capacityPublic, capacityHidden, isOpen) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);

    const slotId = generateId();
    slotsSheet.appendRow([
        slotId,
        new Date(date),
        time,
        capacityPublic || 1,
        capacityHidden || 0,
        isOpen !== false,
        new Date()
    ]);

    logAction('SLOT_ADDED', { slotId: slotId, date: date, time: time });

    return { success: true, slotId: slotId, message: '枠を追加しました。' };
}

/**
 * 枠の公開/非公開切り替え
 */
function toggleSlotVisibility(slotId) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);

    const slot = findRowByColumn(slotsSheet, 0, slotId);
    if (!slot) return { success: false, message: '枠が見つかりません。' };

    const currentState = slot.data[5];
    slotsSheet.getRange(slot.row, 6).setValue(!currentState);

    logAction('SLOT_TOGGLED', { slotId: slotId, isOpen: !currentState });

    return { success: true, isOpen: !currentState, message: (!currentState ? '公開' : '非公開') + 'に変更しました。' };
}

/**
 * 臨時休業設定（指定日の全枠を非公開に）
 */
function setClosedDay(date) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const data = slotsSheet.getDataRange().getValues();

    let updatedCount = 0;
    const targetDate = new Date(date + 'T00:00:00');
    if (!Number.isFinite(targetDate.getTime()) || formatDateISO(targetDate) !== date || targetDate < getTodayJST()) {
        return {success:false,message:'本日以降の日付を YYYY-MM-DD 形式で入力してください。'};
    }

    for (let i = 1; i < data.length; i++) {
        if (isSameDay(new Date(data[i][1]), targetDate)) {
            slotsSheet.getRange(i + 1, 6).setValue(false);
            updatedCount++;
        }
    }

    if (!updatedCount) return {success:false,message:'指定日の予約枠がありません。'};
    logAction('CLOSED_DAY', { date: formatDateISO(targetDate), count: updatedCount });

    return { success: true, message: formatDateJP(targetDate) + 'を休業に設定しました（' + updatedCount + '枠停止）。' };
}

/**
 * 予約枠詳細を取得
 */
function getSlotById(slotId) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const slot = findRowByColumn(slotsSheet, 0, slotId);

    if (!slot) return null;

    return {
        id: slot.data[0],
        date: formatDateISO(new Date(slot.data[1])),
        time: slot.data[2],
        capacityPublic: Number(slot.data[3]),
        capacityHidden: Number(slot.data[4]),
        isOpen: slot.data[5],
        dateFormatted: formatDateJP(new Date(slot.data[1]))
    };
}

/**
 * 管理者用：月の全枠を取得（予約状況含む）
 */
function getAllSlotsForMonth(year, month) {
    const ss = getSpreadsheet();
    const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);

    const slotsData = slotsSheet.getDataRange().getValues();
    const reservationsData = reservationsSheet.getDataRange().getValues();

    const slots = [];
    for (let i = 1; i < slotsData.length; i++) {
        const slotDate = new Date(slotsData[i][1]);
        if (slotDate.getFullYear() !== year || (slotDate.getMonth() + 1) !== month) continue;

        const slotId = slotsData[i][0];

        // 予約一覧
        const reservations = [];
        for (let j = 1; j < reservationsData.length; j++) {
            if (String(reservationsData[j][3]) === String(slotId)) {
                reservations.push({
                    id: reservationsData[j][0],
                    userId: reservationsData[j][1],
                    petId: reservationsData[j][2],
                    menu: reservationsData[j][4],
                    status: reservationsData[j][5],
                    isFirstVisit: reservationsData[j][6],
                    createdAt: reservationsData[j][10]
                });
            }
        }

        slots.push({
            id: slotId,
            date: formatDateISO(slotDate),
            time: slotsData[i][2],
            capacityPublic: Number(slotsData[i][3]),
            capacityHidden: Number(slotsData[i][4]),
            isOpen: slotsData[i][5],
            dateFormatted: formatDateJP(slotDate),
            reservations: reservations
        });
    }

    slots.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.time.localeCompare(b.time);
    });

    return { success: true, slots: slots };
}
// ---- triggers.js ----
// =====================================================
// トリミング予約システム - タイムトリガー処理
// =====================================================

/**
 * タイムトリガーの初期設定
 * GASエディタから1回だけ手動実行する
 */
function setupTriggers() {
    // 既存トリガーをすべて削除
    const triggers = ScriptApp.getProjectTriggers();
    for (const trigger of triggers) {
        ScriptApp.deleteTrigger(trigger);
    }

    // 毎日18時にリマインダー送信
    ScriptApp.newTrigger('dailyReminderTrigger')
        .timeBased()
        .atHour(18)
        .everyDays(1)
        .create();

    // 毎月25日に翌月分の枠生成＆公開チェック
    ScriptApp.newTrigger('monthlySlotCheckTrigger')
        .timeBased()
        .onMonthDay(SLOT_PUBLISH.DAY_OF_MONTH)
        .atHour(SLOT_PUBLISH.HOUR)
        .create();

    // 期限切れセッション/OTPのクリーンアップ（毎日3時）
    ScriptApp.newTrigger('cleanupExpiredData')
        .timeBased()
        .atHour(3)
        .everyDays(1)
        .create();

    Logger.log('トリガー設定完了');
    logAction('TRIGGERS_SETUP', '全トリガーを設定');
}

/**
 * 前日リマインドトリガー（毎日18時実行）
 */
function dailyReminderTrigger() {
    try {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);

        const sentCount = sendReminderForDate(tomorrow);
        Logger.log('リマインド送信完了: ' + sentCount + '件');

    } catch (e) {
        Logger.log('リマインドトリガーエラー: ' + e.message);
        notifyAdminError('リマインドトリガー', e);
    }
}

/**
 * 月次予約枠チェックトリガー
 * - 翌月分の枠が未生成なら生成
 * - 翌月分の枠を公開
 */
function monthlySlotCheckTrigger() {
    try {
        const now = new Date();
        const nextMonth = now.getMonth() + 2; // 翌月
        let targetYear = now.getFullYear();
        let targetMonth = nextMonth;

        if (targetMonth > 12) {
            targetMonth = 1;
            targetYear++;
        }

        // 既に枠が存在するかチェック
        const ss = getSpreadsheet();
        const slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
        const data = slotsSheet.getDataRange().getValues();

        let hasSlots = false;
        for (let i = 1; i < data.length; i++) {
            const slotDate = new Date(data[i][1]);
            if (slotDate.getFullYear() === targetYear && (slotDate.getMonth() + 1) === targetMonth) {
                hasSlots = true;
                break;
            }
        }

        if (!hasSlots) {
            // 枠生成
            const result = generateMonthlySlots(targetYear, targetMonth);
            Logger.log('月次枠生成: ' + JSON.stringify(result));
        }

        // 枠公開
        const publishResult = publishMonthlySlots(targetYear, targetMonth);
        Logger.log('月次枠公開: ' + JSON.stringify(publishResult));

        // 管理者に通知
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (adminEmail) {
            MailApp.sendEmail({
                to: adminEmail,
                subject: '【通知】' + targetYear + '年' + targetMonth + '月の予約枠を公開しました',
                body: targetYear + '年' + targetMonth + '月の予約枠を公開しました。\n\n'
                    + '管理画面で確認してください。'
            });
        }

    } catch (e) {
        Logger.log('月次トリガーエラー: ' + e.message);
        notifyAdminError('月次枠公開トリガー', e);
    }
}

/**
 * 期限切れデータのクリーンアップ（毎日3時）
 */
function cleanupExpiredData() {
    try {
        const ss = getSpreadsheet();
        const now = new Date();
        let cleanedCount = 0;

        // 期限切れセッション削除
        const sessionsSheet = ss.getSheetByName(SHEET_NAMES.SESSIONS);
        const sessionsData = sessionsSheet.getDataRange().getValues();
        for (let i = sessionsData.length - 1; i >= 1; i--) {
            if (new Date(sessionsData[i][2]) < now) {
                sessionsSheet.deleteRow(i + 1);
                cleanedCount++;
            }
        }

        // 期限切れOTP削除
        const otpSheet = ss.getSheetByName(SHEET_NAMES.OTP);
        const otpData = otpSheet.getDataRange().getValues();
        for (let i = otpData.length - 1; i >= 1; i--) {
            if (new Date(otpData[i][2]) < now) {
                otpSheet.deleteRow(i + 1);
                cleanedCount++;
            }
        }

        Logger.log('クリーンアップ完了: ' + cleanedCount + '件削除');
        logAction('CLEANUP', { count: cleanedCount });

    } catch (e) {
        Logger.log('クリーンアップエラー: ' + e.message);
    }
}

/**
 * 管理者にエラー通知
 */
function notifyAdminError(triggerName, error) {
    try {
        const adminEmail = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL');
        if (!adminEmail) return;

        MailApp.sendEmail({
            to: adminEmail,
            subject: '【GASエラー】' + triggerName + 'でエラーが発生',
            body: 'エラー内容: ' + error.message + '\n\nスタック: ' + error.stack
        });
    } catch (e) {
        Logger.log('エラー通知の送信に失敗: ' + e.message);
    }
}
// ---- users.js ----
// =====================================================
// トリミング予約システム - ユーザー管理
// =====================================================

/**
 * ユーザー情報を更新（名前・電話番号の設定）
 */
function updateUserProfile(token, data) {
    try {
        const session = validateSession(token);
        if (!session) return { success: false, message: 'セッションが無効です。' };

        const ss = getSpreadsheet();
        const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
        if (!usersSheet) return { success: false, message: 'ユーザーシートが見つかりません。' };

        const user = findRowByColumn(usersSheet, 0, session.userId);
        if (!user) return { success: false, message: 'ユーザーが見つかりません。' };

        // 名前（列3=C）
        if (data.name) usersSheet.getRange(user.row, 3).setValue(data.name);

        // 電話番号（列2=B）先頭0保持のため ' プレフィックスでテキスト強制
        if (data.phone) {
            var normalized = normalizePhone(data.phone);
            usersSheet.getRange(user.row, 2).setValue("'" + normalized);
        }

        // パスワードハッシュ（列6=F）
        if (data.password) {
            usersSheet.getRange(user.row, 6).setValue(hashPassword(data.password));
        }

        // 郵便番号（列7=G）先頭0保持
        if (data.postalCode !== undefined) {
            var pv = data.postalCode || '';
            usersSheet.getRange(user.row, 7).setValue(pv ? "'" + pv : '');
        }

        // 住所（列8=H）
        if (data.address !== undefined) usersSheet.getRange(user.row, 8).setValue(data.address || '');

        // 備考（列9=I）
        if (data.memo !== undefined) usersSheet.getRange(user.row, 9).setValue(data.memo || '');

        SpreadsheetApp.flush();
        try { logAction('USER_UPDATED', { userId: session.userId }, session.userId); } catch(le) {}

        return { success: true, message: 'プロフィールを保存しました。' };
    } catch (e) {
        Logger.log('updateUserProfile error: ' + e.message + ' stack: ' + e.stack);
        return { success: false, message: 'サーバーエラー: ' + e.message };
    }
}

function isRepeater(userId) {
    const ss = getSpreadsheet();
    const reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);
    const data = reservationsSheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
        if (String(data[i][1]) === String(userId) &&
            String(data[i][5]) === RESERVATION_STATUS.COMPLETED) {
            return true;
        }
    }
    return false;
}

function getUserById(userId) {
    const ss = getSpreadsheet();
    const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
    const user = findRowByColumn(usersSheet, 0, userId);
    if (!user) return null;

    var rawPhone = stripLeadingQuote_(String(user.data[1] || ''));
    var rawPostal = stripLeadingQuote_(String(user.data[6] || ''));

    return {
        id: user.data[0],
        phone: rawPhone,
        name: user.data[2],
        email: user.data[3],
        createdAt: formatDisplayDateTime(user.data[4]),
        postalCode: rawPostal,
        address: user.data[7] || '',
        memo: user.data[8] || ''
    };
}

function getAllUsers() {
    const ss = getSpreadsheet();
    const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
    const data = usersSheet.getDataRange().getValues();
    const users = [];
    for (let i = 1; i < data.length; i++) {
        users.push({
            id: data[i][0],
            phone: stripLeadingQuote_(String(data[i][1] || '')),
            name: data[i][2],
            email: data[i][3],
            createdAt: formatDisplayDateTime(data[i][4])
        });
    }
    return users;
}
// ---- utils.js ----
// =====================================================
// トリミング予約システム - ユーティリティ関数
// =====================================================

function generateId() {
    return Utilities.getUuid();
}

function generateOTPCode(length) {
    length = length || OTP_CONFIG.CODE_LENGTH;
    let code = '';
    for (let i = 0; i < length; i++) {
        code += Math.floor(Math.random() * 10).toString();
    }
    return code;
}

function formatDateISO(date) {
    return Utilities.formatDate(new Date(date), 'Asia/Tokyo', 'yyyy-MM-dd');
}

function formatDateSlash(date) {
    return Utilities.formatDate(new Date(date), 'Asia/Tokyo', 'yyyy/MM/dd');
}

function formatDateJP(date) {
    const d = new Date(date);
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const dow = days[d.getDay()];
    return month + '月' + day + '日(' + dow + ')';
}

function formatDateTime(date) {
    return Utilities.formatDate(new Date(date), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm');
}

/**
 * 日時を「2026/3/14 14:00」形式にフォーマット（登録日時表示用）
 */
function formatDisplayDateTime(date) {
    if (!date) return '';
    try {
        return Utilities.formatDate(new Date(date), 'Asia/Tokyo', 'yyyy/M/d HH:mm');
    } catch (e) {
        return '';
    }
}

function toHankaku(str) {
    return String(str)
        .replace(/[Ａ-Ｚａ-ｚ０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
        .replace(/　/g, ' ')
        .trim();
}

function normalizePhone(phone) {
    return toHankaku(String(phone)).replace(/[-ー−\s]/g, '').replace(/[^0-9]/g, '').trim();
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
    const normalized = normalizePhone(phone);
    return /^0[0-9]{9,10}$/.test(normalized);
}

function logAction(action, details, userId) {
    try {
        const ss = getSpreadsheet();
        const sheet = ss.getSheetByName(SHEET_NAMES.LOGS);
        if (!sheet) return;
        sheet.appendRow([
            new Date(),
            userId || 'system',
            action,
            typeof details === 'object' ? JSON.stringify(details) : String(details)
        ]);
    } catch (e) {
        Logger.log('ログ記録エラー: ' + e.message);
    }
}

/**
 * セル値から先頭のシングルクォートを除去する
 * (テーブル型付き列で ' プレフィックスを付けてテキスト保存した値の読み出し対応)
 */
function stripLeadingQuote_(val) {
    var s = String(val);
    return (s.charAt(0) === "'") ? s.substring(1) : s;
}

/**
 * シートからデータを検索して行番号と値を返す
 */
function findRowByColumn(sheet, colIndex, value) {
    const data = sheet.getDataRange().getValues();
    var searchVal = String(value).trim();
    for (let i = 1; i < data.length; i++) {
        var cellVal = stripLeadingQuote_(String(data[i][colIndex]).trim());
        if (cellVal === searchVal) {
            return { row: i + 1, data: data[i] };
        }
    }
    return null;
}

/**
 * シートからID列で検索して一致する全行を取得
 */
function findAllRowsByColumn(sheet, colIndex, value) {
    const data = sheet.getDataRange().getValues();
    const results = [];
    var searchVal = String(value).trim();
    for (let i = 1; i < data.length; i++) {
        var cellVal = stripLeadingQuote_(String(data[i][colIndex]).trim());
        if (cellVal === searchVal) {
            results.push({ row: i + 1, data: data[i] });
        }
    }
    return results;
}

function getTodayJST() {
    return new Date(Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd'));
}

function getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
}

function isSameDay(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    return d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();
}
// ---- demo-seed.js（デモ用の架空データ） ----
/*
 * デモ用の架空データ。サーバー側の関数と同じスコープで実行する（build.js が連結する）。
 * 店名・氏名・電話番号・メールはすべて架空（電話は 090-0000-0001〜0007、メールは @example.com）。
 * 予約枠と予約の日付は「今日」を基準に毎回作る。
 */
var DEMO_SHOP_ = {
  name: 'ペットサロン ふわもこ',
  area: '沖縄県浦添市',
  adminEmail: 'shop@example.com'
};

// 画面のワンクリックログインに使う架空のお客様アカウント
var DEMO_ACCOUNTS_ = [
  { email: 'hanako.yamada@example.com', password: 'demo-pass-01', name: '山田 花子', note: 'リピーター（犬・猫を登録済み）。犬の予約はその場で確定' },
  { email: 'jiro.suzuki@example.com', password: 'demo-pass-03', name: '鈴木 次郎', note: '初めてのお客様。予約はお店の承認待ちになる' }
];

function seedDemo_() {
  // 本番と同じ初期セットアップ（シートと見出し・設定値の作成）をそのまま使う
  setupInitialSpreadsheet();
  setAdminEmail(DEMO_SHOP_.adminEmail);

  var ss = getSpreadsheet();
  var usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  var petsSheet = ss.getSheetByName(SHEET_NAMES.PETS);
  var slotsSheet = ss.getSheetByName(SHEET_NAMES.SLOTS);
  var reservationsSheet = ss.getSheetByName(SHEET_NAMES.RESERVATIONS);

  var today = new Date();
  today.setHours(0, 0, 0, 0);
  function addDays(base, n) {
    var d = new Date(base);
    d.setDate(d.getDate() + n);
    return d;
  }
  function at(date, hm) {
    var d = new Date(date);
    var p = hm.split(':');
    d.setHours(Number(p[0]), Number(p[1]), 0, 0);
    return d;
  }
  /** 営業日（日曜定休）で n 日後。n=0 は今日（日曜なら null） */
  function businessDay(n) {
    if (n === 0) return today.getDay() === 0 ? null : today;
    var step = n > 0 ? 1 : -1;
    var d = today;
    var count = 0;
    while (count < Math.abs(n)) {
      d = addDays(d, step);
      if (d.getDay() !== 0) count++;
    }
    return d;
  }

  // ---- お客様（すべて架空） ----
  var users = [
    ['demo-u01', '09000000001', '山田 花子', 'hanako.yamada@example.com', 'demo-pass-01', '沖縄県浦添市（架空の住所）', 'ココは耳を触られるのが少し苦手です'],
    ['demo-u02', '09000000002', '佐藤 太郎', 'taro.sato@example.com', 'demo-pass-02', '', ''],
    ['demo-u03', '09000000003', '鈴木 次郎', 'jiro.suzuki@example.com', 'demo-pass-03', '', ''],
    ['demo-u04', '09000000004', '田中 さくら', 'sakura.tanaka@example.com', 'demo-pass-04', '', ''],
    ['demo-u05', '09000000005', '高橋 みどり', 'midori.takahashi@example.com', 'demo-pass-05', '', '駐車場を利用'],
    ['demo-u06', '09000000006', '伊藤 ゆい', 'yui.ito@example.com', 'demo-pass-06', '', ''],
    ['demo-u07', '09000000007', '渡辺 けん', '', '', '', '電話予約のお客様']
  ];
  users.forEach(function (u, i) {
    usersSheet.appendRow([
      u[0], "'" + u[1], u[2], u[3], at(addDays(today, -90 + i * 7), '20:15'),
      u[4] ? hashPassword(u[4]) : '', '', u[5], u[6]
    ]);
  });

  // ---- ペット ----
  var pets = [
    ['demo-p01', 'demo-u01', 'dog', 'トイプードル / 小型犬', 'ココ', 'シャンプーは低刺激のものを希望'],
    ['demo-p02', 'demo-u01', 'cat', 'スコティッシュフォールド', 'ミルク', ''],
    ['demo-p03', 'demo-u02', 'dog', '柴犬 / 中型犬', 'マロン', '換毛期は毛量が多め'],
    ['demo-p04', 'demo-u03', 'dog', 'ゴールデンレトリバー / 大型犬', 'レオ', ''],
    ['demo-p05', 'demo-u04', 'dog', 'ミニチュアダックスフンド / 小型犬', 'モカ', ''],
    ['demo-p06', 'demo-u05', 'dog', 'ポメラニアン / 小型犬', 'チョコ', '足先のカットは短めに'],
    ['demo-p07', 'demo-u06', 'cat', 'ラグドール', 'ソラ', '少し怖がりです'],
    ['demo-p08', 'demo-u07', 'dog', 'シーズー / 小型犬', 'ハル', '']
  ];
  pets.forEach(function (p, i) {
    petsSheet.appendRow([p[0], p[1], p[2], p[3], p[4], p[5], at(addDays(today, -85 + i * 7), '21:00')]);
  });

  // ---- 予約枠：4週間前〜2週間後（日曜定休、10:00 と 14:00 の固定枠） ----
  var slotIds = {};
  for (var n = -28; n <= 14; n++) {
    var day = addDays(today, n);
    if (day.getDay() === 0) continue;
    DEFAULT_SLOTS.forEach(function (s) {
      var id = 'demo-s' + formatDateISO(day).replace(/-/g, '') + '-' + s.time.replace(':', '');
      slotIds[formatDateISO(day) + ' ' + s.time] = id;
      slotsSheet.appendRow([id, day, s.time, s.capacityPublic, s.capacityHidden, true, at(addDays(today, -40), '08:00')]);
    });
  }

  // ---- 予約（完了・無断キャンセル・確定・承認待ち・不可・キャンセル） ----
  var S = RESERVATION_STATUS;
  var count = 0;
  function reserve(dayIndex, time, userId, petId, menuId, status, isFirstVisit, notes) {
    var day = businessDay(dayIndex);
    if (!day) return;
    var slotId = slotIds[formatDateISO(day) + ' ' + time];
    if (!slotId) return;
    count++;
    var created = at(addDays(day, -10 + (count % 4)), '19:' + String(10 + count).slice(-2));
    if (created > new Date()) created = at(addDays(today, -1), '20:30');
    reservationsSheet.appendRow([
      'demo-r' + String(count).padStart(2, '0'), userId, petId, slotId, menuId,
      status, isFirstVisit, true, status !== S.REJECTED, notes || '', created, created
    ]);
  }
  // 過去
  reserve(-15, '10:00', 'demo-u01', 'demo-p01', 'shampoo_cut_small', S.COMPLETED, true, '');
  reserve(-15, '14:00', 'demo-u01', 'demo-p02', 'cat_trim', S.COMPLETED, false, '');
  reserve(-12, '10:00', 'demo-u02', 'demo-p03', 'shampoo_only_medium', S.COMPLETED, true, '');
  reserve(-8, '14:00', 'demo-u04', 'demo-p05', 'shampoo_cut_small', S.COMPLETED, true, '');
  reserve(-5, '10:00', 'demo-u05', 'demo-p06', 'shampoo_cut_small', S.NO_SHOW, true, '');
  // 今日
  reserve(0, '10:00', 'demo-u05', 'demo-p06', 'shampoo_cut_small', S.CONFIRMED, true, '前回来られなかった分の振替');
  reserve(0, '14:00', 'demo-u02', 'demo-p03', 'shampoo_cut_medium', S.CONFIRMED, false, '');
  // これから
  reserve(1, '10:00', 'demo-u06', 'demo-p07', 'cat_trim', S.REQUESTED, true, '初めての利用です。ドライヤーの音が苦手です');
  reserve(1, '14:00', 'demo-u03', 'demo-p04', 'shampoo_only_large', S.REJECTED, true, '');
  reserve(2, '14:00', 'demo-u03', 'demo-p04', 'shampoo_cut_large', S.REQUESTED, true, '夏に向けて短めにカットしてほしいです');
  reserve(3, '10:00', 'demo-u04', 'demo-p05', 'shampoo_cut_small', S.CONFIRMED, false, '');
  reserve(4, '14:00', 'demo-u07', 'demo-p08', 'shampoo_only_small', S.CONFIRMED, false, '電話予約');
  reserve(5, '10:00', 'demo-u05', 'demo-p06', 'shampoo_only_small', S.CANCELED_BY_USER, false, '');
  reserve(6, '10:00', 'demo-u01', 'demo-p01', 'shampoo_cut_small', S.CONFIRMED, false, 'いつもの長さでお願いします');
  reserve(8, '10:00', 'demo-u07', 'demo-p08', 'shampoo_cut_small', S.CANCELED_BY_STAFF, false, '電話予約');
  reserve(10, '14:00', 'demo-u01', 'demo-p02', 'cat_trim', S.REQUESTED, false, '');
}

/** デモ用：メールの代わりに画面へ出す認証コード */
function demoLatestOtp_(email) {
  var otpSheet = getSpreadsheet().getSheetByName(SHEET_NAMES.OTP);
  var row = findRowByColumn(otpSheet, 0, email);
  return row ? String(row.data[1]).padStart(OTP_CONFIG.CODE_LENGTH, '0') : '';
}

window.__SERVER = {
  api: { approveReservation: approveReservation, cancelReservation: cancelReservation, cancelReservationByStaff: cancelReservationByStaff, changeReservation: changeReservation, changeReservationByAdmin: changeReservationByAdmin, checkEmailExists: checkEmailExists, completeReservation: completeReservation, createPet: createPet, createPhoneReservation: createPhoneReservation, createReservation: createReservation, generateMonthlySlots: generateMonthlySlots, getAdminCalendarData: getAdminCalendarData, getAdminDashboard: getAdminDashboard, getAllSlotsForMonth: getAllSlotsForMonth, getAvailableSlots: getAvailableSlots, getCurrentUser: getCurrentUser, getPendingRequests: getPendingRequests, getPetsByUser: getPetsByUser, getReservationsByDate: getReservationsByDate, getReservationsByUser: getReservationsByUser, loginWithPassword: loginWithPassword, markNoShow: markNoShow, publishMonthlySlots: publishMonthlySlots, rejectReservation: rejectReservation, resetPasswordWithOTP: resetPasswordWithOTP, sendOTP: sendOTP, sendPasswordResetOTP: sendPasswordResetOTP, setClosedDay: setClosedDay, toggleSlotVisibility: toggleSlotVisibility, updateUserProfile: updateUserProfile, verifyOTP: verifyOTP },
  seed: seedDemo_,
  latestOtp: demoLatestOtp_,
  accounts: DEMO_ACCOUNTS_,
  shop: DEMO_SHOP_
};
})(window.__GAS);
