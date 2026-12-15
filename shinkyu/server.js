/* 自動生成ファイル（tools-shinkyu/build.js）。本番の Apps Script と同じサーバーコードです。 */
(function (__gas) {
var SpreadsheetApp = __gas.SpreadsheetApp;
var CalendarApp = __gas.CalendarApp;
var PropertiesService = __gas.PropertiesService;
var CacheService = __gas.CacheService;
var LockService = __gas.LockService;
var Session = __gas.Session;
var MailApp = __gas.MailApp;
var UrlFetchApp = __gas.UrlFetchApp;
var ScriptApp = __gas.ScriptApp;
var HtmlService = __gas.HtmlService;
var ContentService = __gas.ContentService;
var Logger = __gas.Logger;
var Utilities = __gas.Utilities;
// ---- app_Config.js ----
// Shared defaults. Installation-specific values belong in the settings sheet or Script Properties.
const DEFAULT_STORE_ID = 'default';

const APP_CONFIG = {
  clinicName: 'サンプル店舗',
  calendarId: '',
  lineUrl: '',
  tel: '',
  timezone: 'Asia/Tokyo',
  bookingWindowDays: 60,
  slotStepMinutes: 30,
  businessHours: {
    1: { open: '10:00', close: '20:00' },
    2: { open: '10:00', close: '20:00' },
    3: { open: '10:00', close: '20:00' },
    4: { open: '10:00', close: '20:00' },
    5: { open: '10:00', close: '20:00' },
    6: { open: '09:00', close: '13:00' }
  },
  menus: [
    { id: 'first', name: '初回相談', duration: 60, price: 6500 },
    { id: 'standard50', name: 'スタンダード 50分', duration: 50, price: 5500 },
    { id: 'standard80', name: 'スタンダード 80分', duration: 80, price: 8800 },
    { id: 'standard110', name: 'スタンダード 110分', duration: 110, price: 12000 }
  ]
};

// ---- app_Code.js ----
function doGet(e) {
  const page = resolvePage_(e && e.parameter && e.parameter.page);
  const storeId = resolveStoreId_(e && e.parameter && (e.parameter.store || e.parameter.s));
  const app = getPublicConfig_(storeId);
  const template = HtmlService.createTemplateFromFile(pageTemplateName_(page));
  template.app = app;
  template.storeId = storeId;
  return template
    .evaluate()
    .setTitle(pageTitle_(page, app))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    const events = Array.isArray(body.events) ? body.events : [];
    events.forEach(handleLineWebhookEvent_);
  } catch (error) {
    console.error(error);
    return jsonResponse_({ ok: false, error: 'サーバー処理でエラーが発生しました。' });
  }
  return ContentService.createTextOutput('OK');
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getInitialData(input) {
  return getPublicConfig_(input && input.storeId);
}

// ---- app_Router.js ----
function resolvePage_(value) {
  const page = String(value || 'booking').toLowerCase();
  return ['booking', 'admin', 'mypage'].indexOf(page) >= 0 ? page : 'booking';
}

function pageTemplateName_(page) {
  return {
    booking: 'Index',
    admin: 'Admin',
    mypage: 'Mypage'
  }[page] || 'Index';
}

function pageTitle_(page, app) {
  const labels = {
    booking: '予約フォーム',
    admin: '管理画面',
    mypage: 'マイページ'
  };
  return `${app && app.clinicName ? app.clinicName : '予約システム'} | ${labels[page] || labels.booking}`;
}

// ---- repository_Reservation.js ----
const RESERVATION_COLUMN = Object.freeze({
  code: 1,
  date: 2,
  startTime: 3,
  endTime: 4,
  status: 12,
  requestId: 25,
  storeId: 26,
  source: 27,
  statusCode: 28
});

function ensureReservationSchema_() {
  const sheet = getLedgerSpreadsheet_().getSheetByName('Reservations');
  if (!sheet) return;
  [['store_id', RESERVATION_COLUMN.storeId], ['source', RESERVATION_COLUMN.source], ['status_code', RESERVATION_COLUMN.statusCode]].forEach(([header, column]) => {
    if (sheet.getRange(1, column).getValue() !== header) sheet.getRange(1, column).setValue(header);
  });
}

function reservationStoreId_(row) {
  return resolveStoreId_(row && row.length > RESERVATION_COLUMN.storeId - 1 ? row[RESERVATION_COLUMN.storeId - 1] : DEFAULT_STORE_ID);
}

function reservationSource_(row) {
  return normalizeBookingSource_(row && row.length > RESERVATION_COLUMN.source - 1 ? row[RESERVATION_COLUMN.source - 1] : '', row && row[15]);
}

function reservationStatusCode_(valueOrRow) {
  const row = Array.isArray(valueOrRow) ? valueOrRow : null;
  const stored = row && row.length > RESERVATION_COLUMN.statusCode - 1 ? String(row[RESERVATION_COLUMN.statusCode - 1] || '') : '';
  if (stored) return stored;
  const value = row ? String(row[11] || '') : String(valueOrRow || '');
  return ({
    '未確認': 'pending',
    '確定': 'confirmed',
    '変更申請': 'change_requested',
    'キャンセル': 'cancelled',
    '却下': 'rejected',
    '施術済み': 'completed'
  })[value] || value || 'pending';
}

// ---- repository_Settings.js ----
const STORE_HEADERS = ['store_id', 'name', 'timezone', 'calendar_id', 'active', 'created_at', 'updated_at'];
const SETTINGS_HEADERS = ['store_id', 'setting_key', 'setting_value', 'updated_at'];
const SERVICE_HEADERS = ['service_id', 'store_id', 'name', 'duration_minutes', 'price', 'active', 'updated_at'];

function ensureConfigurationSheetsIfNeeded_(ss) {
  const key = `CONFIGURATION_SCHEMA_INITIALIZED_${ss.getId()}`;
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(key) === '1') return;
  ensureConfigurationSheets_(ss);
  props.setProperty(key, '1');
}

function ensureConfigurationSheets_(ss) {
  ensureConfigSheet_(ss, 'stores', STORE_HEADERS);
  ensureConfigSheet_(ss, 'settings', SETTINGS_HEADERS);
  ensureConfigSheet_(ss, 'services', SERVICE_HEADERS);
  ensureConfigSheet_(ss, 'blocked_slots', ['block_id', 'store_id', 'date', 'start_time', 'end_time', 'title', 'reason', 'created_at']);
  ensureConfigSheet_(ss, 'notification_logs', ['notification_id', 'store_id', 'reservation_id', 'channel', 'status', 'error', 'created_at']);
  ensureConfigSheet_(ss, 'operation_logs', ['operation_id', 'store_id', 'operation', 'actor', 'target_id', 'details', 'created_at']);

  const stores = ss.getSheetByName('stores');
  if (stores.getLastRow() < 2) {
    const now = new Date();
    stores.appendRow([DEFAULT_STORE_ID, APP_CONFIG.clinicName, APP_CONFIG.timezone, APP_CONFIG.calendarId, true, now, now]);
  }

  const settings = ss.getSheetByName('settings');
  const existingKeys = new Set(settings.getLastRow() < 2 ? [] : settings.getRange(2, 1, settings.getLastRow() - 1, 3).getValues()
    .filter((row) => String(row[0]) === DEFAULT_STORE_ID)
    .map((row) => String(row[1])));
  const defaults = {
    approval_required: 'false',
    web_booking_enabled: 'true',
    line_booking_enabled: 'true',
    manual_booking_enabled: 'true',
    allow_change: 'true',
    allow_cancel: 'true',
    allow_same_day_change: 'false',
    hold_pending_slot: 'true',
    reminder_enabled: 'false',
    change_deadline_hours: '12',
    cancel_deadline_hours: '24',
    booking_window_days: String(APP_CONFIG.bookingWindowDays),
    slot_step_minutes: String(APP_CONFIG.slotStepMinutes),
    business_hours: JSON.stringify(APP_CONFIG.businessHours)
  };
  Object.keys(defaults).forEach((key) => {
    if (!existingKeys.has(key)) settings.appendRow([DEFAULT_STORE_ID, key, defaults[key], new Date()]);
  });

  const services = ss.getSheetByName('services');
  if (services.getLastRow() < 2) {
    APP_CONFIG.menus.forEach((menu) => services.appendRow([
      menu.id, DEFAULT_STORE_ID, menu.name, menu.duration, menu.price, true, new Date()
    ]));
  }
}

function ensureConfigSheet_(ss, name, headers) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getMaxColumns() < headers.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readStoreRecord_(storeId) {
  const sheet = getLedgerSpreadsheet_().getSheetByName('stores');
  if (!sheet || sheet.getLastRow() < 2) return null;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, STORE_HEADERS.length).getValues();
  return rows.find((row) => String(row[0]) === resolveStoreId_(storeId) && row[4] !== false) || null;
}

function readStoreSettings_(storeId) {
  const sheet = getLedgerSpreadsheet_().getSheetByName('settings');
  if (!sheet || sheet.getLastRow() < 2) return {};
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, SETTINGS_HEADERS.length).getValues();
  return rows.filter((row) => String(row[0]) === resolveStoreId_(storeId)).reduce((settings, row) => {
    settings[String(row[1])] = String(row[2] == null ? '' : row[2]);
    return settings;
  }, {});
}

function readConfiguredServices_(storeId) {
  const sheet = getLedgerSpreadsheet_().getSheetByName('services');
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, SERVICE_HEADERS.length).getValues()
    .filter((row) => String(row[1]) === resolveStoreId_(storeId) && row[5] !== false && String(row[0]))
    .map((row) => ({
      id: String(row[0]),
      name: String(row[2] || ''),
      duration: Number(row[3]) || 0,
      price: Number(row[4]) || 0
    }))
    .filter((service) => service.duration > 0);
}

function writeStoreSetting_(storeId, key, value) {
  const sheet = getLedgerSpreadsheet_().getSheetByName('settings');
  const id = resolveStoreId_(storeId);
  const rows = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, SETTINGS_HEADERS.length).getValues();
  const index = rows.findIndex((row) => String(row[0]) === id && String(row[1]) === key);
  if (index >= 0) {
    sheet.getRange(index + 2, 3, 1, 2).setValues([[String(value), new Date()]]);
  } else {
    sheet.appendRow([id, key, String(value), new Date()]);
  }
}

// ---- service_Notification.js ----
function appendNotificationLog_(input) {
  try {
    getLedgerSheet_('notification_logs').appendRow([
      Utilities.getUuid(),
      resolveStoreId_(input.storeId),
      String(input.reservationId || ''),
      String(input.channel || ''),
      String(input.status || ''),
      String(input.error || ''),
      new Date()
    ]);
  } catch (error) {
    console.error(error);
  }
}

// ---- service_Settings.js ----
function resolveStoreId_(value) {
  const normalized = String(value == null ? '' : value).trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(normalized) ? normalized : DEFAULT_STORE_ID;
}

function getRuntimeConfig_(storeId) {
  const id = resolveStoreId_(storeId);
  const store = readStoreRecord_(id) || [];
  const settings = readStoreSettings_(id);
  const configuredServices = readConfiguredServices_(id);
  let businessHours = APP_CONFIG.businessHours;
  if (settings.business_hours) {
    try {
      businessHours = JSON.parse(settings.business_hours);
    } catch (error) {
      console.error(error);
    }
  }
  return {
    ...APP_CONFIG,
    storeId: id,
    clinicName: String(store[1] || settings.store_name || APP_CONFIG.clinicName),
    timezone: String(store[2] || settings.timezone || APP_CONFIG.timezone),
    calendarId: String(settings.calendar_id || store[3] || APP_CONFIG.calendarId),
    bookingWindowDays: clampNumber_(settings.booking_window_days, APP_CONFIG.bookingWindowDays, 1, 365),
    slotStepMinutes: clampNumber_(settings.slot_step_minutes, APP_CONFIG.slotStepMinutes, 5, 120),
    businessHours,
    menus: configuredServices.length ? configuredServices : APP_CONFIG.menus
  };
}

function getFeatureFlags_(storeId) {
  const settings = readStoreSettings_(storeId);
  return {
    approvalRequired: parseBooleanSetting_(settings.approval_required, false),
    webBookingEnabled: parseBooleanSetting_(settings.web_booking_enabled, true),
    lineBookingEnabled: parseBooleanSetting_(settings.line_booking_enabled, true),
    manualBookingEnabled: parseBooleanSetting_(settings.manual_booking_enabled, true),
    allowChange: parseBooleanSetting_(settings.allow_change, true),
    allowCancel: parseBooleanSetting_(settings.allow_cancel, true),
    allowSameDayChange: parseBooleanSetting_(settings.allow_same_day_change, false),
    holdPendingSlot: parseBooleanSetting_(settings.hold_pending_slot, true),
    reminderEnabled: parseBooleanSetting_(settings.reminder_enabled, false)
  };
}

function clampNumber_(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function parseBooleanSetting_(value, fallback) {
  if (value == null || value === '') return fallback;
  return ['true', '1', 'yes', 'on'].indexOf(String(value).toLowerCase()) >= 0;
}

function saveStoreConfiguration(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const storeId = resolveStoreId_(input.storeId);
  const allowedKeys = [
    'approval_required', 'web_booking_enabled', 'line_booking_enabled', 'manual_booking_enabled',
    'allow_change', 'allow_cancel', 'allow_same_day_change', 'hold_pending_slot', 'reminder_enabled',
    'change_deadline_hours', 'cancel_deadline_hours', 'booking_window_days', 'slot_step_minutes'
  ];
  allowedKeys.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(input, key)) writeStoreSetting_(storeId, key, input[key]);
  });
  return { ok: true, storeId, app: getPublicConfig_(storeId), features: getFeatureFlags_(storeId) };
}

// ---- utils_Lock.js ----
function withScriptLock_(callback, timeoutMs) {
  const lock = LockService.getScriptLock();
  lock.waitLock(timeoutMs || 15000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

// ---- utils_Validation.js ----
const BOOKING_SOURCES = ['WEB', 'LINE', 'PHONE', 'ADMIN', 'OTHER'];

function normalizeBookingSource_(value, lineUserId) {
  const source = String(value || '').trim().toUpperCase();
  if (BOOKING_SOURCES.indexOf(source) >= 0) return source;
  return lineUserId ? 'LINE' : 'WEB';
}

function normalizeReservationInput_(input) {
  const source = input || {};
  const storeId = resolveStoreId_(source.storeId || source.store || DEFAULT_STORE_ID);
  const lineUserId = String(source.lineUserId || '').trim();
  return {
    ...source,
    storeId,
    source: normalizeBookingSource_(source.source, lineUserId),
    menuId: String(source.menuId || '').trim(),
    date: String(source.date || '').trim(),
    startTime: String(source.startTime || '').trim(),
    name: String(source.name || '').trim(),
    phone: normalizePhone_(source.phone),
    email: normalizeEmail_(source.email),
    notes: String(source.notes || '').trim(),
    lineUserId,
    lineDisplayName: String(source.lineDisplayName || '').trim(),
    requestId: String(source.requestId || '').trim()
  };
}

// ---- Code.js ----
const RESERVATION_HEADERS = [
  '予約番号', '日付', '開始', '終了', 'メニュー', '時間', '料金', '名前', '電話', '来院', '相談内容', 'ステータス', 'カレンダーEventID', '作成日時', 'LINE表示名', 'LINE userId', '通知状態', '通知エラー', 'メール', '顧客ID', 'キャンセル日時', '直前変更', '直前変更日時', '管理確認済み', '受付リクエストID', 'store_id', 'source', 'status_code'
];

const CUSTOMER_HEADERS = [
  '顧客ID', '名前', '電話', 'メール', 'LINE userId', '来院回数', '初回来院日', '最終来院日', 'メモ', '作成日時', '更新日時', 'メール確認日時', 'store_id'
];

const AUTH_CODE_HEADERS = ['認証ID', 'メール', '顧客ID', 'コードハッシュ', '有効期限', '試行回数', '使用日時', '作成日時'];
const SESSION_HEADERS = ['セッションハッシュ', '顧客ID', '有効期限', '作成日時', '最終利用日時'];
const HISTORY_HEADERS = ['履歴ID', '予約番号', '顧客ID', '操作', '変更前日時', '変更後日時', '実行者', '作成日時', '備考', '変更前終了日時', '変更後終了日時', '直前変更'];
const AVAILABILITY_SNAPSHOT_CACHE_KEY = 'availability-snapshot-v1';
const LEDGER_SCHEMA_CACHE_PREFIX = 'ledger-schema-v2-';

function getSlots(input) {
  input = input || {};
  const normalized = normalizeReservationInput_(input || {});
  const menu = findMenu_(normalized.menuId, normalized.storeId);
  if (!menu) return { ok: false, error: 'メニューが不正です。' };
  const date = normalized.date;
  if (!isDate_(date)) return { ok: false, error: '日付が不正です。' };
  const ignoreEventId = String(input.ignoreEventId || '').trim();
  const ignoreCode = String(input.ignoreCode || '').trim();
  return { ok: true, slots: listAvailableSlots_(date, menu.duration, ignoreEventId, ignoreCode, normalized.storeId) };
}

function createBooking(input) {
  input = normalizeReservationInput_(input || {});
  const storeId = input.storeId;
  const features = getFeatureFlags_(storeId);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const menu = findMenu_(input.menuId, storeId);
    if (!menu) return { ok: false, error: 'メニューが不正です。' };
    if (input.source === 'ADMIN' && !adminLogin(input.pin)) return { ok: false, error: '管理者認証が必要です。' };
    if (input.source === 'ADMIN' && !features.manualBookingEnabled) return { ok: false, error: '手動予約は現在無効です。' };
    if (input.source === 'WEB' && !features.webBookingEnabled) return { ok: false, error: 'Web予約は現在受け付けていません。' };
    if (input.source === 'LINE' && !features.lineBookingEnabled) return { ok: false, error: 'LINE予約は現在受け付けていません。' };
    const date = String(input.date || '');
    const startTime = String(input.startTime || '');
    const name = String(input.name || '').trim();
    const phone = input.phone;
    const email = input.email;
    const requestId = String(input.requestId || '').trim() || hashValue_([menu.id, date, startTime, email, phone].join('|'));
    const language = input.language === 'en' ? 'en' : 'ja';
    if (!isDate_(date) || !isTime_(startTime) || !name || !phone || !isEmail_(email)) {
      return { ok: false, error: '必須項目が入力されていません。' };
    }
    if (requestId) {
      const duplicate = findReservationByRequestId_(requestId);
      if (duplicate) {
        return { ok: true, duplicate: true, requestId, code: duplicate.row[0], menuName: menuNameForLang_(menu, language), date: formatCellDate_(duplicate.row[1]), startTime: formatCellTime_(duplicate.row[2]), endTime: formatCellTime_(duplicate.row[3]) };
      }
    }
    const slots = listAvailableSlots_(date, menu.duration, '', '', storeId, input.source === 'ADMIN');
    const slot = slots.find((item) => item.time === startTime);
    if (!slot || !slot.available) {
      return { ok: false, error: 'この日時はご予約いただけません。別の時間をお選びください。' };
    }
    const endTime = formatTime_(new Date(toDate_(date, startTime).getTime() + menu.duration * 60000));
    if (!isReservationSlotAvailable_(date, startTime, endTime, '', storeId)) {
      return { ok: false, error: 'この日時は先に予約が入りました。別の時間をお選びください。' };
    }

    const code = generateCode_();
    const start = toDate_(date, startTime);
    const end = new Date(start.getTime() + menu.duration * 60000);
    const notes = input.notes;
    const lineUserId = input.lineUserId;
    const lineDisplayName = input.lineDisplayName;
    const visit = input.isFirstVisit ? '初めて' : '2回目以降';
    const title = `予約: ${name} / ${menu.name}`;
    const description = [
      `予約番号: ${code}`,
      `メニュー: ${menu.name}`,
      `料金: ${formatPrice_(menu.price)}`,
      `お客様: ${name}`,
      lineDisplayName ? `LINE表示名: ${lineDisplayName}` : '',
      lineUserId ? `LINE userId: ${lineUserId}` : '',
      `メール: ${email}`,
      `電話: ${phone}`,
      `来院: ${visit}`,
      notes ? `相談内容:\n${notes}` : ''
    ].filter(Boolean).join('\n');

    const calendar = getCalendar_(storeId);
    const event = calendar ? calendar.createEvent(title, start, end, { description }) : null;
    const notification = { status: '送信待ち', error: '' };
    const customer = registerCustomerFromBooking_({
      name,
      phone,
      email,
      lineUserId,
      visitDate: date,
      notes,
      storeId
    });
    appendReservation_({
      code,
      date,
      startTime,
      endTime: formatTime_(end),
      menuName: menu.name,
      duration: menu.duration,
      price: menu.price,
      name,
      email,
      phone,
      visit,
      notes,
      status: features.approvalRequired && input.source !== 'ADMIN' ? '未確認' : '確定',
      eventId: event ? event.getId() : '',
      lineUserId,
      lineDisplayName,
      notificationStatus: notification.status,
      notificationError: notification.error,
      customerId: customer.id,
      cancelledAt: '',
      isLastMinuteChange: false,
      lastMinuteChangedAt: '',
      adminAcknowledged: true,
      requestId,
      storeId,
      source: input.source
    });
    appendBookingHistory_({ code, customerId: customer.id, action: 'created', changedBy: input.source === 'ADMIN' ? 'admin' : 'customer', newStartAt: `${date} ${startTime}`, newEndAt: `${date} ${formatTime_(end)}`, isLastMinuteChange: false });
    invalidateAvailabilitySnapshot_(storeId);
    return {
      ok: true,
      storeId,
      source: input.source,
      requestId,
      code,
      menuName: menuNameForLang_(menu, language),
      date,
      startTime,
      endTime: formatTime_(end)
    };
  } finally {
    lock.releaseLock();
  }
}

function sendBookingConfirmation(input) {
  const code = String(input && input.code || '').trim();
  const requestId = String(input && input.requestId || '').trim();
  const target = findReservationByCode_(code);
  if (!target || !requestId || String(target.row[24] || '') !== requestId) return { ok: false, error: '予約確認メールの対象を確認できません。' };
  const row = target.row;
  const notification = sendBookingEmail_(String(row[18] || ''), {
    code,
    date: formatCellDate_(row[1]),
    startTime: formatCellTime_(row[2]),
    endTime: formatCellTime_(row[3]),
    menuName: row[4],
    name: row[7],
    phone: row[8],
    notes: row[10],
    storeId: reservationStoreId_(row),
    language: input.language === 'en' ? 'en' : 'ja'
  });
  getLedgerSheet_('Reservations').getRange(target.rowNumber, 17, 1, 2).setValues([[notification.status, notification.error]]);
  appendNotificationLog_({
    storeId: reservationStoreId_(row),
    reservationId: code,
    channel: 'EMAIL',
    status: notification.status,
    error: notification.error
  });
  return { ok: notification.status === 'メール送信済み', status: notification.status, error: notification.error };
}

function adminLogin(pin) {
  const adminPin = getAdminPin_();
  return Boolean(adminPin) && String(pin || '') === adminPin;
}

function setupAdminPin(pin) {
  const value = String(pin || '').trim();
  if (getAdminPin_()) return { ok: false, error: '管理PINはすでに設定済みです。' };
  if (value.length < 6) return { ok: false, error: '管理PINは6文字以上で設定してください。' };
  PropertiesService.getScriptProperties().setProperty('ADMIN_PIN', value);
  return { ok: true };
}

function getAdminData(pinOrInput) {
  const input = pinOrInput && typeof pinOrInput === 'object' ? pinOrInput : { pin: pinOrInput };
  const storeId = resolveStoreId_(input.storeId || input.store || DEFAULT_STORE_ID);
  const config = getRuntimeConfig_(storeId);
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const today = startOfDay_(new Date());
  const end = new Date(today.getTime() + config.bookingWindowDays * 86400000);
  const reservations = readReservations_(storeId);
  return {
    ok: true,
    app: getPublicConfig_(storeId),
    storeId,
    features: getFeatureFlags_(storeId),
    lineSettings: getLineSettingsForAdmin_(),
    reservations,
    history: readBookingHistory_(),
    dashboard: getAdminDashboard_(reservations),
    customerSummary: getCustomerSummary_(storeId),
    customers: readCustomers_(storeId),
    policy: getBookingPolicy_(storeId),
    blocks: readBlocks_(storeId),
    upcomingEvents: listCalendarEvents_(today, end, storeId)
  };
}

function saveLineSettings(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const props = PropertiesService.getScriptProperties();
  const liffId = String(input.liffId || '').trim();
  const adminLiffId = String(input.adminLiffId || '').trim();
  const channelAccessToken = String(input.channelAccessToken || '').trim();
  const adminLineUserId = String(input.adminLineUserId || '').trim();
  if (liffId) props.setProperty('LIFF_ID', liffId);
  if (adminLiffId) props.setProperty('ADMIN_LIFF_ID', adminLiffId);
  if (channelAccessToken) props.setProperty('LINE_CHANNEL_ACCESS_TOKEN', channelAccessToken);
  if (adminLineUserId) props.setProperty('ADMIN_LINE_USER_ID', adminLineUserId);
  return { ok: true, lineSettings: getLineSettingsForAdmin_() };
}

function registerAdminLineUser(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const userId = String(input.userId || '').trim();
  const displayName = String(input.displayName || '').trim();
  if (!userId) return { ok: false, error: 'LINE userIdが取得できませんでした。LIFF内で管理画面を開いてください。' };
  const props = PropertiesService.getScriptProperties();
  props.setProperty('ADMIN_LINE_USER_ID', userId);
  if (displayName) props.setProperty('ADMIN_LINE_DISPLAY_NAME', displayName);
  return { ok: true, lineSettings: getLineSettingsForAdmin_() };
}

function migrateCustomers(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const storeId = resolveStoreId_(input.storeId || input.store || DEFAULT_STORE_ID);
  const text = String(input.text || '').trim();
  if (!text) return { ok: false, error: '移行する顧客データを貼り付けてください。' };

  const parsed = parseCustomerImport_(text);
  if (!parsed.rows.length) return { ok: false, error: '移行できる顧客行がありません。' };
  if (parsed.rows.length > 1000) return { ok: false, error: '一度に移行できるのは1,000件までです。' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    let inserted = 0;
    let updated = 0;
    let skipped = parsed.invalidRows.length;
    parsed.rows.forEach((row) => {
      row.storeId = storeId;
      const result = upsertImportedCustomer_(row);
      if (result.action === 'inserted') inserted += 1;
      if (result.action === 'updated') updated += 1;
    });
    const linkedReservations = linkReservationsToCustomers_();
    return {
      ok: true,
      inserted,
      updated,
      skipped,
      linkedReservations,
      total: parsed.rows.length + skipped
    };
  } finally {
    lock.releaseLock();
  }
}

function requestCustomerOtp(input) {
  const storeId = resolveStoreId_(input && (input.storeId || input.store));
  const config = getRuntimeConfig_(storeId);
  const email = normalizeEmail_(input.email);
  const genericMessage = '登録情報を確認し、利用可能な場合は認証コードを送信しました。';
  if (!isEmail_(email)) return { ok: false, error: 'メールアドレスの形式を確認してください。' };
  const customer = findCustomerByEmail_(email);
  if (!customer) return { ok: true, message: genericMessage };

  const sheet = getLedgerSheet_('AuthCodes');
  const rows = sheet.getDataRange().getValues();
  const now = new Date();
  const recent = rows.slice(1).some((row) => row[1] === email && !row[6] && row[7] instanceof Date && now.getTime() - row[7].getTime() < 60000);
  if (recent) return { ok: true, message: genericMessage };

  const code = String(Math.floor(100000 + Math.random() * 900000));
  sheet.appendRow([
    Utilities.getUuid(), email, customer.row[0], hashValue_(code), new Date(now.getTime() + 10 * 60000), 0, '', now
  ]);
  try {
    MailApp.sendEmail({
      to: email,
      subject: `【${config.clinicName}】予約確認コード`,
      body: `${config.clinicName}の予約確認コードは ${code} です。\n\nこのコードは10分間有効です。心当たりがない場合は、このメールを破棄してください。`,
      name: config.clinicName
    });
  } catch (error) {
    console.error(error);
  }
  return { ok: true, message: genericMessage };
}

function verifyCustomerOtp(input) {
  const storeId = resolveStoreId_(input && (input.storeId || input.store));
  const email = normalizeEmail_(input.email);
  const code = String(input.code || '').trim();
  if (!isEmail_(email) || !/^\d{6}$/.test(code)) return { ok: false, error: 'メールアドレスまたは認証コードが不正です。' };
  const customer = findCustomerByEmail_(email, storeId);
  if (!customer) return { ok: false, error: '認証コードを確認できませんでした。' };

  const sheet = getLedgerSheet_('AuthCodes');
  const rows = sheet.getDataRange().getValues();
  const now = new Date();
  let target = -1;
  for (let i = rows.length - 1; i >= 1; i -= 1) {
    const row = rows[i];
    if (row[1] === email && !row[6] && new Date(row[4]).getTime() > now.getTime() && (Number(row[5]) || 0) < 5) {
      target = i;
      break;
    }
  }
  if (target < 0) return { ok: false, error: '認証コードの有効期限が切れています。再送してください。' };
  if (rows[target][3] !== hashValue_(code)) {
    sheet.getRange(target + 1, 6).setValue((Number(rows[target][5]) || 0) + 1);
    return { ok: false, error: '認証コードが正しくありません。' };
  }

  sheet.getRange(target + 1, 7).setValue(now);
  const sessionToken = `${Utilities.getUuid()}${Utilities.getUuid()}`;
  getLedgerSheet_('CustomerSessions').appendRow([
    hashValue_(sessionToken), customer.row[0], new Date(now.getTime() + 7 * 24 * 60 * 60000), now, now
  ]);
  sheet.getRange(customer.rowNumber, 12).setValue(now);
  return { ok: true, sessionToken, customer: customerView_([...customer.row.slice(0, 11), now, customer.row[12]]) };
}

function loginWithGoogle(input) {
  const storeId = resolveStoreId_(input && (input.storeId || input.store));
  const clientId = getGoogleClientId_(storeId);
  const credential = String(input && input.credential || '').trim();
  if (!clientId) return { ok: false, error: 'Googleログインはまだ設定されていません。メール認証をご利用ください。' };
  if (!credential || credential.length > 10000) return { ok: false, error: 'Googleログイン情報を確認できませんでした。' };
  try {
    const response = UrlFetchApp.fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) return { ok: false, error: 'Googleログイン情報を確認できませんでした。' };
    const payload = JSON.parse(response.getContentText());
    if (payload.aud !== clientId || payload.email_verified !== 'true' || !isEmail_(payload.email)) {
      return { ok: false, error: 'Googleアカウントの確認に失敗しました。' };
    }
    const customer = findCustomerByEmail_(normalizeEmail_(payload.email), storeId);
    if (!customer) return { ok: false, error: 'ご予約時のメールアドレスと同じGoogleアカウントをご利用ください。' };
    const now = new Date();
    getLedgerSheet_('Customers').getRange(customer.rowNumber, 12).setValue(now);
    const sessionToken = `${Utilities.getUuid()}${Utilities.getUuid()}`;
    getLedgerSheet_('CustomerSessions').appendRow([
      hashValue_(sessionToken), customer.row[0], new Date(now.getTime() + 7 * 24 * 60 * 60000), now, now
    ]);
    return { ok: true, sessionToken, customer: customerView_([...customer.row.slice(0, 11), now, customer.row[12]]) };
  } catch (error) {
    console.error(error);
    return { ok: false, error: 'Googleログイン情報を確認できませんでした。' };
  }
}

function getCustomerPortal(sessionToken) {
  const customer = getCustomerBySession_(sessionToken);
  if (!customer) return { ok: false, error: 'ログインの有効期限が切れています。再度認証してください。' };
  return { ok: true, customer: customerView_(customer.row), bookings: readCustomerBookings_(customer) };
}

function updateCustomerProfile(input) {
  const customer = getCustomerBySession_(input.sessionToken);
  if (!customer) return { ok: false, error: 'ログインの有効期限が切れています。再度認証してください。' };
  const name = String(input.name || '').trim();
  const phone = normalizePhone_(input.phone);
  if (!name || !phone) return { ok: false, error: '氏名と電話番号を入力してください。' };
  const sheet = getLedgerSheet_('Customers');
  const current = customer.row;
  sheet.getRange(customer.rowNumber, 2, 1, 2).setValues([[name, phone]]);
  sheet.getRange(customer.rowNumber, 3).setNumberFormat('@');
  sheet.getRange(customer.rowNumber, 11).setValue(new Date());
  return { ok: true, customer: customerView_([current[0], name, phone, current[3], current[4], current[5], current[6], current[7], current[8], current[9], new Date(), current[11], current[12]]) };
}

function changeCustomerBooking(input) {
  const customer = getCustomerBySession_(input.sessionToken);
  if (!customer) return { ok: false, error: 'ログインの有効期限が切れています。再度認証してください。' };
  const code = String(input.code || '').trim();
  const date = String(input.date || '').trim();
  const startTime = String(input.startTime || '').trim();
  if (!code || !isDate_(date) || !isTime_(startTime)) return { ok: false, error: '予約番号または日時が不正です。' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const target = findOwnedReservation_(code, customer);
    if (!target) return { ok: false, error: '予約が見つかりません。' };
    const row = target.row;
    if (['キャンセル','却下','施術済み'].includes(row[11])) return { ok: false, error: 'この予約は変更できません。' };
    const storeId = reservationStoreId_(row);
    const currentStart = toDate_(formatCellDate_(row[1]), formatCellTime_(row[2]));
    const features = getFeatureFlags_(storeId);
    if (!features.allowChange) return { ok: false, error: 'オンライン変更は現在受け付けていません。' };
    if (!features.allowSameDayChange && formatCellDate_(row[1]) === formatDate_(new Date())) return { ok: false, error: '当日の変更は受け付けていません。' };
    const policy = getBookingPolicy_(reservationStoreId_(row));
    if (currentStart.getTime() - Date.now() < policy.changeHours * 60 * 60000) return { ok: false, error: 'オンライン変更の受付期限を過ぎています。' };
    const menu = findMenuByName_(String(row[4]), reservationStoreId_(row));
    if (!menu) return { ok: false, error: 'メニュー情報を確認できません。' };
    const endTime = formatTime_(new Date(toDate_(date, startTime).getTime() + menu.duration * 60000));
    const slots = listAvailableSlots_(date, menu.duration, String(row[12] || ''), code, storeId);
    const slot = slots.find((item) => item.time === startTime);
    if (!slot || !slot.available || !isReservationSlotAvailable_(date, startTime, endTime, code, storeId)) {
      return { ok: false, error: 'この時間は先に予約が入りました。別の時間を選択してください。' };
    }

    const oldStart = `${formatCellDate_(row[1])} ${formatCellTime_(row[2])}`;
    const newStart = `${date} ${startTime}`;
    const oldStartDate = toDate_(formatCellDate_(row[1]), formatCellTime_(row[2]));
    const oldEndDate = toDate_(formatCellDate_(row[1]), formatCellTime_(row[3]));
    const newStartDate = toDate_(date, startTime);
    const newEndDate = new Date(newStartDate.getTime() + menu.duration * 60000);
    const calendar = getCalendar_(storeId);
    const event = calendar && row[12] ? calendar.getEventById(String(row[12])) : null;
    let calendarChanged = false;
    let eventId = String(row[12] || '');
    try {
      if (event) {
        event.setTime(newStartDate, newEndDate);
        calendarChanged = true;
      } else if (calendar) {
        const created = calendar.createEvent(`予約: ${row[7]} / ${row[4]}`, newStartDate, newEndDate);
        eventId = created.getId();
        calendarChanged = true;
      }
      const sheet = getLedgerSheet_('Reservations');
      sheet.getRange(target.rowNumber, 2, 1, 3).setValues([[date, startTime, endTime]]);
      sheet.getRange(target.rowNumber, 13).setValue(eventId);
      const changedAt = new Date();
      const isLastMinuteChange = formatDate_(changedAt) === formatCellDate_(row[1]);
      sheet.getRange(target.rowNumber, 22, 1, 3).setValues([[isLastMinuteChange, isLastMinuteChange ? changedAt : '', isLastMinuteChange ? false : Boolean(row[23])]]);
      appendBookingHistory_({
        code,
        customerId: customer.row[0],
        action: 'updated',
        oldStartAt: oldStart,
        oldEndAt: `${formatCellDate_(row[1])} ${formatCellTime_(row[3])}`,
        newStartAt: newStart,
        newEndAt: `${date} ${endTime}`,
        changedBy: 'customer',
        isLastMinuteChange
      });
      invalidateAvailabilitySnapshot_(storeId);
    } catch (error) {
      if (calendarChanged && event) event.setTime(oldStartDate, oldEndDate);
      throw error;
    }
    sendBookingChangeEmail_(String(row[18] || customer.row[3]), { code, menuName: row[4], oldStart, newStart, newEnd: `${date} ${endTime}`, name: row[7], storeId });
    return { ok: true, code, date, startTime, endTime };
  } catch (error) {
    console.error(error);
    return { ok: false, error: '予約変更に失敗しました。元の予約は維持されています。' };
  } finally {
    lock.releaseLock();
  }
}

function cancelCustomerBooking(input) {
  const customer = getCustomerBySession_(input.sessionToken);
  if (!customer) return { ok: false, error: 'ログインの有効期限が切れています。再度認証してください。' };
  const code = String(input.code || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const target = findOwnedReservation_(code, customer);
    if (!target) return { ok: false, error: '予約が見つかりません。' };
    const row = target.row;
    const features = getFeatureFlags_(reservationStoreId_(row));
    if (!features.allowCancel) return { ok: false, error: 'オンラインキャンセルは現在受け付けていません。' };
    if (['キャンセル','却下','施術済み'].includes(row[11])) return { ok: false, error: 'この予約はキャンセルできません。' };
    const start = toDate_(formatCellDate_(row[1]), formatCellTime_(row[2]));
    if (start.getTime() - Date.now() < getBookingPolicy_(reservationStoreId_(row)).cancelHours * 60 * 60000) return { ok: false, error: 'オンラインキャンセルの受付期限を過ぎています。' };
    deleteCalendarEvent_(String(row[12] || ''), reservationStoreId_(row));
    const sheet = getLedgerSheet_('Reservations');
    const cancelledAt = new Date();
    sheet.getRange(target.rowNumber, 12).setValue('キャンセル');
    sheet.getRange(target.rowNumber, RESERVATION_COLUMN.statusCode).setValue('cancelled');
    sheet.getRange(target.rowNumber, 21).setValue(cancelledAt);
    appendBookingHistory_({ code, customerId: customer.row[0], action: 'cancelled', oldStartAt: `${formatCellDate_(row[1])} ${formatCellTime_(row[2])}`, oldEndAt: `${formatCellDate_(row[1])} ${formatCellTime_(row[3])}`, changedBy: 'customer', isLastMinuteChange: false });
    invalidateAvailabilitySnapshot_(reservationStoreId_(row));
    sendBookingCancellationEmail_(String(row[18] || customer.row[3]), { code, menuName: row[4], startAt: `${formatCellDate_(row[1])} ${formatCellTime_(row[2])}`, name: row[7], storeId: reservationStoreId_(row) });
    return { ok: true, code };
  } catch (error) {
    console.error(error);
    return { ok: false, error: 'キャンセルに失敗しました。' };
  } finally {
    lock.releaseLock();
  }
}

function saveBookingPolicy(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const storeId = resolveStoreId_(input.storeId || input.store || DEFAULT_STORE_ID);
  const changeHours = Math.min(168, Math.max(0, Number(input.changeHours) || 0));
  const cancelHours = Math.min(168, Math.max(0, Number(input.cancelHours) || 0));
  const props = PropertiesService.getScriptProperties();
  props.setProperty('CHANGE_DEADLINE_HOURS', String(changeHours));
  props.setProperty('CANCEL_DEADLINE_HOURS', String(cancelHours));
  writeStoreSetting_(storeId, 'change_deadline_hours', changeHours);
  writeStoreSetting_(storeId, 'cancel_deadline_hours', cancelHours);
  const googleClientId = String(input.googleClientId || '').trim();
  if (googleClientId) props.setProperty('GOOGLE_CLIENT_ID', googleClientId);
  else props.deleteProperty('GOOGLE_CLIENT_ID');
  writeStoreSetting_(storeId, 'google_client_id', googleClientId);
  return { ok: true, policy: getBookingPolicy_(storeId), app: getPublicConfig_(storeId) };
}

function acknowledgeLastMinuteChange(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const code = String(input.code || '').trim();
  const target = findReservationByCode_(code);
  if (!target) return { ok: false, error: '予約が見つかりません。' };
  getLedgerSheet_('Reservations').getRange(target.rowNumber, 24).setValue(true);
  return { ok: true, code };
}

function getBookingDetails(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const code = String(input.code || '').trim();
  const target = findReservationByCode_(code);
  if (!target) return { ok: false, error: '予約が見つかりません。' };
  return { ok: true, reservation: reservationView_(target.row), history: readBookingHistory_(code) };
}

function createBlock(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const storeId = resolveStoreId_(input.storeId || input.store || DEFAULT_STORE_ID);
  const date = String(input.date || '');
  const startTime = String(input.startTime || '');
  const endTime = String(input.endTime || '');
  const title = String(input.title || '院都合で予約不可').trim();
  const reason = String(input.reason || '').trim();
  if (!isDate_(date) || !isTime_(startTime) || !isTime_(endTime) || toMinutes_(startTime) >= toMinutes_(endTime)) {
    return { ok: false, error: '日時の指定が不正です。' };
  }
  const calendar = getCalendar_(storeId);
  const event = calendar ? calendar.createEvent(`予約不可: ${title}`, toDate_(date, startTime), toDate_(date, endTime), {
    description: ['院都合ブロック', reason ? `理由: ${reason}` : ''].filter(Boolean).join('\n')
  }) : null;
  appendBlock_({
    blockId: generateBlockId_(),
    date,
    startTime,
    endTime,
    title,
    reason,
    eventId: event ? event.getId() : '',
    storeId
  });
  invalidateAvailabilitySnapshot_(storeId);
  return { ok: true };
}

function cancelReservation(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const code = String(input.code || '');
  const sheet = getLedgerSheet_('Reservations');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === code) {
      if (['キャンセル','却下','施術済み'].includes(values[i][11])) return { ok:false, error:'この予約はキャンセルできません。' };
      const eventId = values[i][12];
      deleteCalendarEvent_(eventId, reservationStoreId_(values[i]));
      const cancelledAt = new Date();
      sheet.getRange(i + 1, 12).setValue('キャンセル');
      sheet.getRange(i + 1, RESERVATION_COLUMN.statusCode).setValue('cancelled');
      sheet.getRange(i + 1, 21).setValue(cancelledAt);
      appendBookingHistory_({ code, customerId: values[i][19] || '', action: 'cancelled', oldStartAt: `${formatCellDate_(values[i][1])} ${formatCellTime_(values[i][2])}`, oldEndAt: `${formatCellDate_(values[i][1])} ${formatCellTime_(values[i][3])}`, changedBy: 'admin', isLastMinuteChange: false });
      invalidateAvailabilitySnapshot_(reservationStoreId_(values[i]));
      sendBookingCancellationEmail_(String(values[i][18] || ''), { code, menuName: values[i][4], startAt: `${formatCellDate_(values[i][1])} ${formatCellTime_(values[i][2])}`, name: values[i][7], storeId: reservationStoreId_(values[i]) });
      return { ok: true };
    }
  }
  return { ok: false, error: '予約が見つかりません。' };
}

function updateBookingStatus(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const code = String(input.code || '').trim();
  const statusMap = {
    pending: '未確認',
    confirmed: '確定',
    done: '施術済み',
    cancelled: 'キャンセル',
    rejected: '却下',
    change_requested: '変更申請'
  };
  const status = statusMap[String(input.status || '')];
  if (!code || !status) return { ok: false, error: '予約番号または状態が不正です。' };
  const sheet = getLedgerSheet_('Reservations');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === code) {
      if (['キャンセル','却下','施術済み'].includes(values[i][11])) return { ok:false, error:'処理済みです。予約一覧を更新してください。' };
      if (status === '却下' && values[i][11] !== '未確認') return { ok:false, error:'未確認の予約のみ却下できます。' };
      if (status === 'キャンセル') return cancelReservation(input);
      if (status === '却下') deleteCalendarEvent_(values[i][12], reservationStoreId_(values[i]));
      sheet.getRange(i + 1, 12).setValue(status);
      sheet.getRange(i + 1, RESERVATION_COLUMN.statusCode).setValue(String(input.status || ''));
      if (status === 'キャンセル' || status === '却下') invalidateAvailabilitySnapshot_(reservationStoreId_(values[i]));
      return { ok: true, code, status };
    }
  }
  return { ok: false, error: '予約が見つかりません。' };
}

function deleteBlock(input) {
  if (!adminLogin(input.pin)) return { ok: false, error: 'PINが違います。' };
  const blockId = String(input.blockId || '');
  const sheet = getLedgerSheet_('Blocks');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === blockId) {
      const eventId = values[i][6];
      deleteCalendarEvent_(eventId, resolveStoreId_(values[i][8]));
      sheet.deleteRow(i + 1);
      invalidateAvailabilitySnapshot_(resolveStoreId_(values[i][8]));
      return { ok: true };
    }
  }
  return { ok: false, error: 'ブロックが見つかりません。' };
}

function listAvailableSlots_(dateStr, durationMin, ignoreEventId, ignoreCode, storeId, allowToday) {
  ignoreEventId = String(ignoreEventId || '');
  ignoreCode = String(ignoreCode || '');
  const config = getRuntimeConfig_(storeId);
  const date = toDate_(dateStr, '00:00');
  const dow = date.getDay();
  const hours = config.businessHours[dow];
  if (!hours) return [];

  const today = startOfDay_(new Date());
  if (date < today || (date.getTime() === today.getTime() && !allowToday)) return [];

  const open = toMinutes_(hours.open);
  const close = toMinutes_(hours.close);
  const minBookingMinute = date.getTime() === today.getTime()
    ? new Date().getHours() * 60 + new Date().getMinutes() + 60
    : 0;
  const snapshot = getAvailabilitySnapshot_(config.storeId);
  const events = snapshot.events.filter((event) => event.date === dateStr);
  const reservationRows = snapshot.reservations.filter((reservation) => reservation.date === dateStr && reservation.code !== ignoreCode);
  const blockRows = snapshot.blocks.filter((block) => block.date === dateStr);

  const slots = [];
  for (let t = open; t + durationMin <= close; t += config.slotStepMinutes) {
    const slotEnd = t + durationMin;
    const time = toHHMM_(t);
    if (t < minBookingMinute) {
      slots.push({ time, available: false, reason: '受付終了' });
      continue;
    }
    const conflict = events.find((event) => event.id !== ignoreEventId && !(slotEnd <= event.startMin || t >= event.endMin));
    const block = blockRows.find((blockRow) => !(slotEnd <= blockRow.startMin || t >= blockRow.endMin));
    const reservationConflict = reservationRows.some((row) => {
      return !(slotEnd <= row.startMin || t >= row.endMin);
    });
    if (conflict || block || reservationConflict) {
      slots.push({ time, available: false, reason: conflict ? conflict.reason : block ? (block.title || '予約不可') : '満枠' });
      continue;
    }
    slots.push({ time, available: true });
  }
  return slots;
}

function getAvailabilitySnapshot_(storeId) {
  const cacheKey = `${AVAILABILITY_SNAPSHOT_CACHE_KEY}-${resolveStoreId_(storeId)}`;
  const cache = CacheService.getScriptCache();
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      console.error(error);
      cache.remove(cacheKey);
    }
  }

  const snapshot = buildAvailabilitySnapshot_(storeId);
  try {
    cache.put(cacheKey, JSON.stringify(snapshot), 21600);
  } catch (error) {
    console.error(error);
  }
  return snapshot;
}

function invalidateAvailabilitySnapshot_(storeId) {
  const cache = CacheService.getScriptCache();
  cache.remove(`${AVAILABILITY_SNAPSHOT_CACHE_KEY}-${resolveStoreId_(storeId)}`);
}

function buildAvailabilitySnapshot_(storeId) {
  const config = getRuntimeConfig_(storeId);
  const currentStoreId = config.storeId;
  const today = startOfDay_(new Date());
  const todayStr = formatDate_(today);
  const endDate = new Date(today.getTime() + (config.bookingWindowDays + 2) * 86400000);
  const reservationsSheet = getLedgerSheet_('Reservations');
  const reservationRows = reservationsSheet.getLastRow() < 2
    ? []
    : reservationsSheet.getRange(2, 1, reservationsSheet.getLastRow() - 1, RESERVATION_HEADERS.length).getValues();
  const features = getFeatureFlags_(currentStoreId);
  const reservations = reservationRows.filter((row) => {
    const date = formatCellDate_(row[1]);
    const statusCode = reservationStatusCode_(row);
    return row[0] && reservationStoreId_(row) === currentStoreId && statusCode !== 'cancelled' && statusCode !== 'rejected'
      && (features.holdPendingSlot || statusCode !== 'pending')
      && date && date >= todayStr && toDate_(date, '00:00') < endDate;
  }).map((row) => ({
    code: String(row[0]),
    date: formatCellDate_(row[1]),
    startMin: toMinutes_(formatCellTime_(row[2])),
    endMin: toMinutes_(formatCellTime_(row[3]))
  }));

  const blocksSheet = getLedgerSheet_('Blocks');
  const blockRows = blocksSheet.getLastRow() < 2
    ? []
    : blocksSheet.getRange(2, 1, blocksSheet.getLastRow() - 1, 9).getValues();
  const blocks = blockRows.filter((row) => {
    const date = formatCellDate_(row[1]);
    return row[0] && resolveStoreId_(row[8]) === currentStoreId && date && date >= todayStr && toDate_(date, '00:00') < endDate;
  }).map((row) => ({
    date: formatCellDate_(row[1]),
    startMin: toMinutes_(formatCellTime_(row[2])),
    endMin: toMinutes_(formatCellTime_(row[3])),
    title: String(row[4] || '予約不可')
  }));

    const calendar = getCalendar_(currentStoreId);
  const events = calendar ? calendar.getEvents(today, endDate).map((event) => ({
    id: event.getId(),
    date: formatDate_(event.getStartTime()),
    startMin: event.isAllDayEvent() ? 0 : event.getStartTime().getHours() * 60 + event.getStartTime().getMinutes(),
    endMin: event.isAllDayEvent() ? 1440 : event.getEndTime().getHours() * 60 + event.getEndTime().getMinutes(),
    reason: event.isAllDayEvent() ? '予約不可' : eventReason_(event)
  })) : [];
  return { reservations, blocks, events, builtAt: new Date().toISOString() };
}

function listCalendarEvents_(start, end, storeId) {
  const calendar = getCalendar_(storeId);
  if (!calendar) return [];
  return calendar.getEvents(start, end).map((event) => ({
    id: event.getId(),
    title: event.getTitle(),
    date: formatDate_(event.getStartTime()),
    startTime: formatTime_(event.getStartTime()),
    endTime: formatTime_(event.getEndTime())
  }));
}

function eventOverlaps_(event, dateStr, startMin, endMin) {
  if (event.isAllDayEvent()) return true;
  const eventDate = formatDate_(event.getStartTime());
  if (eventDate !== dateStr) return false;
  const eventStart = event.getStartTime().getHours() * 60 + event.getStartTime().getMinutes();
  const eventEnd = event.getEndTime().getHours() * 60 + event.getEndTime().getMinutes();
  return !(endMin <= eventStart || startMin >= eventEnd);
}

function eventReason_(event) {
  if (!event) return '予約不可';
  const title = event.getTitle();
  if (title.indexOf('予約不可') === 0) return title.replace(/^予約不可:\s*/, '') || '予約不可';
  if (title.indexOf('予約:') === 0) return '満枠';
  return '予約不可';
}

function getPublicConfig_(storeId) {
  const config = getRuntimeConfig_(storeId);
  const lineSettings = getLineSettings_();
  return {
    storeId: config.storeId,
    clinicName: config.clinicName,
    lineUrl: config.lineUrl,
    tel: config.tel,
    menus: config.menus,
    bookingWindowDays: config.bookingWindowDays,
    calendarId: config.calendarId,
    timezone: config.timezone,
    businessHours: config.businessHours,
    features: getFeatureFlags_(config.storeId),
    googleClientId: getGoogleClientId_(config.storeId),
    liffId: lineSettings.liffId,
    adminLiffId: lineSettings.adminLiffId
  };
}

function getGoogleClientId_(storeId) {
  const settings = readStoreSettings_(storeId);
  return settings.google_client_id || PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || '';
}

function getCalendar_(storeId) {
  const config = getRuntimeConfig_(storeId);
  const legacyCalendarId = PropertiesService.getScriptProperties().getProperty('CALENDAR_ID') || '';
  const calendarId = config.calendarId || legacyCalendarId;
  if (!calendarId) return null;
  const calendar = CalendarApp.getCalendarById(calendarId);
  if (!calendar) throw new Error('Googleカレンダーが見つかりません。カレンダーIDと共有設定を確認してください。');
  return calendar;
}

function getAdminPin_() {
  return PropertiesService.getScriptProperties().getProperty('ADMIN_PIN') || '';
}

function getLineSettings_() {
  const props = PropertiesService.getScriptProperties();
  return {
    liffId: props.getProperty('LIFF_ID') || '',
    adminLiffId: props.getProperty('ADMIN_LIFF_ID') || '',
    channelAccessToken: props.getProperty('LINE_CHANNEL_ACCESS_TOKEN') || '',
    adminLineUserId: props.getProperty('ADMIN_LINE_USER_ID') || '',
    adminLineDisplayName: props.getProperty('ADMIN_LINE_DISPLAY_NAME') || ''
  };
}

function getLineSettingsForAdmin_() {
  const settings = getLineSettings_();
  return {
    liffId: settings.liffId,
    adminLiffId: settings.adminLiffId,
    hasChannelAccessToken: Boolean(settings.channelAccessToken),
    adminLineUserId: settings.adminLineUserId,
    adminLineDisplayName: settings.adminLineDisplayName
  };
}

function getLedgerSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const existingId = props.getProperty('LEDGER_SPREADSHEET_ID');
  if (existingId) {
    const existing = SpreadsheetApp.openById(existingId);
    ensureConfigurationSheetsIfNeeded_(existing);
    return existing;
  }
  const ss = SpreadsheetApp.create('予約システム台帳');
  props.setProperty('LEDGER_SPREADSHEET_ID', ss.getId());
  setupLedgerSheet_(ss, 'Reservations', [...RESERVATION_HEADERS]);
  setupLedgerSheet_(ss, 'Blocks', [
    'ブロックID', '日付', '開始', '終了', '表示名', '理由', 'カレンダーEventID', '作成日時', 'store_id'
  ]);
  setupLedgerSheet_(ss, 'Customers', [...CUSTOMER_HEADERS]);
  setupLedgerSheet_(ss, 'AuthCodes', [...AUTH_CODE_HEADERS]);
  setupLedgerSheet_(ss, 'CustomerSessions', [...SESSION_HEADERS]);
  setupLedgerSheet_(ss, 'BookingHistory', [...HISTORY_HEADERS]);
  ensureConfigurationSheets_(ss);
  props.setProperty(`CONFIGURATION_SCHEMA_INITIALIZED_${ss.getId()}`, '1');
  return ss;
}

function getLedgerSheet_(name) {
  const ss = getLedgerSpreadsheet_();
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  const wasEmpty = sheet.getLastRow() === 0;
  if (wasEmpty) {
    if (name === 'Reservations') {
      sheet.appendRow([...RESERVATION_HEADERS]);
    } else if (name === 'Customers') {
      sheet.appendRow([...CUSTOMER_HEADERS]);
    } else if (name === 'AuthCodes') {
      sheet.appendRow([...AUTH_CODE_HEADERS]);
    } else if (name === 'CustomerSessions') {
      sheet.appendRow([...SESSION_HEADERS]);
    } else if (name === 'BookingHistory') {
      sheet.appendRow([...HISTORY_HEADERS]);
    } else {
      sheet.appendRow(['ブロックID', '日付', '開始', '終了', '表示名', '理由', 'カレンダーEventID', '作成日時', 'store_id']);
    }
  }
  if (name === 'Reservations' && sheet.getMaxColumns() < RESERVATION_HEADERS.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), RESERVATION_HEADERS.length - sheet.getMaxColumns());
  }
  if (name === 'Blocks' && sheet.getMaxColumns() < 9) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 9 - sheet.getMaxColumns());
    sheet.getRange(1, 9).setValue('store_id');
  }
  if (name === 'Customers' && sheet.getMaxColumns() < CUSTOMER_HEADERS.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), CUSTOMER_HEADERS.length - sheet.getMaxColumns());
    sheet.getRange(1, CUSTOMER_HEADERS.length).setValue('store_id');
  }
  const schemaCacheKey = `${LEDGER_SCHEMA_CACHE_PREFIX}${name}`;
  const schemaCache = CacheService.getScriptCache();
  if (wasEmpty || !schemaCache.get(schemaCacheKey)) {
    if (name === 'Reservations') {
      [['顧客ID', 20], ['キャンセル日時', 21], ['直前変更', 22], ['直前変更日時', 23], ['管理確認済み', 24], ['受付リクエストID', 25], ['store_id', 26], ['source', 27], ['status_code', 28]].forEach(([header, column]) => {
        if (sheet.getRange(1, column).getValue() !== header) sheet.getRange(1, column).setValue(header);
      });
      sheet.getRange(1, 9, sheet.getMaxRows(), 1).setNumberFormat('@');
      ensureReservationSchema_();
    }
    if (name === 'Customers') {
      if (sheet.getRange(1, 12).getValue() !== 'メール確認日時') sheet.getRange(1, 12).setValue('メール確認日時');
      sheet.getRange(1, 3, sheet.getMaxRows(), 1).setNumberFormat('@');
    }
    if (name === 'BookingHistory') {
      ['変更前終了日時', '変更後終了日時', '直前変更'].forEach((header, index) => {
        if (sheet.getRange(1, 10 + index).getValue() !== header) sheet.getRange(1, 10 + index).setValue(header);
      });
    }
    schemaCache.put(schemaCacheKey, '1', 21600);
  }
  return sheet;
}

function setupLedgerSheet_(ss, name, headers) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.clear();
  sheet.appendRow(headers);
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);
}

function appendReservation_(row) {
  const sheet = getLedgerSheet_('Reservations');
  const values = [[
    row.code, row.date, row.startTime, row.endTime, row.menuName, row.duration, row.price, row.name, String(row.phone || ''),
    row.visit, row.notes, row.status, row.eventId, new Date(), row.lineDisplayName, row.lineUserId, row.notificationStatus, row.notificationError, row.email, row.customerId || '', row.cancelledAt || '', Boolean(row.isLastMinuteChange), row.lastMinuteChangedAt || '', row.adminAcknowledged !== false, row.requestId || '', resolveStoreId_(row.storeId), normalizeBookingSource_(row.source, row.lineUserId), reservationStatusCode_(row.status)
  ]];
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, values[0].length).setValues(values);
  sheet.getRange(nextRow, 9).setNumberFormat('@');
}

function getCustomerSummary_(storeId) {
  return { count: readCustomerRecords_(storeId).length };
}

function readCustomerRecords_(storeId) {
  const sheet = getLedgerSheet_('Customers');
  if (sheet.getLastRow() < 2) return [];
  const currentStoreId = resolveStoreId_(storeId);
  const includeAllStores = storeId === '*';
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, CUSTOMER_HEADERS.length).getValues()
    .map((row, index) => ({ row, rowNumber: index + 2 }))
    .filter((item) => item.row[0] && (includeAllStores || resolveStoreId_(item.row[12]) === currentStoreId));
}

function readCustomers_(storeId) {
  return readCustomerRecords_(storeId).map((item) => ({
    id: item.row[0],
    name: item.row[1],
    phone: normalizePhone_(item.row[2]),
    email: normalizeEmail_(item.row[3]),
    visitCount: Number(item.row[5]) || 0,
    firstVisitDate: formatCellDate_(item.row[6]),
    lastVisitDate: formatCellDate_(item.row[7]),
    emailVerified: Boolean(item.row[11])
  })).reverse();
}

function registerCustomerFromBooking_(input) {
  const sheet = getLedgerSheet_('Customers');
  const storeId = resolveStoreId_(input.storeId);
  const match = findCustomerRecord_(readCustomerRecords_(storeId), { ...input, storeId });
  const now = new Date();
  const phone = normalizePhone_(input.phone);
  const email = normalizeEmail_(input.email);
  const visitDate = String(input.visitDate || '');
  if (match) {
    const current = match.row;
    sheet.getRange(match.rowNumber, 1, 1, CUSTOMER_HEADERS.length).setValues([[
      current[0],
      input.name || current[1],
      phone || current[2],
      email || current[3],
      input.lineUserId || current[4],
      (Number(current[5]) || 0) + 1,
      current[6] || visitDate,
      visitDate || current[7],
      input.notes || current[8],
      current[9] || now,
      now,
      current[11] || '',
      current[12] || storeId
    ]]);
    sheet.getRange(match.rowNumber, 3).setNumberFormat('@');
    return { id: current[0] };
  }

  const id = generateCustomerId_();
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, CUSTOMER_HEADERS.length).setValues([[
    id, input.name || '', phone, email, input.lineUserId || '', 1, visitDate, visitDate, input.notes || '', now, now, '', storeId
  ]]);
  sheet.getRange(nextRow, 3).setNumberFormat('@');
  return { id };
}

function upsertImportedCustomer_(input) {
  const sheet = getLedgerSheet_('Customers');
  const storeId = resolveStoreId_(input.storeId);
  const match = findCustomerRecord_(readCustomerRecords_(storeId), { ...input, storeId });
  const now = new Date();
  const phone = normalizePhone_(input.phone);
  const email = normalizeEmail_(input.email);
  if (match) {
    const current = match.row;
    sheet.getRange(match.rowNumber, 1, 1, CUSTOMER_HEADERS.length).setValues([[
      current[0],
      input.name || current[1],
      phone || current[2],
      email || current[3],
      input.lineUserId || current[4],
      input.visitCount !== '' ? input.visitCount : current[5],
      input.firstVisitDate || current[6],
      input.lastVisitDate || current[7],
      input.notes || current[8],
      current[9] || now,
      now,
      current[11] || '',
      current[12] || storeId
    ]]);
    sheet.getRange(match.rowNumber, 3).setNumberFormat('@');
    return { action: 'updated', id: current[0] };
  }

  const id = generateCustomerId_();
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, CUSTOMER_HEADERS.length).setValues([[
    id, input.name, phone, email, input.lineUserId, input.visitCount === '' ? 0 : input.visitCount,
    input.firstVisitDate, input.lastVisitDate, input.notes, now, now, '', storeId
  ]]);
  sheet.getRange(nextRow, 3).setNumberFormat('@');
  return { action: 'inserted', id };
}

function findCustomerRecord_(records, input) {
  const phone = normalizePhone_(input.phone);
  const email = normalizeEmail_(input.email);
  const storeId = resolveStoreId_(input.storeId);
  if (!phone && !email) return null;
  return records.find((item) => {
    const rowPhone = normalizePhone_(item.row[2]);
    const rowEmail = normalizeEmail_(item.row[3]);
    return resolveStoreId_(item.row[12]) === storeId && ((phone && rowPhone === phone) || (email && rowEmail === email));
  }) || null;
}

function linkReservationsToCustomers_() {
  const sheet = getLedgerSheet_('Reservations');
  const records = readCustomerRecords_();
  if (sheet.getLastRow() < 2 || !records.length) return 0;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, RESERVATION_HEADERS.length).getValues();
  let linked = 0;
  rows.forEach((row, index) => {
    if (!row[0] || row[19]) return;
    const match = findCustomerRecord_(records, { phone: row[8], email: row[18] });
    if (!match) return;
    sheet.getRange(index + 2, 20).setValue(match.row[0]);
    linked += 1;
  });
  return linked;
}

function parseCustomerImport_(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const rows = [];
  const invalidRows = [];
  lines.forEach((line, index) => {
    const cells = line.includes('\t') ? line.split('\t') : line.split(',');
    if (index === 0 && /名前|氏名/.test(cells[0]) && /電話/.test(cells[1] || '')) return;
    const name = String(cells[0] || '').trim();
    const phone = String(cells[1] || '').trim();
    const email = String(cells[2] || '').trim();
    if (!name || (!phone && !email)) {
      invalidRows.push(index + 1);
      return;
    }
    rows.push({
      name,
      phone,
      email,
      lineUserId: String(cells[3] || '').trim(),
      visitCount: String(cells[4] || '').trim() === '' ? '' : Math.max(0, Number(cells[4]) || 0),
      firstVisitDate: normalizeImportDate_(cells[5]),
      lastVisitDate: normalizeImportDate_(cells[6]),
      notes: String(cells[7] || '').trim()
    });
  });
  return { rows, invalidRows };
}

function normalizeImportDate_(value) {
  const raw = String(value || '').trim().replace(/\//g, '-');
  return /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw)
    ? raw.split('-').map((part, index) => index === 0 ? part : part.padStart(2, '0')).join('-')
    : '';
}

function normalizePhone_(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return '';
  const hasPlus = raw.startsWith('+');
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (!hasPlus && digits.length === 10) return `0${digits}`;
  return hasPlus ? `+${digits}` : digits;
}

function normalizeEmail_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function findCustomerByEmail_(email, storeId) {
  return readCustomerRecords_(storeId || '*').find((item) => normalizeEmail_(item.row[3]) === email) || null;
}

function customerView_(row) {
  return {
    id: row[0],
    storeId: resolveStoreId_(row[12]),
    name: row[1],
    phone: normalizePhone_(row[2]),
    email: normalizeEmail_(row[3]),
    visitCount: Number(row[5]) || 0,
    firstVisitDate: formatCellDate_(row[6]),
    lastVisitDate: formatCellDate_(row[7]),
    emailVerified: Boolean(row[11])
  };
}

function getCustomerBySession_(sessionToken) {
  const token = String(sessionToken || '').trim();
  if (!token) return null;
  const sheet = getLedgerSheet_('CustomerSessions');
  const rows = sheet.getDataRange().getValues();
  const now = Date.now();
  for (let i = rows.length - 1; i >= 1; i -= 1) {
    const row = rows[i];
    if (row[0] !== hashValue_(token) || new Date(row[2]).getTime() <= now) continue;
    sheet.getRange(i + 1, 5).setValue(new Date());
    const customer = readCustomerRecords_('*').find((item) => item.row[0] === row[1]);
    return customer || null;
  }
  return null;
}

function readCustomerBookings_(customer) {
  const sheet = getLedgerSheet_('Reservations');
  if (sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, RESERVATION_HEADERS.length).getValues();
  return rows.filter((row) => {
    if (!row[0]) return false;
    if (String(row[19] || '') === String(customer.row[0])) return true;
    return normalizeEmail_(row[18]) === normalizeEmail_(customer.row[3]) && normalizePhone_(row[8]) === normalizePhone_(customer.row[2]);
  }).map((row) => customerBookingView_(row));
}

function customerBookingView_(row) {
  const storeId = reservationStoreId_(row);
  const policy = getBookingPolicy_(storeId);
  const features = getFeatureFlags_(storeId);
  const start = toDate_(formatCellDate_(row[1]), formatCellTime_(row[2]));
  const hoursUntil = (start.getTime() - Date.now()) / 3600000;
  return {
    code: String(row[0]),
    eventId: String(row[12] || ''),
    date: formatCellDate_(row[1]),
    startTime: formatCellTime_(row[2]),
    endTime: formatCellTime_(row[3]),
    menuName: String(row[4]),
    status: String(row[11] || ''),
    customerName: String(row[7] || ''),
    customerPhone: normalizePhone_(row[8]),
    customerEmail: normalizeEmail_(row[18]),
    changeAllowed: features.allowChange && (features.allowSameDayChange || formatCellDate_(row[1]) !== formatDate_(new Date())) && !['キャンセル','却下','施術済み'].includes(row[11]) && hoursUntil >= policy.changeHours,
    cancelAllowed: features.allowCancel && !['キャンセル','却下','施術済み'].includes(row[11]) && hoursUntil >= policy.cancelHours
  };
}

function findOwnedReservation_(code, customer) {
  const sheet = getLedgerSheet_('Reservations');
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (String(row[0]) !== code) continue;
    const owned = String(row[19] || '') === String(customer.row[0])
      || (normalizeEmail_(row[18]) === normalizeEmail_(customer.row[3]) && normalizePhone_(row[8]) === normalizePhone_(customer.row[2]));
    return owned ? { row, rowNumber: i + 1 } : null;
  }
  return null;
}

function getBookingPolicy_(storeId) {
  const settings = readStoreSettings_(storeId);
  const props = PropertiesService.getScriptProperties();
  const changeRaw = settings.change_deadline_hours || props.getProperty('CHANGE_DEADLINE_HOURS');
  const cancelRaw = settings.cancel_deadline_hours || props.getProperty('CANCEL_DEADLINE_HOURS');
  return {
    changeHours: changeRaw === null ? 12 : Math.min(168, Math.max(0, Number(changeRaw) || 0)),
    cancelHours: cancelRaw === null ? 24 : Math.min(168, Math.max(0, Number(cancelRaw) || 0))
  };
}

function isReservationSlotAvailable_(dateStr, startTime, endTime, ignoreCode, storeId) {
  const startMin = toMinutes_(startTime);
  const endMin = toMinutes_(endTime);
  return !readReservationRowsForDate_(dateStr, ignoreCode, storeId).some((row) => {
    const rowStart = toMinutes_(formatCellTime_(row[2]));
    const rowEnd = toMinutes_(formatCellTime_(row[3]));
    return !(endMin <= rowStart || startMin >= rowEnd);
  });
}

function findBlockConflict_(dateStr, startTime, endTime, storeId) {
  return findBlockConflictInRows_(readBlockRowsForDate_(dateStr, storeId), startTime, endTime);
}

function readReservationRowsForDate_(dateStr, ignoreCode, storeId) {
  const sheet = getLedgerSheet_('Reservations');
  if (sheet.getLastRow() < 2) return [];
  const currentStoreId = resolveStoreId_(storeId);
  const features = getFeatureFlags_(currentStoreId);
  return sheet.getDataRange().getValues().slice(1).filter((row) => row[0]
    && reservationStoreId_(row) === currentStoreId
    && String(row[0]) !== ignoreCode
    && reservationStatusCode_(row) !== 'cancelled'
    && reservationStatusCode_(row) !== 'rejected'
    && (features.holdPendingSlot || reservationStatusCode_(row) !== 'pending')
    && formatCellDate_(row[1]) === dateStr);
}

function readBlockRowsForDate_(dateStr, storeId) {
  const sheet = getLedgerSheet_('Blocks');
  if (sheet.getLastRow() < 2) return [];
  const currentStoreId = resolveStoreId_(storeId);
  return sheet.getDataRange().getValues().slice(1).filter((row) => row[0] && resolveStoreId_(row[8]) === currentStoreId && formatCellDate_(row[1]) === dateStr);
}

function findBlockConflictInRows_(rows, startTime, endTime) {
  const startMin = toMinutes_(startTime);
  const endMin = toMinutes_(endTime);
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowStart = toMinutes_(formatCellTime_(row[2]));
    const rowEnd = toMinutes_(formatCellTime_(row[3]));
    if (!(endMin <= rowStart || startMin >= rowEnd)) return { title: String(row[4] || '予約不可') };
  }
  return null;
}

function appendBookingHistory_(input) {
  getLedgerSheet_('BookingHistory').appendRow([
    Utilities.getUuid(), input.code, input.customerId || '', input.action || '', input.oldStartAt || '', input.newStartAt || '', input.changedBy || 'system', new Date(), input.note || '', input.oldEndAt || '', input.newEndAt || '', Boolean(input.isLastMinuteChange)
  ]);
}

function hashValue_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return bytes.map((byte) => (`0${(byte < 0 ? byte + 256 : byte).toString(16)}`).slice(-2)).join('');
}

function findMenuByName_(name, storeId) {
  const configured = getRuntimeConfig_(storeId).menus.find((menu) => menu.name === name);
  if (configured) return configured;
  // Keep historical sample reservations editable after the generic defaults are installed.
  return [
    { id: 'legacy-first', name: '初診（カウンセリング込み）', duration: 60, price: 6500 },
    { id: 'legacy-om50', name: 'オーダーメイド施術 50分', duration: 50, price: 5500 },
    { id: 'legacy-om80', name: 'オーダーメイド施術 80分', duration: 80, price: 8800 },
    { id: 'legacy-om110', name: 'オーダーメイド施術 110分', duration: 110, price: 12000 }
  ].find((menu) => menu.name === name) || null;
}

function sendBookingChangeEmail_(email, booking) {
  if (!isEmail_(email)) return;
  try {
    const config = getRuntimeConfig_(booking.storeId);
    MailApp.sendEmail({
      to: email,
      subject: `【${config.clinicName}】予約変更のお知らせ`,
      body: `${booking.name} 様\n\n予約内容を変更しました。\n\n変更前\n${booking.oldStart}\n\n変更後\n${booking.newStart}〜${booking.newEnd}\n\n予約番号: ${booking.code}\n\n予約確認: ${getMypageUrl_(booking.storeId)}`,
      name: config.clinicName
    });
  } catch (error) {
    console.error(error);
  }
}

function sendBookingCancellationEmail_(email, booking) {
  if (!isEmail_(email)) return;
  try {
    const config = getRuntimeConfig_(booking.storeId);
    MailApp.sendEmail({
      to: email,
      subject: `【${config.clinicName}】予約キャンセルのお知らせ`,
      body: `${booking.name} 様\n\n以下の予約をキャンセルしました。\n\n${booking.startAt}\n${booking.menuName}\n\n予約番号: ${booking.code}\n\n予約確認: ${getMypageUrl_(booking.storeId)}`,
      name: config.clinicName
    });
  } catch (error) {
    console.error(error);
  }
}

function getMypageUrl_(storeId) {
  return `${ScriptApp.getService().getUrl()}?page=mypage&store=${encodeURIComponent(resolveStoreId_(storeId))}`;
}

function findReservationByCode_(code) {
  const sheet = getLedgerSheet_('Reservations');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i += 1) {
    if (String(values[i][0]) === code) return { row: values[i], rowNumber: i + 1 };
  }
  return null;
}

function findReservationByRequestId_(requestId) {
  const sheet = getLedgerSheet_('Reservations');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i += 1) {
    if (String(values[i][24] || '') === requestId && !['キャンセル','却下'].includes(values[i][11])) return { row: values[i], rowNumber: i + 1 };
  }
  return null;
}

function reservationView_(row) {
  return {
    code: String(row[0]),
    date: formatCellDate_(row[1]),
    startTime: formatCellTime_(row[2]),
    endTime: formatCellTime_(row[3]),
    menuName: String(row[4] || ''),
    duration: Number(row[5]) || 0,
    price: Number(row[6]) || 0,
    name: String(row[7] || ''),
    phone: normalizePhone_(row[8]),
    visit: String(row[9] || ''),
    notes: String(row[10] || ''),
    status: String(row[11] || ''),
    eventId: String(row[12] || ''),
    email: normalizeEmail_(row[18]),
    customerId: String(row[19] || ''),
    cancelledAt: formatCellDateTime_(row[20]),
    isLastMinuteChange: Boolean(row[21]),
    lastMinuteChangedAt: formatCellDateTime_(row[22]),
    lastMinuteChangedDate: formatCellDate_(row[22]),
    adminAcknowledged: row[23] === '' ? true : Boolean(row[23]),
    storeId: reservationStoreId_(row),
    source: reservationSource_(row),
    statusCode: reservationStatusCode_(row)
  };
}

function getAdminDashboard_(reservations) {
  const today = formatDate_(new Date());
  const activeToday = reservations.filter((reservation) => reservation.date === today && !['キャンセル','却下'].includes(reservation.status));
  const lastMinuteToday = reservations.filter((reservation) => reservation.isLastMinuteChange && reservation.lastMinuteChangedDate === today);
  const cancelledToday = reservations.filter((reservation) => reservation.cancelledAt && reservation.cancelledAt.slice(0, 10) === today);
  return {
    todayCount: activeToday.length,
    lastMinuteTodayCount: lastMinuteToday.length,
    unacknowledgedTodayCount: lastMinuteToday.filter((reservation) => !reservation.adminAcknowledged).length,
    cancelledTodayCount: cancelledToday.length
  };
}

function readBookingHistory_(code) {
  const rows = getLedgerSheet_('BookingHistory').getDataRange().getValues().slice(1);
  return rows.filter((row) => !code || String(row[1]) === code).map((row) => ({
    historyId: String(row[0] || ''),
    code: String(row[1] || ''),
    customerId: String(row[2] || ''),
    action: String(row[3] || ''),
    oldStartAt: String(row[4] || ''),
    newStartAt: String(row[5] || ''),
    changedBy: String(row[6] || ''),
    changedAt: formatCellDateTime_(row[7]),
    note: String(row[8] || ''),
    oldEndAt: String(row[9] || ''),
    newEndAt: String(row[10] || ''),
    isLastMinuteChange: Boolean(row[11])
  })).reverse();
}

function appendBlock_(row) {
  getLedgerSheet_('Blocks').appendRow([
    row.blockId, row.date, row.startTime, row.endTime, row.title, row.reason, row.eventId, new Date(), resolveStoreId_(row.storeId)
  ]);
}

function readReservations_(storeId) {
  const rows = getLedgerSheet_('Reservations').getDataRange().getValues().slice(1);
  const currentStoreId = resolveStoreId_(storeId);
  return rows.filter((row) => row[0] && reservationStoreId_(row) === currentStoreId).map((row) => ({
    ...reservationView_(row),
    lineDisplayName: row[14],
    notificationStatus: row[16]
  })).reverse();
}

function sendBookingEmail_(email, booking) {
  try {
    const config = getRuntimeConfig_(booking.storeId);
    const isEnglish = booking.language === 'en';
    const subject = isEnglish
      ? `[${config.clinicName}] Appointment Request Received`
      : `【${config.clinicName}】予約受付のお知らせ`;
    const body = isEnglish
      ? [
          `Dear ${booking.name},`,
          '',
          'Thank you for your appointment request.',
          '',
          `Booking ID: ${booking.code}`,
          `Menu: ${menuNameForEmail_(booking.menuName, 'en')}`,
          `Date and time: ${booking.date} ${booking.startTime}-${booking.endTime}`,
          '',
          'We will contact you if confirmation or additional information is needed.',
          `To review, change, or cancel your appointment: ${getMypageUrl_(booking.storeId)}`,
          '',
          config.clinicName
        ].join('\n')
      : [
          `${booking.name} 様`,
          '',
          `${config.clinicName}です。ご予約を受け付けました。`,
          '',
          `予約番号: ${booking.code}`,
          `メニュー: ${booking.menuName}`,
          `日時: ${booking.date} ${booking.startTime}〜${booking.endTime}`,
          '',
          '院側で確認後、必要に応じてご連絡します。',
          `予約内容の確認・変更・キャンセル: ${getMypageUrl_(booking.storeId)}`,
          '',
          config.clinicName
        ].join('\n');
    MailApp.sendEmail({
      to: email,
      subject,
      body,
      name: config.clinicName
    });
    return { status: 'メール送信済み', error: '' };
  } catch (error) {
    return { status: 'メール送信失敗', error: error.message || String(error) };
  }
}

function notifyBooking_(customerLineUserId, booking) {
  const settings = getLineSettings_();
  if (!settings.channelAccessToken) {
    return { status: '未送信（Channel access token未設定）', error: '' };
  }
  const customerText = [
    `${APP_CONFIG.clinicName}です。ご予約を受け付けました。`,
    '',
    `予約番号: ${booking.code}`,
    `メニュー: ${booking.menuName}`,
    `日時: ${booking.date} ${booking.startTime}〜${booking.endTime}`,
    '',
    '院側で確認後、必要に応じてご連絡します。'
  ].join('\n');
  const adminText = [
    '新しい予約が入りました。',
    '',
    `予約番号: ${booking.code}`,
    `お客様: ${booking.name}`,
    booking.lineDisplayName ? `LINE表示名: ${booking.lineDisplayName}` : '',
    `電話: ${booking.phone || '-'}`,
    `メニュー: ${booking.menuName}`,
    `日時: ${booking.date} ${booking.startTime}〜${booking.endTime}`
  ].filter(Boolean).join('\n');

  const results = [];
  if (customerLineUserId) {
    results.push(sendLinePush_(customerLineUserId, customerText));
  } else {
    results.push({ ok: false, skipped: true, error: 'お客様LINE userId未取得' });
  }
  if (settings.adminLineUserId) {
    results.push(sendLinePush_(settings.adminLineUserId, adminText));
  } else {
    results.push({ ok: false, skipped: true, error: '院側通知先未設定' });
  }

  const errors = results.filter((r) => !r.ok && !r.skipped).map((r) => r.error);
  const skipped = results.filter((r) => r.skipped).map((r) => r.error);
  if (errors.length) return { status: '一部失敗', error: errors.join(' / ') };
  if (skipped.length) return { status: '一部未送信', error: skipped.join(' / ') };
  return { status: '送信済み', error: '' };
}

function handleLineWebhookEvent_(event) {
  if (!event || event.type !== 'message' || !event.message || event.message.type !== 'text') return;
  const text = String(event.message.text || '').trim();
  const userId = event.source && event.source.userId ? String(event.source.userId) : '';
  if (!userId) return;

  if (text === '管理登録') {
    const props = PropertiesService.getScriptProperties();
    props.setProperty('ADMIN_LINE_USER_ID', userId);
    props.setProperty('ADMIN_LINE_DISPLAY_NAME', 'Webhook登録済み');
    replyLineMessage_(event.replyToken, [
      '院側通知先として登録しました。',
      '',
      '今後、新しい予約が入るとこのLINEに通知します。'
    ].join('\n'));
    return;
  }

  if (text === '管理解除') {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty('ADMIN_LINE_USER_ID') === userId) {
      props.deleteProperty('ADMIN_LINE_USER_ID');
      props.deleteProperty('ADMIN_LINE_DISPLAY_NAME');
      replyLineMessage_(event.replyToken, '院側通知先の登録を解除しました。');
    }
    return;
  }
}

function replyLineMessage_(replyToken, text) {
  const token = getLineSettings_().channelAccessToken;
  if (!replyToken || !token) return { ok: false, skipped: true };
  try {
    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: `Bearer ${token}` },
      payload: JSON.stringify({
        replyToken,
        messages: [{ type: 'text', text }]
      }),
      muteHttpExceptions: true
    });
    const status = res.getResponseCode();
    if (status >= 200 && status < 300) return { ok: true };
    return { ok: false, error: `${status}: ${res.getContentText()}` };
  } catch (error) {
    return { ok: false, error: error.message || String(error) };
  }
}

function sendLinePush_(to, text) {
  try {
    const token = getLineSettings_().channelAccessToken;
    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: `Bearer ${token}` },
      payload: JSON.stringify({
        to,
        messages: [{ type: 'text', text }]
      }),
      muteHttpExceptions: true
    });
    const status = res.getResponseCode();
    if (status >= 200 && status < 300) return { ok: true };
    return { ok: false, error: `${status}: ${res.getContentText()}` };
  } catch (error) {
    return { ok: false, error: error.message || String(error) };
  }
}

function readBlocks_(storeId) {
  const rows = getLedgerSheet_('Blocks').getDataRange().getValues().slice(1);
  const currentStoreId = resolveStoreId_(storeId);
  return rows.filter((row) => row[0] && resolveStoreId_(row[8]) === currentStoreId).map((row) => ({
    blockId: row[0],
    date: formatCellDate_(row[1]),
    startTime: formatCellTime_(row[2]),
    endTime: formatCellTime_(row[3]),
    title: row[4],
    reason: row[5]
  }));
}

function deleteCalendarEvent_(eventId, storeId) {
  if (!eventId) return;
  const calendar = getCalendar_(storeId);
  if (!calendar) return;
  const event = calendar.getEventById(eventId);
  if (event) event.deleteEvent();
}

function findMenu_(menuId, storeId) {
  return getRuntimeConfig_(storeId).menus.find((menu) => menu.id === menuId);
}

function menuNameForLang_(menu, language) {
  if (language !== 'en') return menu.name;
  const names = {
    first: 'Initial consultation',
    standard50: 'Standard service 50 min',
    standard80: 'Standard service 80 min',
    standard110: 'Standard service 110 min',
    om50: 'Custom treatment 50 min',
    om80: 'Custom treatment 80 min',
    om110: 'Custom treatment 110 min'
  };
  return names[menu.id] || menu.name;
}

function menuNameForEmail_(menuName, language) {
  if (language !== 'en') return menuName;
  const names = {
    '初診（カウンセリング込み）': 'Initial consultation',
    'オーダーメイド施術 50分': 'Custom treatment 50 min',
    'オーダーメイド施術 80分': 'Custom treatment 80 min',
    'オーダーメイド施術 110分': 'Custom treatment 110 min'
  };
  return names[menuName] || menuName;
}

function generateCode_() {
  return `RES-${Utilities.formatDate(new Date(), APP_CONFIG.timezone, 'yyyyMMdd')}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function generateBlockId_() {
  return `BL-${Utilities.formatDate(new Date(), APP_CONFIG.timezone, 'yyyyMMddHHmmss')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function generateCustomerId_() {
  return `CUS-${Utilities.formatDate(new Date(), APP_CONFIG.timezone, 'yyyyMMdd')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function toDate_(dateStr, timeStr) {
  const parts = dateStr.split('-').map(Number);
  const time = timeStr.split(':').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2], time[0], time[1], 0, 0);
}

function startOfDay_(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toMinutes_(time) {
  const parts = time.split(':').map(Number);
  return parts[0] * 60 + parts[1];
}

function toHHMM_(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function formatDate_(date) {
  return Utilities.formatDate(date, APP_CONFIG.timezone, 'yyyy-MM-dd');
}

function formatTime_(date) {
  return Utilities.formatDate(date, APP_CONFIG.timezone, 'HH:mm');
}

function formatCellDate_(value) {
  return value instanceof Date ? formatDate_(value) : String(value || '');
}

function formatCellTime_(value) {
  return value instanceof Date ? formatTime_(value) : String(value || '');
}

function formatCellDateTime_(value) {
  return value instanceof Date ? Utilities.formatDate(value, APP_CONFIG.timezone, 'yyyy-MM-dd HH:mm') : String(value || '');
}

function formatPrice_(price) {
  return `¥${Number(price).toLocaleString('ja-JP')}`;
}

function isDate_(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function isTime_(value) {
  return /^\d{2}:\d{2}$/.test(value);
}

// ---- デモ用の架空データ ----
/*
 * デモ用の架空データ。サーバー側の関数と同じスコープで実行する（build.js が連結する）。
 * 治療院名・氏名・電話・メールはすべて架空。日付は「今日」を基準に毎回作る。
 */
var DEMO_ADMIN_PIN_ = '246810';
var DEMO_STORE_NAME_ = 'はり・きゅう整体 ことのは';
var DEMO_GOOGLE_CLIENT_ID_ = 'demo-client-id.apps.example.com';

// 0=日曜 … 6=土曜。木曜は午後のみ、日曜は午前のみ
var DEMO_BUSINESS_HOURS_ = {
  0: { open: '09:00', close: '13:00' },
  1: { open: '10:00', close: '19:00' },
  2: { open: '10:00', close: '19:00' },
  3: { open: '10:00', close: '19:00' },
  4: { open: '13:00', close: '19:00' },
  5: { open: '10:00', close: '19:00' },
  6: { open: '09:00', close: '17:00' }
};

// id は英語表示の訳（menuTranslations）と合わせている
var DEMO_MENUS_ = [
  { id: 'first', name: '初回（問診・カウンセリング込み）', duration: 60, price: 6600 },
  { id: 'standard50', name: '鍼灸コース 50分', duration: 50, price: 5500 },
  { id: 'standard80', name: '鍼灸＋整体コース 80分', duration: 80, price: 8800 },
  { id: 'standard110', name: 'じっくり全身ケア 110分', duration: 110, price: 12100 }
];

var DEMO_CUSTOMERS_ = [
  { key: 'yamada', name: '山田 花子', phone: '09000000001', email: 'hanako.yamada@example.com', memo: '肩こり・眼精疲労。強めの刺激は苦手', verified: true, login: true, note: '次回の予約あり・来院履歴あり' },
  { key: 'suzuki', name: '鈴木 一郎', phone: '09000000002', email: 'ichiro.suzuki@example.com', memo: '腰痛（デスクワーク）', verified: false, login: true, note: '承認待ちの予約あり' },
  { key: 'tanaka', name: '田中 美咲', phone: '09000000003', email: 'misaki.tanaka@example.com', memo: '', verified: false },
  { key: 'higa', name: '比嘉 さくら', phone: '09000000004', email: 'sakura.higa@example.com', memo: '産後の骨盤ケア希望', verified: true },
  { key: 'miyagi', name: '宮城 健', phone: '09000000005', email: 'ken.miyagi@example.com', memo: 'ゴルフ後の背中の張り', verified: false },
  { key: 'sato', name: '佐藤 次郎', phone: '09000000006', email: 'jiro.sato@example.com', memo: '', verified: false }
];

function seedDemo_() {
  var props = PropertiesService.getScriptProperties();
  var ss = getLedgerSpreadsheet_(); // 本番と同じ処理で台帳（各シート）を作る
  props.setProperty('ADMIN_PIN', DEMO_ADMIN_PIN_);
  props.setProperty('DEMO_SEEDED_ON', formatDate_(new Date())); // demo.js が日付が変わったら作り直すための印

  // 店舗・メニュー・設定
  ss.getSheetByName('stores').getRange(2, 2, 1, 3).setValues([[DEMO_STORE_NAME_, 'Asia/Tokyo', 'demo-calendar']]);
  var services = ss.getSheetByName('services');
  services.clear();
  services.appendRow(SERVICE_HEADERS);
  DEMO_MENUS_.forEach(function (m) { services.appendRow([m.id, DEFAULT_STORE_ID, m.name, m.duration, m.price, true, new Date()]); });
  writeStoreSetting_(DEFAULT_STORE_ID, 'business_hours', JSON.stringify(DEMO_BUSINESS_HOURS_));
  writeStoreSetting_(DEFAULT_STORE_ID, 'approval_required', 'true');
  writeStoreSetting_(DEFAULT_STORE_ID, 'booking_window_days', '14');
  writeStoreSetting_(DEFAULT_STORE_ID, 'google_client_id', DEMO_GOOGLE_CLIENT_ID_);

  var today = startOfDay_(new Date());
  var now = new Date();
  function day(offset) { return new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset); }
  function ymd(offset) { return formatDate_(day(offset)); }
  function hoursOf(offset) { return DEMO_BUSINESS_HOURS_[day(offset).getDay()]; }
  // 営業開始から offsetMin 分後に始まる枠（閉店を超える場合は閉店に収まるよう前にずらす）
  function startAt(offset, offsetMin, duration) {
    var h = hoursOf(offset);
    var open = toMinutes_(h.open);
    var close = toMinutes_(h.close);
    var start = open + offsetMin;
    if (start + duration > close) start = Math.floor((close - duration) / 30) * 30;
    return toHHMM_(Math.max(open, start));
  }
  function menu(id) { return DEMO_MENUS_.filter(function (m) { return m.id === id; })[0]; }
  function stamp(offset, hm) { return toDate_(ymd(offset), hm); }

  // 顧客
  var customers = {};
  var custSheet = getLedgerSheet_('Customers');
  DEMO_CUSTOMERS_.forEach(function (c, i) {
    var id = 'CUS-DEMO-' + String(i + 1).padStart(3, '0');
    customers[c.key] = { id: id, name: c.name, phone: c.phone, email: c.email, visits: [] };
    var created = day(-60 + i * 5);
    custSheet.appendRow([id, c.name, c.phone, c.email, '', 0, '', '', c.memo, created, created, c.verified ? day(-3) : '', DEFAULT_STORE_ID]);
  });

  var calendar = getCalendar_(DEFAULT_STORE_ID);
  var seq = 0;
  function reserve(spec) {
    var c = customers[spec.customer];
    var m = menu(spec.menu);
    var date = ymd(spec.day);
    var startTime = spec.time || startAt(spec.day, spec.at || 0, m.duration);
    var endTime = toHHMM_(toMinutes_(startTime) + m.duration);
    var createdAt = spec.createdAt || stamp(spec.day - 4, '21:15');
    seq += 1;
    var code = 'RES-' + Utilities.formatDate(createdAt, APP_CONFIG.timezone, 'yyyyMMdd') + '-D' + String(seq).padStart(3, '0') + 'K';
    var cancelled = spec.status === 'キャンセル';
    var event = !cancelled && calendar ? calendar.createEvent('予約: ' + c.name + ' / ' + m.name, toDate_(date, startTime), toDate_(date, endTime), { description: '予約番号: ' + code }) : null;
    appendReservation_({
      code: code, date: date, startTime: startTime, endTime: endTime, menuName: m.name, duration: m.duration, price: m.price,
      name: c.name, email: c.email, phone: c.phone, visit: spec.first ? '初めて' : '2回目以降', notes: spec.notes || '',
      status: spec.status, eventId: event ? event.getId() : '', lineUserId: '', lineDisplayName: spec.lineName || '',
      notificationStatus: 'メール送信済み', notificationError: '', customerId: c.id,
      cancelledAt: cancelled ? (spec.cancelledAt || stamp(spec.day - 2, '18:40')) : '',
      isLastMinuteChange: Boolean(spec.lastMinute), lastMinuteChangedAt: spec.lastMinute ? new Date(now.getTime() - 40 * 60000) : '',
      adminAcknowledged: !spec.lastMinute, requestId: 'demo-request-' + seq, storeId: DEFAULT_STORE_ID, source: spec.source || 'WEB'
    });
    var sheet = getLedgerSheet_('Reservations');
    sheet.getRange(sheet.getLastRow(), 14).setValue(createdAt);
    appendBookingHistory_({ code: code, customerId: c.id, action: 'created', changedBy: spec.source === 'PHONE' || spec.source === 'ADMIN' ? 'admin' : 'customer', newStartAt: date + ' ' + startTime, newEndAt: date + ' ' + endTime, isLastMinuteChange: false });
    if (spec.lastMinute) {
      appendBookingHistory_({ code: code, customerId: c.id, action: 'updated', changedBy: 'customer', oldStartAt: date + ' ' + spec.lastMinute, oldEndAt: date + ' ' + toHHMM_(toMinutes_(spec.lastMinute) + m.duration), newStartAt: date + ' ' + startTime, newEndAt: date + ' ' + endTime, isLastMinuteChange: true });
    }
    if (cancelled) {
      appendBookingHistory_({ code: code, customerId: c.id, action: 'cancelled', changedBy: spec.cancelledBy || 'customer', oldStartAt: date + ' ' + startTime, oldEndAt: date + ' ' + endTime, isLastMinuteChange: false });
    }
    if (spec.status === '施術済み' || spec.day >= 0 && !cancelled) c.visits.push(date);
  }

  // 過去の来院
  reserve({ customer: 'yamada', menu: 'first', day: -26, at: 60, status: '施術済み', first: true, notes: '肩こりと目の疲れがつらいです。', createdAt: stamp(-30, '22:05') });
  reserve({ customer: 'miyagi', menu: 'standard80', day: -11, at: 240, status: '施術済み', first: true, notes: 'ゴルフのあと背中が張ります。', source: 'LINE', lineName: 'けん' });
  reserve({ customer: 'suzuki', menu: 'standard50', day: -8, at: 120, status: 'キャンセル', cancelledAt: stamp(-9, '19:20') });
  reserve({ customer: 'higa', menu: 'standard80', day: -5, at: 30, status: '施術済み', source: 'PHONE' });
  reserve({ customer: 'yamada', menu: 'standard50', day: -3, at: 180, status: '施術済み' });
  // 今日の予約（1件は当日に時間変更があり、管理画面で「直前変更・未確認」として目立つ）
  reserve({ customer: 'higa', menu: 'standard50', day: 0, at: 0, status: '確定', source: 'PHONE', createdAt: stamp(-6, '11:30') });
  reserve({ customer: 'sato', menu: 'standard80', day: 0, at: 90, status: '確定', lastMinute: startAt(0, 210, 80), createdAt: stamp(-3, '20:10') });
  reserve({ customer: 'miyagi', menu: 'standard50', day: 0, at: 180, status: '未確認', source: 'LINE', lineName: 'けん', notes: '前回と同じ内容でお願いします。', createdAt: new Date(now.getTime() - 2 * 3600000) });
  // これからの予約（承認待ちを含む）
  reserve({ customer: 'suzuki', menu: 'first', day: 1, at: 60, status: '未確認', first: true, notes: '長時間のデスクワークで腰が痛みます。', createdAt: new Date(now.getTime() - 5 * 3600000) });
  reserve({ customer: 'tanaka', menu: 'standard80', day: 2, at: 0, status: '未確認', first: true, notes: '首から肩にかけて重だるいです。鍼は初めてです。', createdAt: new Date(now.getTime() - 26 * 3600000) });
  reserve({ customer: 'yamada', menu: 'standard50', day: 3, at: 120, status: '確定', createdAt: stamp(-3, '18:00') });
  reserve({ customer: 'higa', menu: 'standard110', day: 4, at: 60, status: '確定', source: 'PHONE', createdAt: stamp(-1, '10:20') });
  reserve({ customer: 'miyagi', menu: 'standard80', day: 5, at: 150, status: '確定', source: 'LINE', lineName: 'けん', createdAt: stamp(-2, '23:40') });
  reserve({ customer: 'sato', menu: 'standard50', day: 6, at: 240, status: '確定', source: 'ADMIN', createdAt: stamp(0, '09:10') });
  reserve({ customer: 'tanaka', menu: 'standard50', day: 7, at: 30, status: 'キャンセル', cancelledAt: stamp(-1, '21:00') });
  reserve({ customer: 'suzuki', menu: 'standard80', day: 10, at: 120, status: '確定', createdAt: stamp(-2, '12:45') });

  // 来院回数・初回／最終来院日
  var rows = custSheet.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    var c = customers[DEMO_CUSTOMERS_[r - 1].key];
    var visits = c.visits.sort();
    var past = visits.filter(function (d) { return d <= ymd(0); });
    custSheet.getRange(r + 1, 6, 1, 3).setValues([[past.length, visits[0] || '', past[past.length - 1] || '']]);
  }

  // 院の都合で予約を受け付けない時間（本番と同じ createBlock を使う）
  for (var d = 2; d < 8; d++) {
    var h = hoursOf(d);
    if (toMinutes_(h.close) - toMinutes_(h.open) >= 7 * 60) {
      createBlock({ pin: DEMO_ADMIN_PIN_, storeId: DEFAULT_STORE_ID, date: ymd(d), startTime: '15:00', endTime: '17:00', title: '往診', reason: '近隣の方の往診（デモ）' });
      break;
    }
  }
  // Googleカレンダーに入っている院の予定（終日の臨時休業）
  if (calendar) calendar.createAllDayEvent('臨時休業（研修のため）', day(9));

  invalidateAvailabilitySnapshot_(DEFAULT_STORE_ID);
}

window.__SERVER = {
  api: { getInitialData: getInitialData, saveStoreConfiguration: saveStoreConfiguration, getSlots: getSlots, createBooking: createBooking, sendBookingConfirmation: sendBookingConfirmation, adminLogin: adminLogin, setupAdminPin: setupAdminPin, getAdminData: getAdminData, saveLineSettings: saveLineSettings, registerAdminLineUser: registerAdminLineUser, migrateCustomers: migrateCustomers, requestCustomerOtp: requestCustomerOtp, verifyCustomerOtp: verifyCustomerOtp, loginWithGoogle: loginWithGoogle, getCustomerPortal: getCustomerPortal, updateCustomerProfile: updateCustomerProfile, changeCustomerBooking: changeCustomerBooking, cancelCustomerBooking: cancelCustomerBooking, saveBookingPolicy: saveBookingPolicy, acknowledgeLastMinuteChange: acknowledgeLastMinuteChange, getBookingDetails: getBookingDetails, createBlock: createBlock, cancelReservation: cancelReservation, updateBookingStatus: updateBookingStatus, deleteBlock: deleteBlock },
  seed: seedDemo_,
  adminPin: DEMO_ADMIN_PIN_,
  storeName: DEMO_STORE_NAME_,
  customers: DEMO_CUSTOMERS_.map(function (c) { return { name: c.name, email: c.email, login: Boolean(c.login), note: c.note || '' }; })
};
})(window.__GAS);
