/* 自動生成ファイル（demo/build.js）。本番の Apps Script と同じサーバーコードです。 */
(function (__gas) {
var SpreadsheetApp = __gas.SpreadsheetApp;
var Sheets = __gas.Sheets;
var PropertiesService = __gas.PropertiesService;
var CacheService = __gas.CacheService;
var LockService = __gas.LockService;
var Session = __gas.Session;
var MailApp = __gas.MailApp;
var ScriptApp = __gas.ScriptApp;
var Logger = __gas.Logger;
var Utilities = __gas.Utilities;
var DocumentApp = __gas.DocumentApp;
var HtmlService = __gas.HtmlService;
var ContentService = __gas.ContentService;
var DriveApp = __gas.DriveApp;
// ---- Api.js ----
/**
 * 勤怠管理システム - ブラウザ向け公開 API
 *
 * google.script.run から呼び出してよいのはこのファイルの api* 関数だけ。
 * - 第1引数は必ずセッショントークン（Google 認証の場合は null で可）
 * - ログイン者はサーバー側で決定する（ブラウザから送られる社員IDは使わない）
 * - 戻り値は {success, message, data, errorCode}。Date オブジェクトは含めない
 */

/** API 共通処理: 例外をエラーレスポンスに変換する */
function handleApi_(name, fn) {
  try {
    return successResponse_(fn());
  } catch (error) {
    if (error instanceof AppError_) {
      return errorResponse_(error.message, error.code);
    }
    console.error(name + ' error:', error && error.stack ? error.stack : error);
    return errorResponse_('サーバーでエラーが発生しました。時間をおいて再度お試しください', 'SERVER_ERROR');
  }
}

/** ログイン者情報（画面表示用） */
function buildSessionInfo_(employee, method, mustChangePassword, token) {
  return {
    employee: toPublicEmployee_(employee, false),
    authMethod: method,
    mustChangePassword: !!mustChangePassword,
    token: token || null
  };
}

// ========================================
// 認証
// ========================================

/** 現在のログイン状態。未ログインなら data は null */
function apiGetSession(token) {
  return handleApi_('apiGetSession', function() {
    const user = resolveUser_(token);
    if (!user) return null;
    return buildSessionInfo_(user.employee, user.method, user.mustChangePassword, user.method === 'password' ? token : null);
  });
}

function apiLogin(employeeId, password) {
  return handleApi_('apiLogin', function() {
    if (!employeeId || !password) throw new AppError_('社員IDとパスワードを入力してください', 'INVALID_INPUT');
    const result = login_(employeeId, String(password));
    return buildSessionInfo_(result.employee, 'password', result.mustChangePassword, result.token);
  });
}

function apiLogout(token) {
  return handleApi_('apiLogout', function() {
    destroySession_(token);
    return null;
  });
}

function apiChangePassword(token, currentPassword, newPassword) {
  return handleApi_('apiChangePassword', function() {
    const user = resolveUser_(token);
    if (!user) throw new AppError_('ログインしてください', 'UNAUTHENTICATED');
    const newToken = changePassword_(user, token, currentPassword, newPassword);
    return { token: newToken };
  });
}

/** 管理者: 一時パスワードを発行する */
function apiResetPassword(token, employeeId) {
  return handleApi_('apiResetPassword', function() {
    return resetPassword_(requireUser_(token), employeeId);
  });
}

// ========================================
// ダッシュボード・勤怠
// ========================================

function apiGetDashboard(token) {
  return handleApi_('apiGetDashboard', function() {
    const employee = requireUser_(token);
    const today = todayYmd_();
    const balances = getEmployeeLeaveBalances_(employee.id);
    const paid = balances.filter(function(b) { return isPaidLeaveType_(b.leaveTypeId); })[0] || null;
    return {
      employee: toPublicEmployee_(employee, false),
      today: {
        date: today,
        status: getTodayAttendanceStatus_(employee.id),
        isWorkingDay: isWorkingDay_(today)
      },
      paidLeave: paid,
      leaveObligation: getAnnualLeaveObligation_(employee, today),
      overtime: getOvertimeSummary_(employee),
      pendingCount: getPendingLeaveRequests_(employee).length,
      recentAttendance: getEmployeeAttendance_(employee.id).slice(-5).map(toPublicAttendance_)
    };
  });
}

function apiClockIn(token, note) {
  return handleApi_('apiClockIn', function() {
    return clockIn_(requireUser_(token), 'Web', note);
  });
}

function apiClockOut(token, note) {
  return handleApi_('apiClockOut', function() {
    return clockOut_(requireUser_(token), 'Web', note);
  });
}

/** 月間勤怠。employeeId を省略すると本人（他人は管理者・直属の上長のみ） */
function apiGetMonthlyAttendance(token, yearMonth, employeeId) {
  return handleApi_('apiGetMonthlyAttendance', function() {
    const viewer = requireUser_(token);
    const targetId = employeeId ? normalizeId_(employeeId) : viewer.id;
    if (!canViewEmployee_(viewer, targetId)) throw new AppError_('閲覧権限がありません', 'NO_PERMISSION');
    if (!/^\d{4}\/\d{2}$/.test(String(yearMonth))) throw new AppError_('年月が正しくありません', 'INVALID_INPUT');
    return getMonthlyAttendance_(targetId, yearMonth).map(toPublicAttendance_);
  });
}

function apiUpdateAttendance(token, data) {
  return handleApi_('apiUpdateAttendance', function() {
    return updateAttendanceManual_(requireUser_(token), data);
  });
}

// ========================================
// 休暇
// ========================================

function apiGetLeaveTypes(token) {
  return handleApi_('apiGetLeaveTypes', function() {
    requireUser_(token);
    return getAllLeaveTypes_().map(function(t) {
      return { id: t.id, name: t.name, isPaid: t.isPaid, allowHalfDay: t.allowHalfDay, allowHourly: t.allowHourly };
    });
  });
}

function apiGetMyLeaveRequests(token) {
  return handleApi_('apiGetMyLeaveRequests', function() {
    const employee = requireUser_(token);
    return getEmployeeLeaveRequests_(employee.id)
      .sort(function(a, b) { return a.requestedAt < b.requestedAt ? 1 : -1; })
      .map(toPublicLeaveRequest_);
  });
}

function apiCreateLeaveRequest(token, request) {
  return handleApi_('apiCreateLeaveRequest', function() {
    return createLeaveRequest_(requireUser_(token), request);
  });
}

function apiGetLeaveBalances(token) {
  return handleApi_('apiGetLeaveBalances', function() {
    const employee = requireUser_(token);
    return {
      balances: getEmployeeLeaveBalances_(employee.id),
      obligation: getAnnualLeaveObligation_(employee, todayYmd_())
    };
  });
}

function apiGetPendingRequests(token) {
  return handleApi_('apiGetPendingRequests', function() {
    const employee = requireUser_(token);
    requireRole_(employee, ROLES.MANAGER);
    return getPendingLeaveRequests_(employee);
  });
}

function apiApproveLeaveRequest(token, requestId, comment) {
  return handleApi_('apiApproveLeaveRequest', function() {
    return decideLeaveRequest_(requireUser_(token), requestId, true, comment);
  });
}

function apiRejectLeaveRequest(token, requestId, comment) {
  return handleApi_('apiRejectLeaveRequest', function() {
    return decideLeaveRequest_(requireUser_(token), requestId, false, comment);
  });
}

// ========================================
// 残業・36協定
// ========================================

function apiGetOvertimeSummary(token) {
  return handleApi_('apiGetOvertimeSummary', function() {
    return getOvertimeSummary_(requireUser_(token));
  });
}

// ========================================
// 管理者
// ========================================

function apiGetEmployees(token) {
  return handleApi_('apiGetEmployees', function() {
    requireRole_(requireUser_(token), ROLES.ADMIN);
    return getAllEmployees_().map(function(emp) {
      const result = toPublicEmployee_(emp, true);
      result.hasPassword = !!getCredential_(emp.id);
      return result;
    });
  });
}

function apiGet36Alerts(token) {
  return handleApi_('apiGet36Alerts', function() {
    requireRole_(requireUser_(token), ROLES.ADMIN);
    return checkAll36Agreements_(ymOf_(todayYmd_())).filter(function(r) {
      return r.status !== STATUS.AGREEMENT_36.NORMAL;
    });
  });
}

// ========================================
// 規程・マニュアル
// ========================================

function apiGetDocument(token, docId) {
  return handleApi_('apiGetDocument', function() {
    requireUser_(token);
    const doc = getDocumentById_(docId);
    if (!doc) throw new AppError_('ドキュメントが見つかりません', 'NOT_FOUND');
    if (typeof doc.content === 'string') {
      return {
        id: doc.id,
        title: doc.title,
        description: doc.description || '',
        content: doc.content,
        updatedAt: formatDateTime_(doc.updatedAt)
      };
    }
    if (!/^https:\/\/docs\.google\.com\//.test(doc.url)) {
      throw new AppError_('ドキュメントのURLが未設定です', 'NOT_FOUND');
    }
    return { id: doc.id, title: doc.title, description: doc.description, url: doc.url, updatedAt: formatDateTime_(doc.updatedAt) };
  });
}


// ---- AttendanceService.js ----
/**
 * 勤怠管理システム - 勤怠サービス
 */

const ATTENDANCE_COLUMN_COUNT_ = 16;

function rowToAttendance_(row, rowIndex) {
  const cols = COLUMNS.ATTENDANCE;
  return {
    rowIndex: rowIndex,
    row: row,
    recordId: normalizeId_(row[cols.RECORD_ID]),
    employeeId: normalizeId_(row[cols.EMPLOYEE_ID]),
    date: toYmd_(row[cols.DATE]),
    clockIn: toHm_(row[cols.CLOCK_IN]),
    clockOut: toHm_(row[cols.CLOCK_OUT]),
    breakMinutes: toNumber_(row[cols.BREAK_MINUTES], 0),
    workPatternId: normalizeId_(row[cols.WORK_PATTERN_ID]),
    workType: String(row[cols.WORK_TYPE] || ''),
    scheduledMinutes: toDurationMinutes_(row[cols.SCHEDULED_HOURS], 0),
    actualMinutes: toDurationMinutes_(row[cols.ACTUAL_HOURS], 0),
    overtimeMinutes: toDurationMinutes_(row[cols.OVERTIME_HOURS], 0),
    nightMinutes: toDurationMinutes_(row[cols.NIGHT_HOURS], 0),
    holidayMinutes: toDurationMinutes_(row[cols.HOLIDAY_HOURS], 0),
    note: String(row[cols.NOTE] || ''),
    punchMethod: String(row[cols.PUNCH_METHOD] || ''),
    updatedAt: formatDateTime_(row[cols.UPDATED_AT])
  };
}

/** ブラウザに返す形式（Date を含めない。google.script.run は Date を返せない） */
function toPublicAttendance_(record) {
  return {
    recordId: record.recordId,
    date: record.date,
    clockIn: record.clockIn,
    clockOut: record.clockOut,
    breakMinutes: record.breakMinutes,
    workType: record.workType,
    actualHours: record.clockOut ? formatHm_(record.actualMinutes) : '',
    overtimeHours: record.clockOut ? formatHm_(record.overtimeMinutes) : '',
    nightHours: record.clockOut ? formatHm_(record.nightMinutes) : '',
    holidayHours: record.clockOut ? formatHm_(record.holidayMinutes) : '',
    note: record.note
  };
}

/** 従業員ID → 勤怠記録（日付順）のマップ */
function getAttendanceByEmployee_() {
  return memo_('derived:attendance-by-employee', function() {
    const map = {};
    getSheetRecords_(SHEET_NAMES.ATTENDANCE).forEach(function(r) {
      const record = rowToAttendance_(r.row, r.rowIndex);
      if (!record.employeeId || !record.date) return;
      (map[record.employeeId] = map[record.employeeId] || []).push(record);
    });
    Object.keys(map).forEach(function(id) {
      map[id].sort(function(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.rowIndex - b.rowIndex; });
    });
    return map;
  });
}

function getEmployeeAttendance_(employeeId) {
  return getAttendanceByEmployee_()[normalizeId_(employeeId)] || [];
}

function findAttendance_(employeeId, ymd) {
  return getEmployeeAttendance_(employeeId).filter(function(r) { return r.date === ymd; })[0] || null;
}

function getMonthlyAttendance_(employeeId, yearMonth) {
  return getEmployeeAttendance_(employeeId).filter(function(r) { return ymOf_(r.date) === yearMonth; });
}

/** 打刻・手修正の勤務時間を計算する */
function computeAttendanceTimes_(employee, clockIn, clockOut, breakMinutes, dayOffset, scheduledMinutes) {
  const start = parseHm_(clockIn);
  const end = parseHm_(clockOut) + (dayOffset || 0) * MINUTES_PER_DAY;
  return calcDailyWorkTimes_({
    startMinutes: start,
    endMinutes: end,
    breakMinutes: breakMinutes,
    scheduledMinutes: scheduledMinutes > 0 ? scheduledMinutes : getScheduledMinutes_(employee),
    nightStart: getSettingMinutes_('NIGHT_WORK_START'),
    nightEnd: getSettingMinutes_('NIGHT_WORK_END'),
    dailyRounding: getDailyRoundingMode_(),
    roundingUnit: getSettingNumber_('OVERTIME_UNIT', 15)
  });
}

/** 計算結果を行データに反映する */
function applyTimesToRow_(row, record, times, workType) {
  const cols = COLUMNS.ATTENDANCE;
  row[cols.ACTUAL_HOURS] = formatHm_(times.actualMinutes);
  row[cols.OVERTIME_HOURS] = formatHm_(times.overtimeMinutes);
  row[cols.NIGHT_HOURS] = formatHm_(times.nightMinutes);
  row[cols.HOLIDAY_HOURS] = workType === WORK_TYPES.HOLIDAY_WORK ? formatHm_(times.actualMinutes) : '0:00';
  return row;
}

function getMaxShiftMinutes_() {
  return getSettingNumber_('MAX_SHIFT_HOURS', 24) * 60;
}

/**
 * 退勤打刻の対象となる「勤務中」の記録を探す。
 * 当日の記録を優先し、なければ前日から日付をまたいで勤務中の記録を返す。
 * @return {{record:Object, dayOffset:number}|null}
 */
function findOpenShift_(employeeId, today, nowMinutes) {
  const todayRecord = findAttendance_(employeeId, today);
  if (todayRecord && todayRecord.clockIn && !todayRecord.clockOut) {
    return { record: todayRecord, dayOffset: 0 };
  }
  const yesterday = findAttendance_(employeeId, addDaysYmd_(today, -1));
  if (yesterday && yesterday.clockIn && !yesterday.clockOut) {
    const elapsed = nowMinutes + MINUTES_PER_DAY - parseHm_(yesterday.clockIn);
    if (elapsed <= getMaxShiftMinutes_()) return { record: yesterday, dayOffset: 1 };
  }
  return null;
}

// ========================================
// 打刻
// ========================================

function clockIn_(employee, punchMethod, note) {
  return withLock_(function() {
    const today = todayYmd_();
    const now = nowHm_();
    const existing = findAttendance_(employee.id, today);
    if (existing && existing.clockIn) {
      throw new AppError_('本日は既に出勤打刻済みです', 'ALREADY_CLOCKED_IN');
    }

    const pattern = getWorkPattern_(employee.workPatternId);
    const workType = isWorkingDay_(today) ? WORK_TYPES.NORMAL : WORK_TYPES.HOLIDAY_WORK;
    const cols = COLUMNS.ATTENDANCE;
    let recordId;

    if (existing) {
      // 出勤時刻が空の記録（事前登録など）がある場合はそれを使う
      recordId = existing.recordId;
      const row = copyRow_(existing.row, ATTENDANCE_COLUMN_COUNT_);
      row[cols.CLOCK_IN] = now;
      row[cols.PUNCH_METHOD] = punchMethod;
      row[cols.UPDATED_AT] = formatDateTime_(new Date());
      writeRow_(SHEET_NAMES.ATTENDANCE, existing.rowIndex, row);
    } else {
      recordId = generateId_('ATT');
      appendRow_(SHEET_NAMES.ATTENDANCE, [
        recordId,
        employee.id,
        today,
        now,
        '',
        pattern ? pattern.breakMinutes : 60,
        employee.workPatternId,
        workType,
        pattern ? pattern.scheduledHours : '8:00',
        '', '', '', '',
        sanitizeText_(note, 200),
        punchMethod,
        formatDateTime_(new Date())
      ]);
    }

    return {
      recordId: recordId,
      employeeName: employee.name,
      date: today,
      clockIn: now,
      workType: workType
    };
  });
}

function clockOut_(employee, punchMethod, note) {
  return withLock_(function() {
    const today = todayYmd_();
    const now = nowHm_();
    const shift = findOpenShift_(employee.id, today, parseHm_(now));

    if (!shift) {
      const todayRecord = findAttendance_(employee.id, today);
      if (todayRecord && todayRecord.clockOut) {
        throw new AppError_('本日は既に退勤打刻済みです', 'ALREADY_CLOCKED_OUT');
      }
      throw new AppError_('出勤打刻がありません', 'NOT_CLOCKED_IN');
    }

    const record = shift.record;
    const times = computeAttendanceTimes_(employee, record.clockIn, now, record.breakMinutes, shift.dayOffset, record.scheduledMinutes);
    const cols = COLUMNS.ATTENDANCE;
    const row = copyRow_(record.row, ATTENDANCE_COLUMN_COUNT_);
    row[cols.CLOCK_OUT] = now;
    applyTimesToRow_(row, record, times, record.workType);
    const extraNote = sanitizeText_(note, 200);
    row[cols.NOTE] = record.note && extraNote ? record.note + ' ' + extraNote : (record.note || extraNote);
    row[cols.PUNCH_METHOD] = punchMethod;
    row[cols.UPDATED_AT] = formatDateTime_(new Date());
    writeRow_(SHEET_NAMES.ATTENDANCE, record.rowIndex, row);

    return {
      recordId: record.recordId,
      employeeName: employee.name,
      date: record.date,
      clockIn: record.clockIn,
      clockOut: now,
      actualHours: formatHm_(times.actualMinutes),
      overtimeHours: formatHm_(times.overtimeMinutes)
    };
  });
}

function getTodayAttendanceStatus_(employeeId) {
  const today = todayYmd_();
  const shift = findOpenShift_(employeeId, today, parseHm_(nowHm_()));
  if (shift) {
    return {
      status: 'working',
      message: '勤務中',
      clockIn: (shift.dayOffset === 1 ? '前日 ' : '') + shift.record.clockIn
    };
  }
  const record = findAttendance_(employeeId, today);
  if (!record || !record.clockIn) {
    return { status: 'not_clocked_in', message: '未出勤' };
  }
  return {
    status: 'clocked_out',
    message: '退勤済み',
    clockIn: record.clockIn,
    clockOut: record.clockOut,
    actualHours: formatHm_(record.actualMinutes)
  };
}

// ========================================
// 手修正（変更履歴を残す）
// ========================================

/**
 * 勤怠記録を手動で作成・修正する。
 * @param {Object} editor ログイン者
 * @param {Object} data {employeeId?, date, clockIn, clockOut, breakMinutes?, note?, reason?}
 */
function updateAttendanceManual_(editor, data) {
  const input = data || {};
  const targetId = input.employeeId ? normalizeId_(input.employeeId) : editor.id;
  const target = getEmployeeById_(targetId);
  if (!target) throw new AppError_('従業員が見つかりません', 'EMPLOYEE_NOT_FOUND');
  if (!sameId_(editor.id, target.id) && !isAdmin_(editor)) {
    throw new AppError_('他の従業員の勤怠を修正する権限がありません', 'NO_PERMISSION');
  }

  const date = normalizeYmd_(input.date);
  if (!date) throw new AppError_('日付が正しくありません', 'INVALID_INPUT');
  if (date > todayYmd_()) throw new AppError_('未来の日付の勤怠は登録できません', 'INVALID_INPUT');
  if (!isValidClockTime_(input.clockIn) || !isValidClockTime_(input.clockOut)) {
    throw new AppError_('出勤・退勤時刻は HH:mm 形式で入力してください', 'INVALID_INPUT');
  }
  const clockIn = toHm_(input.clockIn);
  const clockOut = toHm_(input.clockOut);
  const hasBreak = input.breakMinutes !== undefined && input.breakMinutes !== null && input.breakMinutes !== '';
  const breakInput = hasBreak ? Number(input.breakMinutes) : null;
  if (hasBreak && (!Number.isInteger(breakInput) || breakInput < 0 || breakInput > 1440)) {
    throw new AppError_('休憩時間は0〜1440の整数（分）で入力してください', 'INVALID_INPUT');
  }
  const reason = sanitizeText_(input.reason, 200);
  const note = input.note === undefined ? undefined : sanitizeText_(input.note, 200);

  return withLock_(function() {
    const cols = COLUMNS.ATTENDANCE;
    const existing = findAttendance_(target.id, date);
    const now = formatDateTime_(new Date());
    const sheetId = getSheet_(SHEET_NAMES.ATTENDANCE).getSheetId();
    const audit = { employeeId: target.id, date: date, editorId: editor.id, reason: reason, timestamp: now };

    if (existing) {
      const breakMinutes = hasBreak ? breakInput : existing.breakMinutes;
      const times = computeAttendanceTimes_(target, clockIn, clockOut, breakMinutes, 0, existing.scheduledMinutes);
      const row = copyRow_(existing.row, ATTENDANCE_COLUMN_COUNT_);
      row[cols.CLOCK_IN] = clockIn;
      row[cols.CLOCK_OUT] = clockOut;
      row[cols.BREAK_MINUTES] = breakMinutes;
      if (note !== undefined) row[cols.NOTE] = note;
      applyTimesToRow_(row, existing, times, existing.workType);
      row[cols.PUNCH_METHOD] = '手動';
      row[cols.UPDATED_AT] = now;

      const changes = [
        ['出勤', existing.clockIn, clockIn],
        ['退勤', existing.clockOut, clockOut],
        ['休憩(分)', existing.breakMinutes, breakMinutes],
        ['備考', existing.note, note === undefined ? existing.note : note]
      ].filter(function(c) { return String(c[1]) !== String(c[2]); });
      // 既存の識別子、日付、勤務形態や数式など、手修正の対象外のセルをそのまま残す。
      const columnsToUpdate = [
        [cols.CLOCK_IN, cols.BREAK_MINUTES],
        [cols.ACTUAL_HOURS, cols.HOLIDAY_HOURS],
        [note === undefined ? cols.PUNCH_METHOD : cols.NOTE, cols.UPDATED_AT]
      ];
      const requests = columnsToUpdate.map(function([firstColumn, lastColumn]) {
        return {
          updateCells: {
            start: { sheetId: sheetId, rowIndex: existing.rowIndex - 1, columnIndex: firstColumn },
            rows: [attendanceSheetRow_(row.slice(firstColumn, lastColumn + 1))],
            fields: 'userEnteredValue'
          }
        };
      });
      saveManualAttendance_(requests, audit, existing.recordId, changes);
      return { recordId: existing.recordId, created: false };
    }

    const pattern = getWorkPattern_(target.workPatternId);
    const breakMinutes = hasBreak ? breakInput : (pattern ? pattern.breakMinutes : 60);
    const times = computeAttendanceTimes_(target, clockIn, clockOut, breakMinutes, 0, 0);
    const workType = isWorkingDay_(date) ? WORK_TYPES.NORMAL : WORK_TYPES.HOLIDAY_WORK;
    const recordId = generateId_('ATT');
    const row = [
      recordId,
      target.id,
      date,
      clockIn,
      clockOut,
      breakMinutes,
      target.workPatternId,
      workType,
      pattern ? pattern.scheduledHours : '8:00',
      '', '', '', '',
      note || '',
      '手動',
      now
    ];
    applyTimesToRow_(row, null, times, workType);
    saveManualAttendance_(
      [appendAttendanceRowsRequest_(sheetId, [row])],
      audit,
      recordId,
      [['新規作成', '', clockIn + '-' + clockOut]]
    );
    return { recordId: recordId, created: true };
  });
}

/** 勤怠の書き込みと対応する変更履歴を同じ一括リクエストで確定する。 */
function saveManualAttendance_(requests, audit, recordId, changes) {
  if (changes.length > 0) {
    const auditSheet = ensureSheet_(SHEET_NAMES.AUDIT_LOG, SHEET_HEADERS.AUDIT_LOG);
    const rows = changes.map(function([field, before, after]) {
      return [
        audit.timestamp, recordId, audit.employeeId, audit.date, audit.editorId,
        field, String(before), String(after), audit.reason
      ];
    });
    requests.push(appendAttendanceRowsRequest_(auditSheet.getSheetId(), rows));
    // 履歴シートを新規作成した場合に、Sheets API からも参照できるようにする。
    SpreadsheetApp.flush();
  }
  Sheets.Spreadsheets.batchUpdate({ requests: requests }, getSpreadsheet_().getId());
  invalidateSheet_(SHEET_NAMES.ATTENDANCE);
  if (changes.length > 0) invalidateSheet_(SHEET_NAMES.AUDIT_LOG);
}

function appendAttendanceRowsRequest_(sheetId, rows) {
  return {
    appendCells: {
      sheetId: sheetId,
      rows: rows.map(attendanceSheetRow_),
      fields: 'userEnteredValue'
    }
  };
}

function attendanceSheetRow_(row) {
  return {
    values: row.map(function(value) {
      if (value === '' || value === undefined || value === null) return {};
      if (typeof value === 'number') return { userEnteredValue: { numberValue: value } };
      return { userEnteredValue: { stringValue: String(value) } };
    })
  };
}


// ---- Auth.js ----
/**
 * 勤怠管理システム - 認証
 *
 * ログイン者はサーバー側で決定し、ブラウザから送られてくる社員IDは信用しない。
 *
 * 1. Google アカウント: Session.getActiveUser() のメールアドレスが従業員マスタと一致すればログイン扱い
 *    （Google Workspace で同一ドメインのユーザーがアクセスする場合に利用可能）
 * 2. 社員ID＋パスワード: 「認証情報」シートのハッシュと照合し、セッショントークンを発行する
 *    （個人の Gmail アカウントでデプロイしている場合など、メールアドレスを取得できない環境向け）
 */

const AUTH_SESSION_TTL_SECONDS_ = 6 * 60 * 60; // CacheService の上限（6時間）
const AUTH_MAX_FAILURES_ = 5;
const AUTH_LOCK_SECONDS_ = 15 * 60;
const AUTH_HASH_ITERATIONS_ = 1000;
const AUTH_MIN_PASSWORD_LENGTH_ = 8;

// ========================================
// ログイン者の解決
// ========================================

function getGoogleUserEmail_() {
  try {
    return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

/**
 * 現在のリクエストのログイン者を返す。未ログインなら null。
 * @return {{employee:Object, method:string}|null}
 */
function resolveUser_(token) {
  const email = getGoogleUserEmail_();
  if (email) {
    const byEmail = getEmployeeByEmail_(email);
    if (isActiveEmployee_(byEmail)) return { employee: byEmail, method: 'google' };
  }

  const session = readSession_(token);
  if (session) {
    const employee = getEmployeeById_(session.employeeId);
    const credential = getCredential_(session.employeeId);
    // パスワード変更・リセット後は古いセッションを無効にする
    if (isActiveEmployee_(employee) && credential && credential.updatedAt === session.version) {
      return { employee: employee, method: 'password', mustChangePassword: credential.mustChange };
    }
  }
  return null;
}

/** ログイン必須。ログイン者の従業員オブジェクトを返す */
function requireUser_(token) {
  const user = resolveUser_(token);
  if (!user) throw new AppError_('ログインしてください', 'UNAUTHENTICATED');
  if (user.method === 'password' && user.mustChangePassword) {
    throw new AppError_('新しいパスワードを設定してください', 'PASSWORD_CHANGE_REQUIRED');
  }
  return user.employee;
}

function requireRole_(employee, role) {
  if (!hasRole_(employee, role)) throw new AppError_('この操作を行う権限がありません', 'NO_PERMISSION');
}

// ========================================
// セッション
// ========================================

function isValidTokenFormat_(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}

function readSession_(token) {
  if (!isValidTokenFormat_(token)) return null;
  const raw = CacheService.getScriptCache().get('session:' + token);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function createSession_(employeeId, version) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  CacheService.getScriptCache().put(
    'session:' + token,
    JSON.stringify({ employeeId: employeeId, version: version }),
    AUTH_SESSION_TTL_SECONDS_
  );
  return token;
}

function destroySession_(token) {
  if (isValidTokenFormat_(token)) CacheService.getScriptCache().remove('session:' + token);
}

// ========================================
// パスワード
// ========================================

function bytesToHex_(bytes) {
  return bytes.map(function(b) { return ((b + 256) % 256).toString(16).padStart(2, '0'); }).join('');
}

function hashPassword_(password, salt) {
  const saltBytes = Utilities.newBlob(salt).getBytes();
  let digest = Utilities.computeHmacSha256Signature(Utilities.newBlob(String(password)).getBytes(), saltBytes);
  for (let i = 1; i < AUTH_HASH_ITERATIONS_; i++) {
    digest = Utilities.computeHmacSha256Signature(digest, saltBytes);
  }
  return bytesToHex_(digest);
}

/** 長さを揃えて比較する（タイミング差を小さくする） */
function constantTimeEquals_(a, b) {
  const x = String(a);
  const y = String(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/** 紛らわしい文字（0/O, 1/l/I）を除いた一時パスワード */
function generateTemporaryPassword_() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const random = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  let result = '';
  for (let i = 0; i < 12; i++) {
    result += alphabet.charAt(((random[i] + 256) % 256) % alphabet.length);
  }
  return result;
}

function validateNewPassword_(password) {
  const value = String(password || '');
  if (value.length < AUTH_MIN_PASSWORD_LENGTH_) {
    throw new AppError_('パスワードは' + AUTH_MIN_PASSWORD_LENGTH_ + '文字以上にしてください', 'WEAK_PASSWORD');
  }
  if (value.length > 128) {
    throw new AppError_('パスワードが長すぎます', 'WEAK_PASSWORD');
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    throw new AppError_('パスワードには英字と数字の両方を含めてください', 'WEAK_PASSWORD');
  }
}

// ========================================
// 認証情報シート
// ========================================

function getCredentialSheet_() {
  return ensureSheet_(SHEET_NAMES.CREDENTIALS, SHEET_HEADERS.CREDENTIALS);
}

function getCredential_(employeeId) {
  const map = memo_('derived:credentials', function() {
    const result = {};
    const cols = COLUMNS.CREDENTIALS;
    getSheetRecords_(SHEET_NAMES.CREDENTIALS, true).forEach(function(record) {
      const id = normalizeId_(record.row[cols.EMPLOYEE_ID]);
      if (!id || result[id]) return;
      result[id] = {
        employeeId: id,
        salt: String(record.row[cols.SALT]),
        hash: String(record.row[cols.HASH]),
        updatedAt: formatDateTime_(record.row[cols.UPDATED_AT]) + '|' + String(record.row[cols.SALT]).slice(0, 8),
        mustChange: isYes_(record.row[cols.MUST_CHANGE]),
        rowIndex: record.rowIndex
      };
    });
    return result;
  });
  return map[normalizeId_(employeeId)] || null;
}

/** パスワードを保存する（ロック内で呼ぶこと）。保存後のバージョン文字列を返す */
function saveCredential_(employeeId, password, mustChange) {
  getCredentialSheet_();
  const salt = Utilities.getUuid().replace(/-/g, '');
  const row = [
    normalizeId_(employeeId),
    salt,
    hashPassword_(password, salt),
    formatDateTime_(new Date()),
    mustChange ? 'はい' : ''
  ];
  const existing = getCredential_(employeeId);
  if (existing) {
    writeRow_(SHEET_NAMES.CREDENTIALS, existing.rowIndex, row);
  } else {
    appendRow_(SHEET_NAMES.CREDENTIALS, row);
  }
  clearMemo_('derived:credentials');
  return getCredential_(employeeId);
}

// ========================================
// ログイン・パスワード操作
// ========================================

function login_(employeeId, password) {
  const id = sanitizeText_(employeeId, 64);
  const cache = CacheService.getScriptCache();
  const failKey = 'authfail:' + id;
  const failures = parseInt(cache.get(failKey) || '0', 10);
  if (failures >= AUTH_MAX_FAILURES_) {
    throw new AppError_('ログイン失敗が続いたため一時的にロックしています。15分ほどしてから再度お試しください', 'LOCKED');
  }

  const employee = getEmployeeById_(id);
  const credential = getCredential_(id);
  const ok = !!employee && isActiveEmployee_(employee) && !!credential &&
    constantTimeEquals_(hashPassword_(password, credential.salt), credential.hash);

  if (!ok) {
    cache.put(failKey, String(failures + 1), AUTH_LOCK_SECONDS_);
    // ID の存在有無が分からないよう、同じメッセージを返す
    throw new AppError_('社員IDまたはパスワードが正しくありません', 'INVALID_CREDENTIALS');
  }

  cache.remove(failKey);
  return {
    token: createSession_(employee.id, credential.updatedAt),
    employee: employee,
    mustChangePassword: credential.mustChange
  };
}

function changePassword_(user, token, currentPassword, newPassword) {
  validateNewPassword_(newPassword);
  return withLock_(function() {
    const credential = getCredential_(user.employee.id);
    // Google アカウントで本人確認済みの場合は現在のパスワード不要
    const needsCurrent = user.method === 'password' && !!credential;
    if (needsCurrent && !constantTimeEquals_(hashPassword_(currentPassword || '', credential.salt), credential.hash)) {
      throw new AppError_('現在のパスワードが正しくありません', 'INVALID_CREDENTIALS');
    }
    const saved = saveCredential_(user.employee.id, newPassword, false);
    destroySession_(token);
    return user.method === 'password' ? createSession_(user.employee.id, saved.updatedAt) : null;
  });
}

function resetPassword_(admin, targetEmployeeId) {
  requireRole_(admin, ROLES.ADMIN);
  const target = getEmployeeById_(targetEmployeeId);
  if (!target) throw new AppError_('従業員が見つかりません', 'EMPLOYEE_NOT_FOUND');
  const temporary = generateTemporaryPassword_();
  withLock_(function() {
    saveCredential_(target.id, temporary, true);
  });
  return { employeeId: target.id, employeeName: target.name, temporaryPassword: temporary };
}

// ========================================
// 実行元の確認（エディタ実行・トリガー専用関数のガード）
// ========================================

/** スクリプトエディタからオーナーが実行しているか */
function isScriptOwner_() {
  try {
    const active = Session.getActiveUser().getEmail();
    const effective = Session.getEffectiveUser().getEmail();
    return !!active && active === effective;
  } catch (e) {
    return false;
  }
}

/** 本プロジェクトのトリガーから起動されたか */
function isTriggerInvocation_(e) {
  if (!e || typeof e !== 'object' || !e.triggerUid) return false;
  const uid = String(e.triggerUid);
  return ScriptApp.getProjectTriggers().some(function(trigger) {
    return trigger.getUniqueId() === uid;
  });
}

function assertOwner_() {
  if (!isScriptOwner_()) {
    throw new Error('この関数はスクリプトエディタからオーナーのみ実行できます');
  }
}

function assertTriggerOrOwner_(e) {
  if (!isTriggerInvocation_(e) && !isScriptOwner_()) {
    throw new Error('この関数はトリガーまたはスクリプトオーナーのみ実行できます');
  }
}


// ---- DocumentService.js ----
/**
 * ドキュメント管理サービス
 * 規程・マニュアルのデータをスプレッドシート＆Googleドキュメントで管理
 */

/**
 * 全ドキュメントのメタデータを取得
 */
function getAllDocuments_() {
  var sheet = getSpreadsheet_().getSheetByName(SHEET_NAMES.DOCUMENTS);
  if (!sheet) return [];
  
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  var legacy = isLegacyDocumentSheet_(data[0]);
  
  var documents = [];
  for (var i = 1; i < data.length; i++) {
    var doc = rowToDocument_(data[i], legacy);
    if (doc) documents.push(doc);
  }
  return documents;
}

/**
 * ID指定でドキュメントを取得
 */
function getDocumentById_(docId) {
  var sheet = getSpreadsheet_().getSheetByName(SHEET_NAMES.DOCUMENTS);
  if (!sheet) return null;
  
  var data = sheet.getDataRange().getValues();
  var legacy = isLegacyDocumentSheet_(data[0] || []);
  for (var i = 1; i < data.length; i++) {
    if (sameId_(data[i][0], docId)) {
      return rowToDocument_(data[i], legacy);
    }
  }
  return null;
}

/**
 * 行データをドキュメントオブジェクトに変換
 * カラム: ID, タイトル, 説明, GoogleドキュメントURL, 最終更新日
 */
function rowToDocument_(row, legacy) {
  if (!row || !row[0]) return null;
  if (legacy) {
    return {
      id: row[0],
      title: row[1],
      description: '',
      content: String(row[2] || ''),
      url: '',
      updatedAt: row[3] || ''
    };
  }
  return {
    id: row[0],
    title: row[1],
    description: row[2],
    url: row[3] || '',
    updatedAt: row[4] || ''
  };
}

function isLegacyDocumentSheet_(header) {
  return header[2] === 'コンテンツ' && header[3] === '最終更新日';
}

function hasDocumentUrl_(value) {
  return typeof value === 'string' && value.indexOf('/document/d/') > 0 &&
    value.indexOf('PLACEHOLDER') === -1;
}

/**
 * ドキュメント管理シートのセットアップ（メタデータのみ）
 */
function setupDocumentSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.DOCUMENTS);
  
  // 既に存在する場合はスキップ
  if (sheet) {
    var data = sheet.getDataRange().getValues();
    // 旧形式の4列目は更新日。URLで上書きせず、保存済みの本文を利用する。
    if (isLegacyDocumentSheet_(data[0] || [])) return;
    var hasEmptyUrl = false;
    for (var i = 1; i < data.length; i++) {
      if (!hasDocumentUrl_(data[i][3])) { hasEmptyUrl = true; break; }
    }
    if (!hasEmptyUrl) return;
    // URL不足分があればGoogleドキュメント作成へ
    createGoogleDocuments_();
    return;
  }
  
  // 新しいシートを作成
  sheet = ss.insertSheet(SHEET_NAMES.DOCUMENTS);
  
  // ヘッダー行
  var headers = [['ID', 'タイトル', '説明', 'GoogleドキュメントURL', '最終更新日']];
  sheet.getRange(1, 1, 1, headers[0].length).setValues(headers);
  
  // 初期データ（メタデータのみ）
  var documents = [
    ['work-rules', '就業規則', '勤務時間、休日、服務規律など',
     'https://docs.google.com/document/d/WORK_RULES_PLACEHOLDER/edit', '2025/01/15'],
    ['leave-rules', '休暇規程', '有給休暇、特別休暇、育児・介護休暇など',
     'https://docs.google.com/document/d/LEAVE_RULES_PLACEHOLDER/edit', '2025/01/15'],
    ['attendance-manual', '勤怠管理マニュアル', '打刻方法、申請手順、承認フローなど',
     'https://docs.google.com/document/d/ATTENDANCE_MANUAL_PLACEHOLDER/edit', '2025/01/15'],
    ['agreement-36', '36協定について', '残業上限、特別条項、届出について',
     'https://docs.google.com/document/d/AGREEMENT_36_PLACEHOLDER/edit', '2025/02/01'],
    ['telework-rules', 'テレワーク規程', '在宅勤務の申請、勤怠管理、環境整備など',
     'https://docs.google.com/document/d/TELEWORK_RULES_PLACEHOLDER/edit', '2025/01/15'],
    ['faq', 'よくある質問（FAQ）', '勤怠・休暇に関するQ&A',
     'https://docs.google.com/document/d/FAQ_PLACEHOLDER/edit', '2025/01/15']
  ];
  
  sheet.getRange(2, 1, documents.length, headers[0].length).setValues(documents);
  
  // 列幅調整
  sheet.setColumnWidth(1, 200); // ID
  sheet.setColumnWidth(2, 250); // タイトル
  sheet.setColumnWidth(3, 400); // 説明
  sheet.setColumnWidth(4, 400); // URL
  sheet.setColumnWidth(5, 150); // 更新日
  
  // ヘッダー行を太字に
  sheet.getRange(1, 1, 1, headers[0].length).setFontWeight('bold');
  
  // Googleドキュメントを作成
  createGoogleDocuments_();
  
  console.log('ドキュメントシートを作成しました');
}

/**
 * Googleドキュメントを作成し、スプレッドシートにURLを保存
 * ドキュメントの内容はGoogle Apps ScriptのDocumentAppで構築
 */
function createGoogleDocuments_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.DOCUMENTS);
  if (!sheet) return;
  
  var data = sheet.getDataRange().getValues();
  if (data.length < 2 || isLegacyDocumentSheet_(data[0])) return;
  
  var updated = false;
  
  for (var i = 1; i < data.length; i++) {
    var docId = data[i][0];
    var title = data[i][1];
    // 既に有効なURLがある場合はスキップ（プレースホルダーでないかチェック）
    if (hasDocumentUrl_(data[i][3])) continue;
    
    // Googleドキュメントを作成
    var doc = createDocumentContent_(docId, title);
    if (!doc) continue;
    
    // URLをシートに保存
    sheet.getRange(i + 1, 4).setValue(doc.getUrl());
    sheet.getRange(i + 1, 5).setValue(Utilities.formatDate(new Date(), getTimeZone_(), 'yyyy/MM/dd'));
    
    updated = true;
    
    // API呼び出し制限を避けるため少し待機
    Utilities.sleep(1000);
  }
  
  if (updated) {
    console.log('Googleドキュメントを作成しました');
  }
}

/**
 * ドキュメントIDに応じたGoogleドキュメントの内容を作成
 */
/**
 * 安全に見出しスタイルを適用するヘルパー関数
 * DocumentApp.HeadingがV8ランタイムで利用できない場合に備えて
 */
function addHeading_(body, text, level) {
  var para = body.appendParagraph(text);
  try {
    var key = 'HEADING' + level;
    if (DocumentApp.Heading && DocumentApp.Heading[key]) {
      para.setHeading(DocumentApp.Heading[key]);
      return para;
    }
  } catch(e) {}
  // フォールバック: 手動で太字+フォントサイズ
  para.setBold(true);
  var sizes = [0, 24, 18, 14];
  para.setFontSize(sizes[level] || 14);
  return para;
}

function createDocumentContent_(docId, title) {
  try {
    var doc = DocumentApp.create('【勤怠管理システム】' + title);
    var body = doc.getBody();
    
    // タイトル
    addHeading_(body, title, 1);
    try {
      // 可能なら中央揃え
      var lastPara = body.getChild(body.getNumChildren() - 1).asParagraph();
      if (lastPara) lastPara.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    } catch(e) {}
    
    body.appendParagraph(''); // 空行
    
    // 各ドキュメントの内容を構築
    switch (docId) {
      case 'work-rules':
        buildWorkRules_(body);
        break;
      case 'leave-rules':
        buildLeaveRules_(body);
        break;
      case 'attendance-manual':
        buildAttendanceManual_(body);
        break;
      case 'agreement-36':
        buildAgreement36_(body);
        break;
      case 'telework-rules':
        buildTeleworkRules_(body);
        break;
      case 'faq':
        buildFAQ_(body);
        break;
      default:
        body.appendParagraph('（ドキュメント準備中）');
    }
    
    // フッター
    body.appendParagraph('');
    body.appendParagraph('---');
    body.appendParagraph('最終更新: ' + Utilities.formatDate(new Date(), getTimeZone_(), 'yyyy年MM月dd日'));
    body.appendParagraph('勤怠管理システム');
    
    // 共有設定：リンクを知っている人は誰でも閲覧可能
    doc.setSharing(DocumentApp.Access.ANYONE_WITH_LINK, DocumentApp.Permission.VIEW);
    
    return doc;
  } catch (e) {
    console.error('Googleドキュメント作成エラー (' + docId + '): ' + e.message);
    return null;
  }
}

/**
 * 就業規則の内容を構築
 */
function buildWorkRules_(body) {
  addHeading_(body, '第1章 総則', 2);
  
  addHeading_(body, '（目的）', 3);
  body.appendParagraph('第1条 この就業規則は、株式会社XXX（以下「会社」という）の従業員の勤務条件、服務規律その他必要な事項を定めることを目的とします。');
  
  addHeading_(body, '（適用範囲）', 3);
  body.appendParagraph('第2条 この就業規則は、会社に雇用される全ての従業員に適用されます。');
  
  addHeading_(body, '第2章 勤務時間・休憩・休日', 2);
  
  addHeading_(body, '（勤務時間）', 3);
  body.appendParagraph('第3条 始業及び終業の時刻は、次の通りとします。');
  body.appendParagraph('・通常勤務：9:00～18:00（休憩12:00～13:00）');
  body.appendParagraph('・フレックスタイム制：コアタイム 10:00～15:00');
  
  addHeading_(body, '（休憩）', 3);
  body.appendParagraph('第4条 勤務時間が6時間を超える場合は45分以上、8時間を超える場合は60分以上の休憩を取得するものとします。');
  
  addHeading_(body, '（休日）', 3);
  body.appendParagraph('第5条 休日は次の通りとします。');
  body.appendParagraph('・土曜日');
  body.appendParagraph('・日曜日');
  body.appendParagraph('・国民の祝日');
  body.appendParagraph('・年末年始（12月29日～1月3日）');
  body.appendParagraph('・その他会社が指定する日');
  
  addHeading_(body, '第3章 服務規律', 2);
  
  addHeading_(body, '（服務）', 3);
  body.appendParagraph('第6条 従業員は、職務の遂行にあたり、誠実に業務を行うものとします。');
  
  addHeading_(body, '（遵守事項）', 3);
  body.appendParagraph('第7条 従業員は、次の事項を遵守しなければなりません。');
  body.appendParagraph('1. 服務規律を遵守し、職場の秩序を維持すること');
  body.appendParagraph('2. 職務上の秘密を漏洩しないこと');
  body.appendParagraph('3. 会社の施設、物品を適切に使用すること');
  body.appendParagraph('4. ハラスメント行為を行わないこと');
  body.appendParagraph('5. 安全衛生に関する規則を遵守すること');
}

/**
 * 休暇規程の内容を構築
 */
function buildLeaveRules_(body) {
  addHeading_(body, '第1章 総則', 2);
  
  addHeading_(body, '（目的）', 3);
  body.appendParagraph('第1条 この休暇規程は、従業員の休暇に関する取扱いを定めるものとします。');
  
  addHeading_(body, '第2章 年次有給休暇', 2);
  
  addHeading_(body, '（付与日数）', 3);
  body.appendParagraph('第2条 年次有給休暇は、採用日から6ヶ月経過後に10日を付与し、その後は継続勤務年数に応じて以下の通り付与します。');
  
  // テーブル代わりに箇条書き
  body.appendParagraph('継続勤務年数と付与日数：');
  body.appendParagraph('・6ヶ月: 10日');
  body.appendParagraph('・1年6ヶ月: 11日');
  body.appendParagraph('・2年6ヶ月: 12日');
  body.appendParagraph('・3年6ヶ月: 14日');
  body.appendParagraph('・4年6ヶ月: 16日');
  body.appendParagraph('・5年6ヶ月: 18日');
  body.appendParagraph('・6年6ヶ月以上: 20日');
  
  addHeading_(body, '（時季指定）', 3);
  body.appendParagraph('第3条 年次有給休暇の取得時季は、従業員が申請し、会社が承認するものとします。ただし、会社は業務の正常な運営に支障がある場合、時季変更権を行使することができます。');
  
  addHeading_(body, '（繰越し）', 3);
  body.appendParagraph('第4条 年次有給休暇のうち、取得しなかったものは最大20日まで翌年に繰り越すことができます。');
  
  addHeading_(body, '（取得単位）', 3);
  body.appendParagraph('第5条 年次有給休暇は、全日、半日（午前・午後）、または時間単位（1時間単位）で取得することができます。');
  
  addHeading_(body, '第3章 特別休暇', 2);
  
  addHeading_(body, '（特別休暇の種類）', 3);
  body.appendParagraph('第6条 特別休暇は以下の通りとします。');
  body.appendParagraph('・結婚休暇: 5日');
  body.appendParagraph('・配偶者の出産休暇: 2日');
  body.appendParagraph('・忌引休暇: 配偶者7日、父母・子5日、祖父母3日、兄弟姉妹3日');
  body.appendParagraph('・慶弔休暇: その他会社が認めるもの');
  
  addHeading_(body, '第4章 育児・介護休暇', 2);
  
  addHeading_(body, '（育児休業）', 3);
  body.appendParagraph('第7条 従業員は、子が1歳に達するまで（一定の条件で最長2歳まで）育児休業を取得することができます。');
  
  addHeading_(body, '（介護休業）', 3);
  body.appendParagraph('第8条 従業員は、要介護状態にある家族を介護するため、通算93日までの介護休業を取得することができます。');
}

/**
 * 勤怠管理マニュアルの内容を構築
 */
function buildAttendanceManual_(body) {
  addHeading_(body, '1. はじめに', 2);
  body.appendParagraph('このマニュアルでは、勤怠管理システムの基本的な操作方法について説明します。');
  
  addHeading_(body, '2. ログイン方法', 2);
  body.appendParagraph('(1) 管理者から案内された勤怠管理システムのURLを開きます。');
  body.appendParagraph('(2) 会社の Google アカウントでアクセスした場合は自動的にログインします。');
  body.appendParagraph('(3) それ以外の場合は、社員IDとパスワードを入力して「ログイン」ボタンをクリックします。初回は管理者から受け取った一時パスワードでログインし、パスワードを変更してください。');
  
  addHeading_(body, '3. 打刻方法', 2);
  addHeading_(body, '（出勤打刻）', 3);
  body.appendParagraph('(1) ダッシュボードにアクセスします。');
  body.appendParagraph('(2) 「出勤」ボタンをクリックします。');
  body.appendParagraph('(3) 「出勤を記録しました」と表示されれば完了です。');
  
  addHeading_(body, '（退勤打刻）', 3);
  body.appendParagraph('(1) ダッシュボードにアクセスします。');
  body.appendParagraph('(2) 「退勤」ボタンをクリックします。');
  body.appendParagraph('(3) 「退勤を記録しました」と表示されれば完了です。');
  
  addHeading_(body, '4. 休暇申請手順', 2);
  body.appendParagraph('(1) サイドメニューから「休暇申請」を選択します。');
  body.appendParagraph('(2) 「新規申請」ボタンをクリックします。');
  body.appendParagraph('(3) 休暇種類、期間、理由を入力します。');
  body.appendParagraph('(4) 「申請する」ボタンをクリックします。');
  body.appendParagraph('(5) 上長の承認後に休暇が確定します。');
  
  addHeading_(body, '5. 承認フロー', 2);
  body.appendParagraph('【申請者】 申請 → 【上長】 承認/却下 → 【申請者】 完了通知');
  
  addHeading_(body, '6. 勤怠記録の確認', 2);
  body.appendParagraph('(1) サイドメニューから「勤怠記録」を選択します。');
  body.appendParagraph('(2) 月を選択して自分の勤怠を確認できます。');
  body.appendParagraph('(3) 「月間集計」で出勤日数や残業時間を確認できます。');
  
  addHeading_(body, '7. 注意事項', 2);
  body.appendParagraph('・出勤打刻は始業時刻に行ってください。');
  body.appendParagraph('・退勤打刻を忘れると、正確な勤怠管理ができなくなります。');
  body.appendParagraph('・休暇申請は事前に行ってください（急な場合は当日中）。');
  body.appendParagraph('・打刻忘れの場合は、管理者に連絡してください。');
}

/**
 * 36協定についての内容を構築
 */
function buildAgreement36_(body) {
  addHeading_(body, '1. 36協定とは', 2);
  body.appendParagraph('36協定（さぶろくきょうてい）とは、労働基準法第36条に基づき、会社と労働者の代表が締結する「時間外労働・休日労働に関する協定」です。この協定を締結し、所轄労働基準監督署に届け出ることで、法定労働時間（1日8時間、週40時間）を超える労働が可能になります。');
  
  addHeading_(body, '2. 時間外労働の上限', 2);
  
  addHeading_(body, '（通常の上限）', 3);
  body.appendParagraph('・月45時間');
  body.appendParagraph('・年360時間');
  body.appendParagraph('・年間のうち、月45時間を超える月は6ヶ月以内');
  
  addHeading_(body, '（特別条項適用時の上限）', 3);
  body.appendParagraph('・月100時間未満（休日労働を含む）');
  body.appendParagraph('・年720時間以内（休日労働は含まない）');
  body.appendParagraph('・複数月平均80時間以内（休日労働を含む）');
  body.appendParagraph('・月45時間超は年6回まで');
  
  addHeading_(body, '3. 割増賃金', 2);
  body.appendParagraph('時間外労働には以下の割増率が適用されます。');
  body.appendParagraph('・時間外労働（月60時間まで）: 25%増し');
  body.appendParagraph('・時間外労働（月60時間超）: 50%増し');
  body.appendParagraph('・深夜労働（22:00～5:00）: 25%増し');
  body.appendParagraph('・休日労働: 35%増し');
  body.appendParagraph('・時間外＋深夜: 50%増し');
  
  addHeading_(body, '4. 残業時間の確認方法', 2);
  body.appendParagraph('(1) システムにログインし、サイドメニューから「残業状況」を選択します。');
  body.appendParagraph('(2) 36協定ステータスで現在の残業状況を確認できます。');
  body.appendParagraph('(3) 月間・年間の残業時間がプログレスバーで表示されます。');
  body.appendParagraph('(4) 警告レベルを超えた場合は、ステータスバッジで通知されます。');
  
  addHeading_(body, '5. 健康確保措置', 2);
  body.appendParagraph('月45時間を超える時間外労働を行った従業員に対しては、以下の健康確保措置を実施します。');
  body.appendParagraph('・医師による面接指導の実施');
  body.appendParagraph('・勤務間インターバル確保の推奨');
  body.appendParagraph('・長時間労働者への注意喚起');
}

/**
 * テレワーク規程の内容を構築
 */
function buildTeleworkRules_(body) {
  addHeading_(body, '第1章 総則', 2);
  
  addHeading_(body, '（目的）', 3);
  body.appendParagraph('第1条 このテレワーク規程は、従業員がテレワーク（在宅勤務）を行うにあたり、必要な事項を定めるものとします。');
  
  addHeading_(body, '（定義）', 3);
  body.appendParagraph('第2条 テレワークとは、情報通信技術を利用して、通常の勤務場所（オフィス）以外の場所で業務を行うことをいいます。');
  
  addHeading_(body, '第2章 対象者と要件', 2);
  
  addHeading_(body, '（対象者）', 3);
  body.appendParagraph('第3条 テレワークの対象者は、以下の全ての条件を満たす従業員とします。');
  body.appendParagraph('1. 入社から6ヶ月以上経過していること');
  body.appendParagraph('2. 業務上、テレワークが可能な職種であること');
  body.appendParagraph('3. 所属長の推薦があること');
  
  addHeading_(body, '第3章 申請手続き', 2);
  
  addHeading_(body, '（申請方法）', 3);
  body.appendParagraph('第4条 テレワークを希望する従業員は、テレワーク申請書を所属長に提出し、承認を得なければなりません。');
  
  addHeading_(body, '（実施日）', 3);
  body.appendParagraph('第5条 テレワークの実施日は、原則として週3日以内とします。');
  
  addHeading_(body, '第4章 勤務ルール', 2);
  
  addHeading_(body, '（勤務時間）', 3);
  body.appendParagraph('第6条 テレワーク中の勤務時間は、通常の勤務時間と同様とします。');
  
  addHeading_(body, '（勤怠管理）', 3);
  body.appendParagraph('第7条 テレワーク実施日も、通常通りシステムへの出退勤打刻を行うものとします。');
  
  addHeading_(body, '第5章 環境整備', 2);
  
  addHeading_(body, '（情報セキュリティ）', 3);
  body.appendParagraph('第8条 テレワーク実施にあたり、以下のセキュリティ対策を徹底しなければなりません。');
  body.appendParagraph('1. VPN接続の利用');
  body.appendParagraph('2. 画面ロックの徹底');
  body.appendParagraph('3. 機密情報の適切な取扱い');
  body.appendParagraph('4. 公衆Wi-Fiの利用禁止');
  
  addHeading_(body, '（費用負担）', 3);
  body.appendParagraph('第9条 テレワークに必要な通信費用は、会社が定める基準に基づき補助します。');
}

/**
 * FAQの内容を構築
 */
function buildFAQ_(body) {
  addHeading_(body, 'Q1. 打刻を忘れてしまいました', 2);
  body.appendParagraph('管理者または上長に連絡し、勤怠記録の修正を依頼してください。システム上でも後から修正申請が可能です。');
  
  addHeading_(body, 'Q2. 自分の休暇残数を確認したい', 2);
  body.appendParagraph('システムにログイン後、サイドメニューの「休暇残数」から確認できます。年次有給休暇の付与日数、使用日数、残日数が一覧で表示されます。');
  
  addHeading_(body, 'Q3. 半日休暇の申請方法を教えてください', 2);
  body.appendParagraph('休暇申請フォームで、取得単位を「午前」または「午後」に選択して申請してください。半日休暇は0.5日として計算されます。');
  
  addHeading_(body, 'Q4. 休暇の申請期限はありますか', 2);
  body.appendParagraph('原則として、休暇開始日の3営業日前までに申請してください。ただし、急な事情の場合は当日でも受け付けます。');
  
  addHeading_(body, 'Q5. 残業時間の上限はありますか', 2);
  body.appendParagraph('36協定に基づき、月45時間、年360時間が上限です。特別条項適用時は月100時間未満（休日労働を含む）、年720時間以内、2〜6か月平均80時間以内（休日労働を含む）となります。システムの「残業状況」ページで現在の残業時間を確認できます。');
  
  addHeading_(body, 'Q6. 深夜残業とは何ですか', 2);
  body.appendParagraph('22:00から5:00までの時間帯の労働を深夜労働といい、通常の賃金に25%以上の割増率が適用されます。');
  
  addHeading_(body, 'Q7. ログインできない場合はどうすればよいですか', 2);
  body.appendParagraph('管理者に連絡してください。社員情報が正しく登録されているか、アカウントが有効かどうかを確認します。パスワードを忘れた場合は、管理者が「管理者設定」画面から一時パスワードを再発行します。なお、5回続けてログインに失敗すると15分間ログインできなくなります。');
  
  addHeading_(body, 'Q8. 有給休暇の繰り越しはできますか', 2);
  body.appendParagraph('当年中に取得しなかった年次有給休暇は、最大20日まで翌年に繰り越すことができます。');
  
  addHeading_(body, 'Q9. テレワーク申請はどうすればよいですか', 2);
  body.appendParagraph('「テレワーク規程」をご確認の上、所属長に相談し、承認を得てください。');
  
  addHeading_(body, 'Q10. 勤怠の修正はどうすればよいですか', 2);
  body.appendParagraph('管理者または上長に連絡し、修正依頼を行ってください。修正が必要な場合は、管理者がシステム上で修正を行います。');
  
  addHeading_(body, 'Q11. 年間の残業時間はどこで確認できますか', 2);
  body.appendParagraph('システムの「残業状況」ページで、月間および年間の残業時間をプログレスバーで確認できます。36協定のステータスも同時に表示されます。');
}


// ---- EmployeeService.js ----
/**
 * 勤怠管理システム - 従業員サービス
 */

function rowToEmployee_(row) {
  const cols = COLUMNS.EMPLOYEES;
  return {
    id: normalizeId_(row[cols.ID]),
    name: String(row[cols.NAME] || ''),
    email: String(row[cols.EMAIL] || '').trim().toLowerCase(),
    department: String(row[cols.DEPARTMENT] || ''),
    position: String(row[cols.POSITION] || ''),
    workPatternId: normalizeId_(row[cols.WORK_PATTERN_ID]),
    hireDate: toYmd_(row[cols.HIRE_DATE]),
    managerId: normalizeId_(row[cols.MANAGER_ID]),
    role: String(row[cols.ROLE] || ROLES.USER).trim(),
    status: String(row[cols.STATUS] || '').trim()
  };
}

/** 全従業員 */
function getAllEmployees_() {
  return memo_('derived:employees', function() {
    return getSheetRecords_(SHEET_NAMES.EMPLOYEES).map(function(record) {
      return rowToEmployee_(record.row);
    });
  });
}

function getEmployeeMap_() {
  return memo_('derived:employee-map', function() {
    const map = {};
    getAllEmployees_().forEach(function(emp) {
      if (emp.id && !map[emp.id]) map[emp.id] = emp;
    });
    return map;
  });
}

function isActiveEmployee_(employee) {
  return !!employee && employee.status === STATUS.EMPLOYEE.ACTIVE;
}

function getActiveEmployees_() {
  return getAllEmployees_().filter(isActiveEmployee_);
}

function getEmployeeById_(employeeId) {
  return getEmployeeMap_()[normalizeId_(employeeId)] || null;
}

function getEmployeeByEmail_(email) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  return getAllEmployees_().filter(function(emp) { return emp.email === target; })[0] || null;
}

function getSubordinates_(managerId) {
  return getActiveEmployees_().filter(function(emp) { return sameId_(emp.managerId, managerId); });
}

/** ブラウザに返してよい従業員情報 */
function toPublicEmployee_(employee, includeContact) {
  if (!employee) return null;
  const result = {
    id: employee.id,
    name: employee.name,
    department: employee.department,
    position: employee.position,
    workPatternId: employee.workPatternId,
    role: employee.role,
    status: employee.status
  };
  if (includeContact) {
    result.email = employee.email;
    result.hireDate = employee.hireDate;
    result.managerId = employee.managerId;
  }
  return result;
}

// ========================================
// 勤務形態
// ========================================

function rowToWorkPattern_(row) {
  const cols = COLUMNS.WORK_PATTERNS;
  const scheduledMinutes = toDurationMinutes_(row[cols.SCHEDULED_HOURS], LEGAL_DAILY_LIMIT_MINUTES);
  return {
    id: normalizeId_(row[cols.ID]),
    name: String(row[cols.NAME] || ''),
    startTime: toHm_(row[cols.START_TIME]),
    endTime: toHm_(row[cols.END_TIME]),
    breakMinutes: toNumber_(row[cols.BREAK_MINUTES], 60),
    scheduledMinutes: scheduledMinutes,
    scheduledHours: formatHm_(scheduledMinutes),
    isFlex: isYes_(row[cols.IS_FLEX]),
    coreStart: toHm_(row[cols.CORE_START]),
    coreEnd: toHm_(row[cols.CORE_END]),
    note: String(row[cols.NOTE] || '')
  };
}

function getAllWorkPatterns_() {
  return memo_('derived:work-patterns', function() {
    return getSheetRecords_(SHEET_NAMES.WORK_PATTERNS, true).map(function(record) {
      return rowToWorkPattern_(record.row);
    });
  });
}

function getWorkPattern_(workPatternId) {
  return getAllWorkPatterns_().filter(function(p) { return sameId_(p.id, workPatternId); })[0] || null;
}

/** 従業員の1日の所定労働時間（分） */
function getScheduledMinutes_(employee) {
  const pattern = employee ? getWorkPattern_(employee.workPatternId) : null;
  return pattern && pattern.scheduledMinutes > 0 ? pattern.scheduledMinutes : LEGAL_DAILY_LIMIT_MINUTES;
}

// ========================================
// 権限
// ========================================

const ROLE_LEVELS_ = { admin: 3, manager: 2, user: 1 };

function hasRole_(employee, requiredRole) {
  if (!employee) return false;
  return (ROLE_LEVELS_[employee.role] || 0) >= (ROLE_LEVELS_[requiredRole] || 0);
}

function isAdmin_(employee) {
  return hasRole_(employee, ROLES.ADMIN);
}

/** approver が applicant の申請を承認できるか（管理者、または直属の上長） */
function canApprove_(approver, applicantId) {
  if (!approver) return false;
  if (isAdmin_(approver)) return true;
  if (!hasRole_(approver, ROLES.MANAGER)) return false;
  const applicant = getEmployeeById_(applicantId);
  return !!applicant && sameId_(applicant.managerId, approver.id);
}

/** viewer が target の勤怠を閲覧できるか（本人・管理者・直属の上長） */
function canViewEmployee_(viewer, targetId) {
  if (!viewer) return false;
  if (sameId_(viewer.id, targetId)) return true;
  return canApprove_(viewer, targetId);
}


// ---- LaborRules.js ----
/**
 * 勤怠管理システム - 労務計算ロジック
 *
 * GAS の API（SpreadsheetApp / Utilities など）に依存しない純粋関数だけを置く。
 * Node.js からも読み込めるので tests/ でユニットテストしている。
 *
 * - 時刻は「その日の 0:00 からの分」の数値で扱う（翌日にまたがる場合は 1440 以上）
 * - 日付は 'yyyy/MM/dd' 形式の文字列で扱う（タイムゾーンの影響を受けないようにするため）
 */

const MINUTES_PER_DAY = 24 * 60;
const LEGAL_DAILY_LIMIT_MINUTES = 8 * 60;        // 法定労働時間（1日）
const LEGAL_WEEKLY_LIMIT_MINUTES = 40 * 60;      // 法定労働時間（1週）
const LEGAL_36_MONTHLY_TOTAL_MINUTES = 100 * 60; // 時間外＋休日労働：単月100時間未満
const LEGAL_36_AVERAGE_MINUTES = 80 * 60;        // 時間外＋休日労働：2〜6か月平均80時間以内
const LEGAL_36_YEARLY_MINUTES = 720 * 60;        // 時間外：特別条項でも年720時間以内
const LEGAL_36_SPECIAL_MONTH_COUNT = 6;          // 月45時間超は年6回まで
const LEGAL_PAID_LEAVE_TABLE = [10, 11, 12, 14, 16, 18, 20]; // 通常の労働者の付与日数
const ANNUAL_LEAVE_OBLIGATION_DAYS = 5;          // 年5日の時季指定義務
const HOURLY_LEAVE_MAX_DAYS = 5;                 // 時間単位年休は年5日分まで

// ========================================
// 時刻
// ========================================

/**
 * "H:mm" / "HH:mm" / "HH:mm:ss" を分に変換する（24時間超の "25:30" も可）。
 * 変換できない場合は NaN。
 */
function parseHm_(value) {
  if (value === null || value === undefined) return NaN;
  const m = String(value).trim().match(/^(\d{1,3}):([0-5]\d)(?::[0-5]\d)?$/);
  if (!m) return NaN;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

/** 打刻時刻として妥当な "H:mm"（0:00〜23:59）か */
function isValidClockTime_(value) {
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(value === undefined || value === null ? '' : value).trim());
}

/** 分を "H:mm" に変換する（負数は 0 扱い） */
function formatHm_(minutes) {
  let m = Math.round(Number(minutes) || 0);
  if (m < 0) m = 0;
  return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
}

/** 区間 [aStart, aEnd) と [bStart, bEnd) の重なり（分） */
function overlapMinutes_(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

/**
 * 深夜時間帯（既定 22:00〜翌5:00）に含まれる勤務時間（分）を求める。
 * 早朝（0:00〜5:00）の勤務や日付をまたぐ勤務にも対応する。
 */
function calcNightMinutes_(startMinutes, endMinutes, nightStart, nightEnd) {
  if (!(endMinutes > startMinutes)) return 0;
  const wraps = nightEnd <= nightStart;
  const firstDay = Math.floor(startMinutes / MINUTES_PER_DAY) - 1;
  const lastDay = Math.floor(endMinutes / MINUTES_PER_DAY);
  let total = 0;
  for (let d = firstDay; d <= lastDay; d++) {
    const windowStart = d * MINUTES_PER_DAY + nightStart;
    const windowEnd = (wraps ? (d + 1) * MINUTES_PER_DAY : d * MINUTES_PER_DAY) + nightEnd;
    total += overlapMinutes_(startMinutes, endMinutes, windowStart, windowEnd);
  }
  return total;
}

/**
 * 1日の勤務時間を計算する。
 * @param {Object} p
 * @param {number} p.startMinutes     出勤（分）
 * @param {number} p.endMinutes       退勤（分）。出勤より前の場合は翌日の時刻として扱う
 * @param {number} p.breakMinutes     休憩（分）
 * @param {number} p.scheduledMinutes 所定労働時間（分）。0以下なら8時間
 * @param {number} p.nightStart       深夜開始（分）
 * @param {number} p.nightEnd         深夜終了（分）
 * @param {string} [p.dailyRounding]  'none'（既定・分単位） | 'up'（労働者に有利な切り上げのみ許容）
 * @param {number} [p.roundingUnit]   切り上げ単位（分）
 * @return {{actualMinutes:number, overtimeMinutes:number, nightMinutes:number, endMinutes:number}}
 */
function calcDailyWorkTimes_(p) {
  const start = Number(p.startMinutes);
  let end = Number(p.endMinutes);
  if (end < start) end += MINUTES_PER_DAY;

  const breakMinutes = Math.max(0, Number(p.breakMinutes) || 0);
  const actual = Math.max(0, end - start - breakMinutes);
  const scheduled = Number(p.scheduledMinutes) > 0 ? Number(p.scheduledMinutes) : LEGAL_DAILY_LIMIT_MINUTES;

  let overtime = Math.max(0, actual - scheduled);
  const unit = Number(p.roundingUnit) || 0;
  if (p.dailyRounding === 'up' && unit > 0) {
    overtime = Math.ceil(overtime / unit) * unit;
  }

  // 休憩の取得時間帯は記録していないため、深夜時間は実労働時間を上限とする
  const night = Math.min(actual, calcNightMinutes_(start, end, Number(p.nightStart), Number(p.nightEnd)));

  return { actualMinutes: actual, overtimeMinutes: overtime, nightMinutes: night, endMinutes: end };
}

/**
 * 1か月の時間外合計の端数処理。
 * 通達（昭63.3.14 基発150号）で認められている
 * 「1時間未満の端数を30分未満切り捨て・30分以上切り上げ」のみ対応。
 * @param {number} minutes
 * @param {string} mode 'none' | 'half-hour'
 */
function roundMonthlyOvertime_(minutes, mode) {
  if (mode !== 'half-hour') return minutes;
  const remainder = minutes % 60;
  return remainder >= 30 ? minutes - remainder + 60 : minutes - remainder;
}

// ========================================
// 日付（'yyyy/MM/dd' 文字列）
// ========================================

function formatYmdParts_(y, m, d) {
  return y + '/' + String(m).padStart(2, '0') + '/' + String(d).padStart(2, '0');
}

/** 'yyyy/MM/dd' または 'yyyy-MM-dd' を解析する。存在しない日付は null */
function parseYmd_(value) {
  const m = String(value === undefined || value === null ? '' : value).trim()
    .match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y: y, m: mo, d: d };
}

/** 日付文字列を 'yyyy/MM/dd' に正規化する。不正なら '' */
function normalizeYmd_(value) {
  const p = parseYmd_(value);
  return p ? formatYmdParts_(p.y, p.m, p.d) : '';
}

function ymdToUtcMillis_(ymd) {
  const p = parseYmd_(ymd);
  if (!p) return NaN;
  return Date.UTC(p.y, p.m - 1, p.d);
}

function utcMillisToYmd_(millis) {
  const dt = new Date(millis);
  return formatYmdParts_(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function addDaysYmd_(ymd, days) {
  return utcMillisToYmd_(ymdToUtcMillis_(ymd) + days * 86400000);
}

/** 月を加算する。月末を超える場合は月末日に丸める（8/31 + 6か月 → 2/28 or 2/29） */
function addMonthsYmd_(ymd, months) {
  const p = parseYmd_(ymd);
  const total = p.y * 12 + (p.m - 1) + months;
  const y = Math.floor(total / 12);
  const m = total % 12 + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return formatYmdParts_(y, m, Math.min(p.d, lastDay));
}

/** 曜日（0=日曜） */
function weekdayYmd_(ymd) {
  return new Date(ymdToUtcMillis_(ymd)).getUTCDay();
}

/** b - a の日数 */
function diffDaysYmd_(a, b) {
  return Math.round((ymdToUtcMillis_(b) - ymdToUtcMillis_(a)) / 86400000);
}

/** 'yyyy/MM/dd' → 'yyyy/MM' */
function ymOf_(ymd) {
  return String(ymd).slice(0, 7);
}

/** 'yyyy/MM' に月を加算する */
function addMonthsYm_(ym, months) {
  const parts = String(ym).split('/');
  const total = parseInt(parts[0], 10) * 12 + (parseInt(parts[1], 10) - 1) + months;
  return Math.floor(total / 12) + '/' + String(total % 12 + 1).padStart(2, '0');
}

/** 年度（startMonth 月始まり）を返す */
function fiscalYearOf_(ymd, startMonth) {
  const p = parseYmd_(ymd);
  const start = Number(startMonth) || 4;
  return p.m < start ? p.y - 1 : p.y;
}

/** 年度の開始年月 'yyyy/MM' */
function fiscalYearStartYm_(fiscalYear, startMonth) {
  const start = Number(startMonth) || 4;
  return fiscalYear + '/' + String(start).padStart(2, '0');
}

/** 期間の開始年月から対象年月までの年月リスト（古い順） */
function listYearMonths_(fromYm, toYm) {
  const list = [];
  let ym = fromYm;
  while (ym <= toYm && list.length < 240) {
    list.push(ym);
    ym = addMonthsYm_(ym, 1);
  }
  return list;
}

/** 対象年月が属する協定期間（startMonth 月始まり）の開始年月 */
function periodStartYm_(ym, startMonth) {
  const start = Number(startMonth) || 4;
  const parts = String(ym).split('/');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const startYear = m < start ? y - 1 : y;
  return startYear + '/' + String(start).padStart(2, '0');
}

// ========================================
// 法定時間外・法定休日労働
// ========================================

/**
 * 日別の実労働時間から、法定時間外（1日8時間・1週40時間超）と法定休日労働を求める。
 * 週の法定時間外は、週の累計が40時間を超えた日に計上する。
 * 日付をまたぐ勤務は始業日の労働として扱う。
 *
 * @param {Array<{date:string, actualMinutes:number}>} days 同一従業員の日別実労働（同日複数行は合算）
 * @param {{legalHolidayWeekday:number, weekStartDay:number}} options
 * @return {Object<string, {dailyOvertime:number, weeklyOvertime:number, legalOvertime:number, legalHolidayWork:number}>}
 */
function calcLegalOvertimeByDay_(days, options) {
  const opts = options || {};
  const legalHoliday = opts.legalHolidayWeekday === undefined ? 0 : Number(opts.legalHolidayWeekday);
  const weekStart = opts.weekStartDay === undefined ? 0 : Number(opts.weekStartDay);

  const merged = {};
  (days || []).forEach(function(day) {
    const date = normalizeYmd_(day.date);
    if (!date) return;
    merged[date] = (merged[date] || 0) + Math.max(0, Number(day.actualMinutes) || 0);
  });

  const weeklyTotals = {};
  const result = {};
  Object.keys(merged).sort().forEach(function(date) {
    const actual = merged[date];
    const weekday = weekdayYmd_(date);

    if (weekday === legalHoliday) {
      result[date] = { dailyOvertime: 0, weeklyOvertime: 0, legalOvertime: 0, legalHolidayWork: actual };
      return;
    }

    const dailyOvertime = Math.max(0, actual - LEGAL_DAILY_LIMIT_MINUTES);
    const withinDaily = actual - dailyOvertime;
    const weekKey = addDaysYmd_(date, -((weekday - weekStart + 7) % 7));
    const before = weeklyTotals[weekKey] || 0;
    const after = before + withinDaily;
    weeklyTotals[weekKey] = after;
    const weeklyOvertime = Math.max(0, after - LEGAL_WEEKLY_LIMIT_MINUTES) -
      Math.max(0, before - LEGAL_WEEKLY_LIMIT_MINUTES);

    result[date] = {
      dailyOvertime: dailyOvertime,
      weeklyOvertime: weeklyOvertime,
      legalOvertime: dailyOvertime + weeklyOvertime,
      legalHolidayWork: 0
    };
  });
  return result;
}

// ========================================
// 36協定
// ========================================

/**
 * 36協定の上限チェック。
 *
 * @param {Object} agreement 協定値（時間単位）
 *   {monthlyLimit, yearlyLimit, specialMonthlyLimit, specialYearlyLimit, specialMonthCount, warningThreshold}
 *   specialMonthlyLimit は「時間外＋休日労働」の月上限として扱う。
 * @param {Array<{yearMonth:string, overtimeMinutes:number, holidayMinutes:number}>} recentMonths
 *   対象月を末尾とする直近6か月（古い順・データがない月は0）
 * @param {Array<{yearMonth:string, overtimeMinutes:number}>} periodMonths
 *   協定の対象期間の開始月〜対象月（古い順）
 * @return {Object} level: 0=正常, 1=警告, 2=超過
 */
function evaluate36Agreement_(agreement, recentMonths, periodMonths) {
  const num = function(v) { return Number(v) || 0; };
  const h = formatHm_;
  const monthlyLimit = num(agreement.monthlyLimit) * 60;
  const yearlyLimit = num(agreement.yearlyLimit) * 60;
  const specialMonthly = num(agreement.specialMonthlyLimit) * 60;
  const specialYearly = num(agreement.specialYearlyLimit) * 60;
  const countLimit = Math.min(num(agreement.specialMonthCount) || LEGAL_36_SPECIAL_MONTH_COUNT, LEGAL_36_SPECIAL_MONTH_COUNT);
  const thresholdRate = (num(agreement.warningThreshold) || 80) / 100;

  const recent = recentMonths || [];
  const period = periodMonths || [];
  const target = recent.length > 0 ? recent[recent.length - 1] : { overtimeMinutes: 0, holidayMinutes: 0 };
  const monthlyOvertime = num(target.overtimeMinutes);
  const monthlyTotal = monthlyOvertime + num(target.holidayMinutes);
  const yearlyOvertime = period.reduce(function(sum, m) { return sum + num(m.overtimeMinutes); }, 0);
  const specialMonthCount = monthlyLimit > 0
    ? period.filter(function(m) { return num(m.overtimeMinutes) > monthlyLimit; }).length
    : 0;

  let level = 0;
  const warnings = [];
  const raise = function(lv, message) {
    level = Math.max(level, lv);
    warnings.push(message);
  };

  // 単月：時間外＋休日労働 100時間未満
  if (monthlyTotal >= LEGAL_36_MONTHLY_TOTAL_MINUTES) {
    raise(2, '時間外・休日労働の合計（' + h(monthlyTotal) + '）が法定上限（月100時間未満）に達しています');
  } else if (specialMonthly > 0 && monthlyTotal > specialMonthly) {
    raise(2, '時間外・休日労働の合計（' + h(monthlyTotal) + '）が特別条項の月上限（' + agreement.specialMonthlyLimit + '時間）を超過しています');
  } else if (monthlyTotal >= LEGAL_36_MONTHLY_TOTAL_MINUTES * thresholdRate) {
    raise(1, '時間外・休日労働の合計（' + h(monthlyTotal) + '）が法定上限（月100時間未満）に近づいています');
  }

  // 2〜6か月平均：時間外＋休日労働 80時間以内
  let maxAverage = 0;
  let maxAverageMonths = 0;
  for (let n = 2; n <= Math.min(6, recent.length); n++) {
    const slice = recent.slice(-n);
    const avg = slice.reduce(function(sum, m) { return sum + num(m.overtimeMinutes) + num(m.holidayMinutes); }, 0) / n;
    if (avg > maxAverage) {
      maxAverage = avg;
      maxAverageMonths = n;
    }
  }
  if (maxAverage > LEGAL_36_AVERAGE_MINUTES) {
    raise(2, '直近' + maxAverageMonths + 'か月の時間外・休日労働の平均（' + h(maxAverage) + '）が法定上限（80時間）を超過しています');
  } else if (maxAverage >= LEGAL_36_AVERAGE_MINUTES * thresholdRate) {
    raise(1, '直近' + maxAverageMonths + 'か月の時間外・休日労働の平均（' + h(maxAverage) + '）が法定上限（80時間）に近づいています');
  }

  // 月の時間外：原則の上限（通常45時間）
  if (monthlyLimit > 0) {
    if (monthlyOvertime > monthlyLimit) {
      raise(1, '月間の時間外労働（' + h(monthlyOvertime) + '）が原則の上限（' + agreement.monthlyLimit + '時間）を超えています（特別条項の適用月）');
    } else if (monthlyOvertime >= monthlyLimit * thresholdRate) {
      raise(1, '月間の時間外労働（' + h(monthlyOvertime) + '）が警告閾値（' + (agreement.monthlyLimit * thresholdRate) + '時間）に達しています');
    }
  }

  // 年の時間外
  const yearlyCap = specialYearly > 0 ? Math.min(specialYearly, LEGAL_36_YEARLY_MINUTES) : LEGAL_36_YEARLY_MINUTES;
  if (yearlyOvertime > yearlyCap) {
    raise(2, '年間の時間外労働（' + h(yearlyOvertime) + '）が特別条項の年上限（' + (yearlyCap / 60) + '時間）を超過しています');
  } else if (yearlyLimit > 0 && yearlyOvertime > yearlyLimit) {
    raise(1, '年間の時間外労働（' + h(yearlyOvertime) + '）が原則の上限（' + agreement.yearlyLimit + '時間）を超えています');
  } else if (yearlyLimit > 0 && yearlyOvertime >= yearlyLimit * thresholdRate) {
    raise(1, '年間の時間外労働（' + h(yearlyOvertime) + '）が警告閾値（' + (agreement.yearlyLimit * thresholdRate) + '時間）に達しています');
  }

  // 特別条項の適用回数（年6回まで）
  if (specialMonthCount > countLimit) {
    raise(2, '原則の上限を超えた月が' + specialMonthCount + '回あり、特別条項の上限（' + countLimit + '回）を超過しています');
  } else if (monthlyLimit > 0 && specialMonthCount === countLimit) {
    raise(1, '原則の上限を超えた月が上限の' + countLimit + '回に達しました。今期はこれ以上、月' + agreement.monthlyLimit + '時間を超えられません');
  }

  return {
    level: level,
    warnings: warnings,
    monthlyOvertimeMinutes: monthlyOvertime,
    monthlyTotalMinutes: monthlyTotal,
    yearlyOvertimeMinutes: yearlyOvertime,
    specialMonthCount: specialMonthCount,
    specialMonthCountLimit: countLimit,
    maxAverageMinutes: Math.round(maxAverage),
    maxAverageMonths: maxAverageMonths
  };
}

// ========================================
// 年次有給休暇
// ========================================

/**
 * 法定の付与スケジュール（雇入れ6か月後に10日、以後1年ごと）を返す。
 * @param {string} hireYmd 入社日
 * @param {string} untilYmd この日までの付与日を列挙する
 * @return {Array<{date:string, index:number, days:number}>}
 */
function getPaidLeaveGrantSchedule_(hireYmd, untilYmd) {
  const hire = normalizeYmd_(hireYmd);
  const until = normalizeYmd_(untilYmd);
  if (!hire || !until) return [];
  const list = [];
  for (let k = 0; k < 80; k++) {
    // 連続加算すると月末丸めがずれていくため、毎回入社日から計算する
    const date = addMonthsYmd_(hire, 6 + 12 * k);
    if (date > until) break;
    list.push({ date: date, index: k, days: LEGAL_PAID_LEAVE_TABLE[Math.min(k, LEGAL_PAID_LEAVE_TABLE.length - 1)] });
  }
  return list;
}

/** asOf 時点で直近の付与（なければ null） */
function getLatestPaidLeaveGrant_(hireYmd, asOfYmd) {
  const schedule = getPaidLeaveGrantSchedule_(hireYmd, asOfYmd);
  return schedule.length > 0 ? schedule[schedule.length - 1] : null;
}

/**
 * 次回付与時の繰越日数。
 * 時効は2年なので、繰り越せるのは前回付与分の未消化分のみ（それ以前の繰越分は消滅）。
 * 消化は古い付与分（繰越分）から充当する前提。
 * @param {{remaining:number, granted:number}|null} previous 前回付与期間の残数
 * @param {number|string} maxCarryOver 繰越上限（空欄なら上限なし）
 */
function calcPaidLeaveCarryOver_(previous, maxCarryOver) {
  if (!previous) return 0;
  const remaining = Math.max(0, Number(previous.remaining) || 0);
  const granted = Math.max(0, Number(previous.granted) || 0);
  let carry = Math.min(remaining, granted);
  if (maxCarryOver !== '' && maxCarryOver !== null && maxCarryOver !== undefined) {
    const cap = Number(maxCarryOver);
    if (!isNaN(cap) && cap >= 0) carry = Math.min(carry, cap);
  }
  return carry;
}

/**
 * 休暇の取得日数を計算する。
 * @param {string} unit LEAVE_UNITS の値
 * @param {string} startYmd
 * @param {string} endYmd
 * @param {number} hours 時間単位の場合の時間数
 * @param {number} scheduledMinutes 1日の所定労働時間（分）
 * @param {function(string):boolean} isWorkingDay
 * @return {number}
 */
function calcLeaveDays_(unit, startYmd, endYmd, hours, scheduledMinutes, isWorkingDay) {
  if (unit === LEAVE_UNITS.FULL_DAY) {
    let days = 0;
    for (let d = startYmd; d <= endYmd; d = addDaysYmd_(d, 1)) {
      if (isWorkingDay(d)) days++;
    }
    return days;
  }
  if (!isWorkingDay(startYmd)) return 0;
  if (unit === LEAVE_UNITS.AM || unit === LEAVE_UNITS.PM) return 0.5;
  if (unit === LEAVE_UNITS.HOURLY) {
    const daily = Number(scheduledMinutes) > 0 ? Number(scheduledMinutes) : LEGAL_DAILY_LIMIT_MINUTES;
    return Math.round((Number(hours) * 60 / daily) * 1000) / 1000;
  }
  return 0;
}

/**
 * 2つの休暇申請の期間が両立しないか。
 * 全日を含む重なりは不可。午前同士・午後同士も不可。午前＋午後、時間単位との組み合わせは可。
 */
function leaveRequestsConflict_(a, b) {
  if (a.endDate < b.startDate || b.endDate < a.startDate) return false;
  if (a.unit === LEAVE_UNITS.FULL_DAY || b.unit === LEAVE_UNITS.FULL_DAY) return true;
  if (a.unit === LEAVE_UNITS.HOURLY || b.unit === LEAVE_UNITS.HOURLY) return false;
  return a.unit === b.unit;
}


// ---- LeaveService.js ----
/**
 * 勤怠管理システム - 休暇サービス
 */

const LEAVE_REQUEST_COLUMN_COUNT_ = 14;
const LEAVE_BALANCE_COLUMN_COUNT_ = 8;
const LEAVE_MAX_RANGE_DAYS_ = 366;

// ========================================
// 休暇種類
// ========================================

function rowToLeaveType_(row) {
  const cols = COLUMNS.LEAVE_TYPES;
  return {
    id: normalizeId_(row[cols.ID]),
    name: String(row[cols.NAME] || ''),
    isPaid: String(row[cols.IS_PAID]).trim() === '有給',
    annualDays: toNumber_(row[cols.ANNUAL_DAYS], 0),
    canCarryOver: isYes_(row[cols.CAN_CARRY_OVER]),
    maxCarryOver: row[cols.MAX_CARRY_OVER] === '' ? '' : toNumber_(row[cols.MAX_CARRY_OVER], ''),
    allowHalfDay: isYes_(row[cols.ALLOW_HALF_DAY]),
    allowHourly: isYes_(row[cols.ALLOW_HOURLY]),
    advanceNotice: toNumber_(row[cols.ADVANCE_NOTICE], 0),
    note: String(row[cols.NOTE] || '')
  };
}

function getAllLeaveTypes_() {
  return memo_('derived:leave-types', function() {
    return getSheetRecords_(SHEET_NAMES.LEAVE_TYPES).map(function(r) { return rowToLeaveType_(r.row); });
  });
}

function getLeaveType_(leaveTypeId) {
  return getAllLeaveTypes_().filter(function(t) { return sameId_(t.id, leaveTypeId); })[0] || null;
}

function getPaidLeaveTypeId_() {
  return normalizeId_(getSetting_('PAID_LEAVE_TYPE_ID'));
}

function isPaidLeaveType_(leaveTypeId) {
  return sameId_(leaveTypeId, getPaidLeaveTypeId_());
}

// ========================================
// 休暇申請
// ========================================

function rowToLeaveRequest_(row, rowIndex) {
  const cols = COLUMNS.LEAVE_REQUESTS;
  return {
    rowIndex: rowIndex,
    row: row,
    requestId: normalizeId_(row[cols.REQUEST_ID]),
    employeeId: normalizeId_(row[cols.EMPLOYEE_ID]),
    leaveTypeId: normalizeId_(row[cols.LEAVE_TYPE_ID]),
    startDate: toYmd_(row[cols.START_DATE]),
    endDate: toYmd_(row[cols.END_DATE]),
    unit: String(row[cols.UNIT] || ''),
    hours: toNumber_(row[cols.HOURS], 0),
    requestedAt: formatDateTime_(row[cols.REQUESTED_AT]),
    reason: String(row[cols.REASON] || ''),
    status: String(row[cols.STATUS] || ''),
    approverId: normalizeId_(row[cols.APPROVER_ID]),
    approvedAt: formatDateTime_(row[cols.APPROVED_AT]),
    comment: String(row[cols.APPROVER_COMMENT] || ''),
    daysTaken: toNumber_(row[cols.DAYS_TAKEN], 0)
  };
}

function getAllLeaveRequests_() {
  return memo_('derived:leave-requests', function() {
    return getSheetRecords_(SHEET_NAMES.LEAVE_REQUESTS).map(function(r) {
      return rowToLeaveRequest_(r.row, r.rowIndex);
    });
  });
}

function getLeaveRequest_(requestId) {
  return getAllLeaveRequests_().filter(function(r) { return sameId_(r.requestId, requestId); })[0] || null;
}

function getEmployeeLeaveRequests_(employeeId, status) {
  return getAllLeaveRequests_().filter(function(r) {
    return sameId_(r.employeeId, employeeId) && (!status || r.status === status);
  });
}

function toPublicLeaveRequest_(request) {
  const employee = getEmployeeById_(request.employeeId);
  const leaveType = getLeaveType_(request.leaveTypeId);
  return {
    requestId: request.requestId,
    employeeId: request.employeeId,
    employeeName: employee ? employee.name : request.employeeId,
    department: employee ? employee.department : '',
    leaveTypeId: request.leaveTypeId,
    leaveTypeName: leaveType ? leaveType.name : request.leaveTypeId,
    startDate: request.startDate,
    endDate: request.endDate,
    unit: request.unit,
    hours: request.hours,
    requestedAt: request.requestedAt,
    reason: request.reason,
    status: request.status,
    comment: request.comment,
    daysTaken: request.daysTaken
  };
}

function isActiveRequest_(request) {
  return request.status === STATUS.LEAVE_REQUEST.PENDING || request.status === STATUS.LEAVE_REQUEST.APPROVED;
}

/**
 * 休暇申請を作成する。
 * @param {Object} employee ログイン者
 * @param {Object} input {leaveTypeId, startDate, endDate, unit, hours, reason}
 */
function createLeaveRequest_(employee, input) {
  const data = input || {};
  const leaveType = getLeaveType_(data.leaveTypeId);
  if (!leaveType) throw new AppError_('休暇種類が見つかりません', 'LEAVE_TYPE_NOT_FOUND');

  const unit = String(data.unit || LEAVE_UNITS.FULL_DAY);
  const validUnits = Object.keys(LEAVE_UNITS).map(function(k) { return LEAVE_UNITS[k]; });
  if (validUnits.indexOf(unit) === -1) throw new AppError_('取得単位が正しくありません', 'INVALID_INPUT');
  if ((unit === LEAVE_UNITS.AM || unit === LEAVE_UNITS.PM) && !leaveType.allowHalfDay) {
    throw new AppError_(leaveType.name + 'は半日単位で取得できません', 'INVALID_INPUT');
  }
  if (unit === LEAVE_UNITS.HOURLY && !leaveType.allowHourly) {
    throw new AppError_(leaveType.name + 'は時間単位で取得できません', 'INVALID_INPUT');
  }

  const startDate = normalizeYmd_(data.startDate);
  let endDate = normalizeYmd_(data.endDate || data.startDate);
  if (!startDate || !endDate) throw new AppError_('日付が正しくありません', 'INVALID_INPUT');
  if (unit !== LEAVE_UNITS.FULL_DAY) endDate = startDate;
  if (endDate < startDate) throw new AppError_('終了日は開始日以降にしてください', 'INVALID_INPUT');
  if (diffDaysYmd_(startDate, endDate) >= LEAVE_MAX_RANGE_DAYS_) {
    throw new AppError_('一度に申請できる期間は1年以内です', 'INVALID_INPUT');
  }

  const scheduledMinutes = getScheduledMinutes_(employee);
  let hours = 0;
  if (unit === LEAVE_UNITS.HOURLY) {
    hours = Number(data.hours);
    if (!Number.isInteger(hours) || hours < 1 || hours * 60 >= scheduledMinutes) {
      throw new AppError_('時間数は1〜' + (Math.ceil(scheduledMinutes / 60) - 1) + 'の整数で入力してください', 'INVALID_INPUT');
    }
  }

  const reason = sanitizeText_(data.reason, 500);
  if (!reason) throw new AppError_('申請理由を入力してください', 'INVALID_INPUT');

  const daysTaken = calcLeaveDays_(unit, startDate, endDate, hours, scheduledMinutes, isWorkingDay_);
  if (daysTaken <= 0) throw new AppError_('指定した期間に勤務日が含まれていません', 'INVALID_INPUT');

  const result = withLock_(function() {
    const mine = getEmployeeLeaveRequests_(employee.id).filter(isActiveRequest_);

    // 期間の重複
    const conflict = mine.filter(function(r) {
      return leaveRequestsConflict_({ startDate: startDate, endDate: endDate, unit: unit }, r);
    })[0];
    if (conflict) {
      throw new AppError_('同じ期間に申請済みの休暇があります（' + conflict.startDate + '〜' + conflict.endDate + '）', 'DUPLICATE_REQUEST');
    }

    // 残数（申請中の分も差し引く）
    const balance = getCurrentLeaveBalance_(employee.id, leaveType.id, todayYmd_());
    if (isPaidLeaveType_(leaveType.id) && !balance) {
      throw new AppError_('有給休暇の残数が登録されていません。管理者に確認してください', 'NO_BALANCE');
    }
    if (balance) {
      const pendingDays = mine
        .filter(function(r) { return r.status === STATUS.LEAVE_REQUEST.PENDING && sameId_(r.leaveTypeId, leaveType.id); })
        .reduce(function(sum, r) { return sum + r.daysTaken; }, 0);
      const available = balance.remaining - pendingDays;
      if (available < daysTaken) {
        throw new AppError_('休暇残数が不足しています（残: ' + balance.remaining + '日、申請中: ' + pendingDays +
          '日、今回: ' + daysTaken + '日）', 'INSUFFICIENT_BALANCE');
      }
    }

    // 時間単位年休は年5日分まで（年度単位で管理）
    if (unit === LEAVE_UNITS.HOURLY && isPaidLeaveType_(leaveType.id)) {
      const fy = getFiscalYear_(startDate);
      const usedHours = mine
        .filter(function(r) {
          return r.unit === LEAVE_UNITS.HOURLY && sameId_(r.leaveTypeId, leaveType.id) && getFiscalYear_(r.startDate) === fy;
        })
        .reduce(function(sum, r) { return sum + r.hours; }, 0);
      const limitHours = HOURLY_LEAVE_MAX_DAYS * Math.ceil(scheduledMinutes / 60);
      if (usedHours + hours > limitHours) {
        throw new AppError_('時間単位の有給休暇は年' + limitHours + '時間（5日分）までです（取得・申請済み: ' + usedHours + '時間）', 'HOURLY_LIMIT');
      }
    }

    const requestId = generateId_('REQ');
    appendRow_(SHEET_NAMES.LEAVE_REQUESTS, [
      requestId,
      employee.id,
      leaveType.id,
      startDate,
      endDate,
      unit,
      unit === LEAVE_UNITS.HOURLY ? hours : '',
      formatDateTime_(new Date()),
      reason,
      STATUS.LEAVE_REQUEST.PENDING,
      '',
      '',
      '',
      daysTaken
    ]);
    return requestId;
  });

  if (employee.managerId) {
    sendLeaveRequestNotification_(result, employee, leaveType);
  }

  return {
    requestId: result,
    leaveType: leaveType.name,
    startDate: startDate,
    endDate: endDate,
    daysTaken: daysTaken,
    status: STATUS.LEAVE_REQUEST.PENDING
  };
}

/** 承認・却下の共通処理 */
function decideLeaveRequest_(approver, requestId, approve, comment) {
  const result = withLock_(function() {
    const request = getLeaveRequest_(requestId);
    if (!request) throw new AppError_('申請が見つかりません', 'REQUEST_NOT_FOUND');
    if (request.status !== STATUS.LEAVE_REQUEST.PENDING) {
      throw new AppError_('この申請は既に処理済みです', 'ALREADY_PROCESSED');
    }
    if (!canApprove_(approver, request.employeeId)) {
      throw new AppError_('承認権限がありません', 'NO_PERMISSION');
    }

    if (approve) {
      const balance = getCurrentLeaveBalance_(request.employeeId, request.leaveTypeId, todayYmd_());
      if (isPaidLeaveType_(request.leaveTypeId) && !balance) {
        throw new AppError_('有給休暇の残数が登録されていないため承認できません', 'NO_BALANCE');
      }
      if (balance) {
        if (balance.remaining < request.daysTaken) {
          throw new AppError_('休暇残数が不足しているため承認できません（残: ' + balance.remaining + '日）', 'INSUFFICIENT_BALANCE');
        }
        const cols = COLUMNS.LEAVE_BALANCE;
        const row = copyRow_(balance.row, LEAVE_BALANCE_COLUMN_COUNT_);
        const used = balance.used + request.daysTaken;
        row[cols.USED] = used;
        row[cols.REMAINING] = balance.carriedOver + balance.granted - used;
        row[cols.UPDATED_AT] = todayYmd_();
        writeRow_(SHEET_NAMES.LEAVE_BALANCE, balance.rowIndex, row);
      }
    }

    const cols = COLUMNS.LEAVE_REQUESTS;
    const row = copyRow_(request.row, LEAVE_REQUEST_COLUMN_COUNT_);
    row[cols.STATUS] = approve ? STATUS.LEAVE_REQUEST.APPROVED : STATUS.LEAVE_REQUEST.REJECTED;
    row[cols.APPROVER_ID] = approver.id;
    row[cols.APPROVED_AT] = formatDateTime_(new Date());
    row[cols.APPROVER_COMMENT] = sanitizeText_(comment, 500);
    writeRow_(SHEET_NAMES.LEAVE_REQUESTS, request.rowIndex, row);
    return request;
  });

  sendLeaveDecisionNotification_(result, approve, comment);
  return {
    requestId: result.requestId,
    status: approve ? STATUS.LEAVE_REQUEST.APPROVED : STATUS.LEAVE_REQUEST.REJECTED
  };
}

/** 承認待ち申請（管理者は全件、上長は直属の部下のみ） */
function getPendingLeaveRequests_(approver) {
  if (!hasRole_(approver, ROLES.MANAGER)) return [];
  return getAllLeaveRequests_()
    .filter(function(r) { return r.status === STATUS.LEAVE_REQUEST.PENDING && canApprove_(approver, r.employeeId); })
    .sort(function(a, b) { return a.requestedAt < b.requestedAt ? -1 : 1; })
    .map(toPublicLeaveRequest_);
}

// ========================================
// 休暇残数
// ========================================

function rowToLeaveBalance_(row, rowIndex) {
  const cols = COLUMNS.LEAVE_BALANCE;
  return {
    rowIndex: rowIndex,
    row: row,
    employeeId: normalizeId_(row[cols.EMPLOYEE_ID]),
    leaveTypeId: normalizeId_(row[cols.LEAVE_TYPE_ID]),
    year: toNumber_(row[cols.YEAR], 0),
    carriedOver: toNumber_(row[cols.CARRIED_OVER], 0),
    granted: toNumber_(row[cols.GRANTED], 0),
    used: toNumber_(row[cols.USED], 0),
    remaining: toNumber_(row[cols.REMAINING], 0)
  };
}

function getAllLeaveBalances_() {
  return memo_('derived:leave-balances', function() {
    return getSheetRecords_(SHEET_NAMES.LEAVE_BALANCE).map(function(r) { return rowToLeaveBalance_(r.row, r.rowIndex); });
  });
}

/**
 * 現在有効な残数行（その時点の年度以前で最新の年度の行）。
 * 有給は入社日基準で付与するため、付与年度の行が翌付与日まで有効になる。
 */
function getCurrentLeaveBalance_(employeeId, leaveTypeId, asOfYmd) {
  const fy = getFiscalYear_(asOfYmd);
  let current = null;
  getAllLeaveBalances_().forEach(function(b) {
    if (!sameId_(b.employeeId, employeeId) || !sameId_(b.leaveTypeId, leaveTypeId) || b.year > fy) return;
    if (!current || b.year > current.year) current = b;
  });
  return current;
}

function getLeaveBalanceByYear_(employeeId, leaveTypeId, year) {
  return getAllLeaveBalances_().filter(function(b) {
    return sameId_(b.employeeId, employeeId) && sameId_(b.leaveTypeId, leaveTypeId) && b.year === year;
  })[0] || null;
}

/** 従業員の現在有効な休暇残数（休暇種類ごと） */
function getEmployeeLeaveBalances_(employeeId) {
  const today = todayYmd_();
  return getAllLeaveTypes_()
    .map(function(type) {
      const balance = getCurrentLeaveBalance_(employeeId, type.id, today);
      if (!balance) return null;
      return {
        leaveTypeId: type.id,
        leaveTypeName: type.name,
        year: balance.year,
        carriedOver: balance.carriedOver,
        granted: balance.granted,
        used: balance.used,
        remaining: balance.remaining
      };
    })
    .filter(function(b) { return b !== null; });
}

/**
 * 年5日の年次有給休暇の取得義務（労基法39条7項）の状況。
 * 付与日数が10日以上の場合、付与日から1年以内に5日取得させる必要がある。
 * 時間単位の取得は5日に含めない。
 */
function getAnnualLeaveObligation_(employee, asOfYmd) {
  const asOf = asOfYmd || todayYmd_();
  if (!employee || !employee.hireDate) return { applicable: false };
  const grant = getLatestPaidLeaveGrant_(employee.hireDate, asOf);
  if (!grant) return { applicable: false };
  const balance = getLeaveBalanceByYear_(employee.id, getPaidLeaveTypeId_(), getFiscalYear_(grant.date));
  const grantedDays = balance ? balance.granted : grant.days;
  if (grantedDays < 10) return { applicable: false };

  const deadline = addDaysYmd_(addMonthsYmd_(grant.date, 12), -1);
  const taken = getEmployeeLeaveRequests_(employee.id, STATUS.LEAVE_REQUEST.APPROVED)
    .filter(function(r) {
      return isPaidLeaveType_(r.leaveTypeId) && r.unit !== LEAVE_UNITS.HOURLY &&
        r.startDate <= deadline && r.endDate >= grant.date;
    })
    .reduce(function(sum, r) {
      return sum + countLeaveDaysWithin_(r, grant.date, deadline);
    }, 0);

  return {
    applicable: true,
    grantDate: grant.date,
    deadline: deadline,
    requiredDays: ANNUAL_LEAVE_OBLIGATION_DAYS,
    takenDays: taken,
    shortfallDays: Math.max(0, ANNUAL_LEAVE_OBLIGATION_DAYS - taken)
  };
}

/**
 * 申請のうち、期間 [fromYmd, toYmd] に含まれる取得日数。
 * 全日の申請は期間と重なる部分の勤務日数だけを数える（期間をまたぐ申請に対応）。
 * 半日・時間単位は取得日が期間内なら申請の日数をそのまま数える。
 */
function countLeaveDaysWithin_(request, fromYmd, toYmd) {
  if (request.endDate < fromYmd || request.startDate > toYmd) return 0;
  if (request.unit !== LEAVE_UNITS.FULL_DAY) {
    return request.startDate >= fromYmd && request.startDate <= toYmd ? request.daysTaken : 0;
  }
  const from = request.startDate > fromYmd ? request.startDate : fromYmd;
  const to = request.endDate < toYmd ? request.endDate : toYmd;
  return calcLeaveDays_(LEAVE_UNITS.FULL_DAY, from, to, 0, 0, isWorkingDay_);
}

// ========================================
// 通知
// ========================================

function sendLeaveRequestNotification_(requestId, employee, leaveType) {
  const manager = getEmployeeById_(employee.managerId);
  if (!manager || !manager.email) return;
  const request = getLeaveRequest_(requestId);
  if (!request) return;

  const subject = '【休暇申請】' + employee.name + 'さんから休暇申請があります';
  const body = [
    manager.name + '様',
    '',
    employee.name + 'さんから以下の休暇申請がありました。',
    '',
    '■申請内容',
    '・休暇種類: ' + leaveType.name,
    '・期間: ' + request.startDate + ' ～ ' + request.endDate,
    '・取得単位: ' + request.unit + (request.unit === LEAVE_UNITS.HOURLY ? '（' + request.hours + '時間）' : ''),
    '・日数: ' + request.daysTaken + '日',
    '・理由: ' + request.reason,
    '',
    '勤怠管理システムにログインして承認処理をお願いします。'
  ].join('\n');
  sendMail_(manager.email, subject, body);
}

function sendLeaveDecisionNotification_(request, approved, comment) {
  const employee = getEmployeeById_(request.employeeId);
  if (!employee || !employee.email) return;
  const leaveType = getLeaveType_(request.leaveTypeId);
  const label = approved ? '承認' : '却下';
  const body = [
    employee.name + '様',
    '',
    '以下の休暇申請が' + label + 'されました。',
    '',
    '・休暇種類: ' + (leaveType ? leaveType.name : request.leaveTypeId),
    '・期間: ' + request.startDate + ' ～ ' + request.endDate,
    '・日数: ' + request.daysTaken + '日',
    comment ? '・コメント: ' + sanitizeText_(comment, 500) : ''
  ].join('\n');
  sendMail_(employee.email, '【休暇申請】' + label + 'されました', body);
}


// ---- Main.js ----
/**
 * 勤怠管理システム - エントリーポイント・バッチ処理
 *
 * 公開してよい（_ で終わらない）関数は次のものだけ:
 * - doGet / doPost
 * - Api.js の api* 関数
 * - エディタ実行用: initialSetup, generateInitialPasswords（オーナーのみ実行可）
 * - トリガー用: dailyCheck36Agreement, monthlyAggregation, dailyLeaveGrantCheck（トリガー／オーナーのみ実行可）
 */

const TRIGGER_HANDLERS_ = ['dailyCheck36Agreement', 'monthlyAggregation', 'dailyLeaveGrantCheck'];
const INCLUDABLE_FILES_ = ['css', 'javascript'];

// ========================================
// Web アプリ
// ========================================

function doGet(e) {
  const output = HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('勤怠管理システム')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');

  // 既定では他サイトへの埋め込み（クリックジャッキング）を許可しない
  let allowEmbed = false;
  try {
    allowEmbed = isYes_(getSetting_('ALLOW_IFRAME_EMBED'));
  } catch (err) {
    console.error('設定の読み込みに失敗しました:', err);
  }
  if (allowEmbed) {
    output.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return output;
}

/**
 * POST API（外部端末からの打刻など）。
 * body: {"action": "...", "token": "...", ...}
 * token は apiLogin で取得したもの（Google 認証の場合は不要）。
 */
function doPost(e) {
  let result;
  try {
    const data = JSON.parse(e && e.postData ? e.postData.contents : '{}');
    const token = data.token;
    switch (data.action) {
      case 'login':
        result = apiLogin(data.employeeId, data.password);
        break;
      case 'clockIn':
        result = apiClockIn(token, data.note);
        break;
      case 'clockOut':
        result = apiClockOut(token, data.note);
        break;
      case 'createLeaveRequest':
        result = apiCreateLeaveRequest(token, data);
        break;
      case 'approveLeaveRequest':
        result = apiApproveLeaveRequest(token, data.requestId, data.comment);
        break;
      case 'rejectLeaveRequest':
        result = apiRejectLeaveRequest(token, data.requestId, data.comment);
        break;
      case 'updateAttendance':
        result = apiUpdateAttendance(token, data);
        break;
      default:
        result = errorResponse_('不明なアクションです', 'UNKNOWN_ACTION');
    }
  } catch (error) {
    console.error('doPost error:', error);
    result = errorResponse_('リクエストを処理できませんでした', 'BAD_REQUEST');
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

/** テンプレートからのみ使う（index.html の <?!= include_('css') ?>） */
function include_(filename) {
  if (INCLUDABLE_FILES_.indexOf(filename) === -1) throw new Error('include できないファイルです: ' + filename);
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ========================================
// セットアップ（スクリプトエディタから実行）
// ========================================

/** 初期セットアップ: 補助シートの作成・トリガー設定・規程ドキュメントの作成 */
function initialSetup() {
  assertOwner_();
  ensureSheet_(SHEET_NAMES.CREDENTIALS, SHEET_HEADERS.CREDENTIALS);
  ensureSheet_(SHEET_NAMES.AUDIT_LOG, SHEET_HEADERS.AUDIT_LOG);
  ensureSheet_(SHEET_NAMES.MONTHLY_SUMMARY, SHEET_HEADERS.MONTHLY_SUMMARY);
  setupTriggers_();
  setupDocumentSheet_();
  console.log('初期セットアップが完了しました');
}

/**
 * パスワード未設定の在籍者に一時パスワードを発行し、実行ログに出力する。
 * 本人に安全な方法で伝え、初回ログイン後に変更してもらうこと。
 */
function generateInitialPasswords() {
  assertOwner_();
  const issued = withLock_(function() {
    return getActiveEmployees_()
      .filter(function(emp) { return !getCredential_(emp.id); })
      .map(function(emp) {
        const temporary = generateTemporaryPassword_();
        saveCredential_(emp.id, temporary, true);
        return emp.id + '\t' + emp.name + '\t' + temporary;
      });
  });
  if (issued.length === 0) {
    console.log('パスワード未設定の従業員はいません');
    return;
  }
  Logger.log('社員ID\t氏名\t一時パスワード\n' + issued.join('\n'));
}

/** このプロジェクトのトリガーだけを作り直す（他のトリガーは消さない） */
function setupTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (TRIGGER_HANDLERS_.indexOf(trigger.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger('dailyCheck36Agreement').timeBased().atHour(9).everyDays(1).create();
  ScriptApp.newTrigger('monthlyAggregation').timeBased().onMonthDay(1).atHour(1).create();
  ScriptApp.newTrigger('dailyLeaveGrantCheck').timeBased().atHour(0).everyDays(1).create();
  console.log('トリガーを設定しました');
}

// ========================================
// トリガー
// ========================================

/** 毎日: 36協定チェック・年5日取得義務のアラート */
function dailyCheck36Agreement(e) {
  assertTriggerOrOwner_(e);
  const ym = ymOf_(todayYmd_());
  let alertCount = 0;
  getActiveEmployees_().forEach(function(employee) {
    const check = check36Agreement_(employee, ym);
    if (!check.isExempt && check.status !== STATUS.AGREEMENT_36.NORMAL) {
      send36AgreementWarningEmail_(employee, check);
      alertCount++;
    }
  });
  console.log('36協定チェック完了: アラート ' + alertCount + '名');

  if (Number(todayYmd_().slice(8, 10)) === 1) {
    notifyAnnualLeaveObligations_();
  }
}

/** 毎月1日: 前月の月次集計（再実行しても同じ行を上書きする） */
function monthlyAggregation(e) {
  assertTriggerOrOwner_(e);
  const ym = addMonthsYm_(ymOf_(todayYmd_()), -1);
  const count = aggregateMonth_(ym);
  console.log('月次集計完了: ' + ym + ', ' + count + '名');
}

/** 毎日: 入社日基準の有給休暇の自動付与 */
function dailyLeaveGrantCheck(e) {
  assertTriggerOrOwner_(e);
  const granted = grantPaidLeaves_(todayYmd_());
  granted.forEach(function(g) {
    console.log('有給付与: ' + g.employeeName + ' ' + g.date + ' ' + g.days + '日（繰越 ' + g.carriedOver + '日）');
  });
}

// ========================================
// 月次集計
// ========================================

/** 月次集計を作成・更新する。集計した人数を返す */
function aggregateMonth_(yearMonth) {
  return withLock_(function() {
    ensureSheet_(SHEET_NAMES.MONTHLY_SUMMARY, SHEET_HEADERS.MONTHLY_SUMMARY);
    const employees = getActiveEmployees_();
    const paidTypeId = getPaidLeaveTypeId_();
    const absenceTypeId = normalizeId_(getSetting_('ABSENCE_LEAVE_TYPE_ID'));
    const lateThreshold = getSettingNumber_('LATE_THRESHOLD', 0);
    const earlyThreshold = getSettingNumber_('EARLY_LEAVE_THRESHOLD', 0);
    const lastDay = addDaysYmd_(addMonthsYm_(yearMonth, 1) + '/01', -1);
    const firstDay = yearMonth + '/01';

    // 既存行（社員ID＋年月）の位置
    const existingRows = {};
    getSheetRecords_(SHEET_NAMES.MONTHLY_SUMMARY).forEach(function(r) {
      const key = normalizeId_(r.row[COLUMNS.MONTHLY_SUMMARY.EMPLOYEE_ID]) + '|' + toYmOfCell_(r.row[COLUMNS.MONTHLY_SUMMARY.YEAR_MONTH]);
      if (!existingRows[key]) existingRows[key] = r.rowIndex;
    });

    const rows = employees.map(function(employee) {
      const attendance = getMonthlyAttendance_(employee.id, yearMonth);
      const pattern = getWorkPattern_(employee.workPatternId);
      const totals = getMonthlyTotals_(employee.id, yearMonth);
      const check = check36Agreement_(employee, yearMonth);

      let workDays = 0;
      let scheduledMinutes = 0;
      let actualMinutes = 0;
      let lateCount = 0;
      let earlyLeaveCount = 0;

      attendance.forEach(function(record) {
        if (!record.clockIn) return;
        if (record.workType !== WORK_TYPES.NORMAL && record.workType !== WORK_TYPES.HOLIDAY_WORK) return;
        workDays++;
        actualMinutes += record.actualMinutes;
        if (record.workType !== WORK_TYPES.NORMAL || !pattern) return;
        scheduledMinutes += record.scheduledMinutes || pattern.scheduledMinutes;

        // フレックスはコアタイム、それ以外は始業・終業時刻で判定
        const startRef = pattern.isFlex ? pattern.coreStart : pattern.startTime;
        const endRef = pattern.isFlex ? pattern.coreEnd : pattern.endTime;
        if (startRef && parseHm_(record.clockIn) > parseHm_(startRef) + lateThreshold) lateCount++;
        if (endRef && record.clockOut) {
          const out = parseHm_(record.clockOut);
          const overnight = out < parseHm_(record.clockIn);
          if (!overnight && out < parseHm_(endRef) - earlyThreshold) earlyLeaveCount++;
        }
      });

      // 休暇日数は対象月に含まれる日数で按分（月をまたぐ申請に対応）
      let paidLeaveDays = 0;
      let absentDays = 0;
      getEmployeeLeaveRequests_(employee.id, STATUS.LEAVE_REQUEST.APPROVED).forEach(function(request) {
        const isPaid = sameId_(request.leaveTypeId, paidTypeId);
        const isAbsence = sameId_(request.leaveTypeId, absenceTypeId);
        if (!isPaid && !isAbsence) return;
        const days = countLeaveDaysWithin_(request, firstDay, lastDay);
        if (isPaid) paidLeaveDays += days;
        if (isAbsence) absentDays += days;
      });

      return {
        key: employee.id + '|' + yearMonth,
        row: [
          employee.id,
          yearMonth,
          workDays,
          formatHm_(scheduledMinutes),
          formatHm_(actualMinutes),
          formatHm_(totals.scheduledOvertimeMinutes),
          formatHm_(totals.nightMinutes),
          formatHm_(totals.holidayMinutes),
          paidLeaveDays,
          absentDays,
          lateCount,
          earlyLeaveCount,
          check.status,
          formatHm_(getPeriodLegalOvertime_(employee.id, yearMonth)),
          formatDateTime_(new Date()),
          formatHm_(getRoundedLegalOvertime_(employee.id, yearMonth)),
          formatHm_(totals.legalHolidayMinutes)
        ]
      };
    });

    const sheet = getSheet_(SHEET_NAMES.MONTHLY_SUMMARY);
    const toAppend = [];
    rows.forEach(function(item) {
      // '2025/04' が日付に自動変換されないよう、年月はテキストとして書き込む
      item.row[1] = "'" + yearMonth;
      if (existingRows[item.key]) {
        sheet.getRange(existingRows[item.key], 1, 1, item.row.length).setValues([item.row]);
      } else {
        toAppend.push(item.row);
      }
    });
    if (toAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
    }
    invalidateSheet_(SHEET_NAMES.MONTHLY_SUMMARY);
    return rows.length;
  });
}

/** 月次集計シートの「年月」セル（Date または文字列）を 'yyyy/MM' に */
function toYmOfCell_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, getTimeZone_(), 'yyyy/MM');
  const m = String(value || '').match(/^(\d{4})[\/-](\d{1,2})/);
  return m ? m[1] + '/' + String(m[2]).padStart(2, '0') : '';
}

// ========================================
// 有給休暇の付与
// ========================================

const GRANT_LOOKBACK_DAYS_ = 7; // トリガーが失敗した日があっても後日付与できるようにする

/**
 * 入社日基準（6か月後に10日、以後1年ごと）で有給休暇を付与する。
 * 付与日の年度の残数行がすでにあれば付与済みとみなす（何度実行しても二重付与しない）。
 * ※ 出勤率8割の要件、所定労働日数が少ない労働者の比例付与には対応していない。
 */
function grantPaidLeaves_(asOfYmd) {
  return withLock_(function() {
    const paidTypeId = getPaidLeaveTypeId_();
    const leaveType = getLeaveType_(paidTypeId);
    const maxCarryOver = leaveType ? leaveType.maxCarryOver : '';
    const from = addDaysYmd_(asOfYmd, -GRANT_LOOKBACK_DAYS_);
    const granted = [];

    getActiveEmployees_().forEach(function(employee) {
      if (!employee.hireDate) return;
      const schedule = getPaidLeaveGrantSchedule_(employee.hireDate, asOfYmd);
      schedule
        .filter(function(g) { return g.date > from; })
        .forEach(function(grant) {
          const year = getFiscalYear_(grant.date);
          if (getLeaveBalanceByYear_(employee.id, paidTypeId, year)) return;

          // 繰り越せるのは直前の付与期間の行だけ。その行がない場合に、さらに古い（時効済みの）
          // 付与分を拾って繰り越さないよう、直前の付与日の年度の行に限定する
          const previousGrant = grant.index > 0 ? schedule[grant.index - 1] : null;
          const previous = previousGrant
            ? getLeaveBalanceByYear_(employee.id, paidTypeId, getFiscalYear_(previousGrant.date))
            : null;
          const carriedOver = previous ? calcPaidLeaveCarryOver_(previous, maxCarryOver) : 0;
          appendRow_(SHEET_NAMES.LEAVE_BALANCE, [
            employee.id,
            paidTypeId,
            year,
            carriedOver,
            grant.days,
            0,
            carriedOver + grant.days,
            grant.date
          ]);
          granted.push({ employeeName: employee.name, date: grant.date, days: grant.days, carriedOver: carriedOver });
        });
    });
    return granted;
  });
}

/** 年5日の取得義務の期限が近い従業員を管理者へ通知する */
function notifyAnnualLeaveObligations_() {
  const adminEmail = getSetting_('NOTIFICATION_EMAIL');
  if (!adminEmail) return;
  const today = todayYmd_();
  const alertBefore = addMonthsYmd_(today, getSettingNumber_('LEAVE_OBLIGATION_ALERT_MONTHS', 3));
  const lines = [];
  getActiveEmployees_().forEach(function(employee) {
    const ob = getAnnualLeaveObligation_(employee, today);
    if (ob.applicable && ob.shortfallDays > 0 && ob.deadline <= alertBefore) {
      lines.push('・' + employee.name + '（' + employee.department + '）: 取得 ' + ob.takenDays + '日 / 5日、期限 ' + ob.deadline);
    }
  });
  if (lines.length === 0) return;
  sendMail_(String(adminEmail), '【有給休暇】年5日の取得義務の期限が近い従業員がいます', [
    '年次有給休暇の年5日の取得義務（労働基準法第39条第7項）について、期限が近い従業員がいます。',
    '',
    lines.join('\n'),
    '',
    '時季指定などの対応をお願いします。'
  ].join('\n'));
}


// ---- OvertimeService.js ----
/**
 * 勤怠管理システム - 残業・36協定サービス
 *
 * 用語
 * - 所定外残業: 実労働 − 所定労働時間（勤怠記録の「残業時間」列。賃金計算用）
 * - 法定時間外: 1日8時間・1週40時間を超えた労働（36協定の上限管理の対象）
 * - 法定休日労働: 法定休日（設定 LEGAL_HOLIDAY_WEEKDAY）の労働
 */

// ========================================
// 36協定設定
// ========================================

function rowTo36Agreement_(row) {
  const cols = COLUMNS.AGREEMENT_36;
  return {
    id: normalizeId_(row[cols.ID]),
    name: String(row[cols.NAME] || ''),
    monthlyLimit: toNumber_(row[cols.MONTHLY_LIMIT], 0),
    yearlyLimit: toNumber_(row[cols.YEARLY_LIMIT], 0),
    specialMonthlyLimit: toNumber_(row[cols.SPECIAL_MONTHLY_LIMIT], 0),
    specialYearlyLimit: toNumber_(row[cols.SPECIAL_YEARLY_LIMIT], 0),
    specialMonthCount: toNumber_(row[cols.SPECIAL_MONTH_COUNT], LEGAL_36_SPECIAL_MONTH_COUNT),
    warningThreshold: toNumber_(row[cols.WARNING_THRESHOLD], 80),
    department: String(row[cols.DEPARTMENT] || ''),
    note: String(row[cols.NOTE] || '')
  };
}

function getAll36Agreements_() {
  return memo_('derived:agreements', function() {
    return getSheetRecords_(SHEET_NAMES.AGREEMENT_36, true).map(function(r) { return rowTo36Agreement_(r.row); });
  });
}

/** 従業員に適用される36協定（部署別 → 管理監督者 → 既定の順） */
function get36Agreement_(employee) {
  if (!employee) return null;
  const agreements = getAll36Agreements_();
  const byDepartment = agreements.filter(function(a) { return a.department && a.department === employee.department; })[0];
  if (byDepartment) return byDepartment;
  if (employee.role === ROLES.ADMIN || employee.position === '部長') {
    const manager = agreements.filter(function(a) { return a.name === '管理監督者'; })[0];
    if (manager) return manager;
  }
  return agreements.filter(function(a) { return a.id === '36AGR001'; })[0] || null;
}

// ========================================
// 集計
// ========================================

/** 従業員の日別の法定時間外・法定休日労働（全期間を一度だけ計算してメモ化） */
function getLegalBreakdown_(employeeId) {
  return memo_('derived:legal:' + normalizeId_(employeeId), function() {
    const days = getEmployeeAttendance_(employeeId)
      .filter(function(r) { return r.clockIn && r.clockOut; })
      .map(function(r) { return { date: r.date, actualMinutes: r.actualMinutes }; });
    return calcLegalOvertimeByDay_(days, {
      legalHolidayWeekday: getSettingNumber_('LEGAL_HOLIDAY_WEEKDAY', 0),
      weekStartDay: getSettingNumber_('WEEK_START_DAY', 0)
    });
  });
}

/** 従業員の月別集計（メモ化） */
function getMonthlyTotalsMap_(employeeId) {
  return memo_('derived:monthly:' + normalizeId_(employeeId), function() {
    const map = {};
    const ensure = function(ym) {
      return map[ym] = map[ym] || {
        legalOvertimeMinutes: 0,
        legalHolidayMinutes: 0,
        scheduledOvertimeMinutes: 0,
        nightMinutes: 0,
        holidayMinutes: 0
      };
    };
    const legal = getLegalBreakdown_(employeeId);
    Object.keys(legal).forEach(function(date) {
      const m = ensure(ymOf_(date));
      m.legalOvertimeMinutes += legal[date].legalOvertime;
      m.legalHolidayMinutes += legal[date].legalHolidayWork;
    });
    getEmployeeAttendance_(employeeId).forEach(function(r) {
      if (!r.clockOut) return;
      const m = ensure(ymOf_(r.date));
      m.scheduledOvertimeMinutes += r.overtimeMinutes;
      m.nightMinutes += r.nightMinutes;
      m.holidayMinutes += r.holidayMinutes;
    });
    return map;
  });
}

const EMPTY_MONTH_TOTALS_ = {
  legalOvertimeMinutes: 0,
  legalHolidayMinutes: 0,
  scheduledOvertimeMinutes: 0,
  nightMinutes: 0,
  holidayMinutes: 0
};

function getMonthlyTotals_(employeeId, yearMonth) {
  return getMonthlyTotalsMap_(employeeId)[yearMonth] || EMPTY_MONTH_TOTALS_;
}

/** 月の法定時間外（分）。端数処理をしない実労働ベースの値で、36協定の判定に使う */
function getLegalOvertime_(employeeId, yearMonth) {
  return getMonthlyTotals_(employeeId, yearMonth).legalOvertimeMinutes;
}

/**
 * 月次の端数処理を適用した法定時間外（分）。賃金計算用（月次集計）にだけ使う。
 * 36協定の判定に使うと、丸めで上限超えを見逃したり誤検知したりするため使わないこと。
 */
function getRoundedLegalOvertime_(employeeId, yearMonth) {
  return roundMonthlyOvertime_(getLegalOvertime_(employeeId, yearMonth), getMonthlyRoundingMode_());
}

/** 協定期間（開始月〜対象月）の法定時間外合計（分・端数処理なし） */
function getPeriodLegalOvertime_(employeeId, yearMonth) {
  return listYearMonths_(periodStartYm_(yearMonth, getAgreementStartMonth_()), yearMonth)
    .reduce(function(sum, ym) { return sum + getLegalOvertime_(employeeId, ym); }, 0);
}

// ========================================
// 36協定チェック
// ========================================

function check36Agreement_(employee, yearMonth) {
  const ym = yearMonth || ymOf_(todayYmd_());
  const agreement = get36Agreement_(employee);
  if (!agreement || !agreement.monthlyLimit) {
    return {
      employeeId: employee ? employee.id : '',
      yearMonth: ym,
      status: STATUS.AGREEMENT_36.NORMAL,
      message: '労働時間規制対象外',
      isExempt: true,
      warnings: [],
      agreement: agreement
    };
  }

  const recentMonths = [];
  for (let i = 5; i >= 0; i--) {
    const m = addMonthsYm_(ym, -i);
    recentMonths.push({
      yearMonth: m,
      overtimeMinutes: getLegalOvertime_(employee.id, m),
      holidayMinutes: getMonthlyTotals_(employee.id, m).legalHolidayMinutes
    });
  }
  const periodMonths = listYearMonths_(periodStartYm_(ym, getAgreementStartMonth_()), ym).map(function(m) {
    return { yearMonth: m, overtimeMinutes: getLegalOvertime_(employee.id, m) };
  });

  const result = evaluate36Agreement_(agreement, recentMonths, periodMonths);
  const statuses = [STATUS.AGREEMENT_36.NORMAL, STATUS.AGREEMENT_36.WARNING, STATUS.AGREEMENT_36.EXCEEDED];
  return {
    employeeId: employee.id,
    yearMonth: ym,
    isExempt: false,
    status: statuses[result.level],
    warnings: result.warnings,
    agreement: agreement,
    monthlyOvertime: formatHm_(result.monthlyOvertimeMinutes),
    monthlyOvertimeMinutes: result.monthlyOvertimeMinutes,
    monthlyTotal: formatHm_(result.monthlyTotalMinutes),
    yearlyOvertime: formatHm_(result.yearlyOvertimeMinutes),
    yearlyOvertimeMinutes: result.yearlyOvertimeMinutes,
    specialMonthCount: result.specialMonthCount,
    specialMonthCountLimit: result.specialMonthCountLimit,
    maxAverage: formatHm_(result.maxAverageMinutes),
    maxAverageMonths: result.maxAverageMonths
  };
}

function checkAll36Agreements_(yearMonth) {
  return getActiveEmployees_()
    .map(function(employee) {
      const check = check36Agreement_(employee, yearMonth);
      if (check.isExempt) return null;
      return {
        employeeId: employee.id,
        employeeName: employee.name,
        department: employee.department,
        status: check.status,
        monthlyOvertime: check.monthlyOvertime,
        yearlyOvertime: check.yearlyOvertime,
        warnings: check.warnings
      };
    })
    .filter(function(r) { return r !== null; });
}

/** 36協定アラートメール（同じ月・同じステータスでは再送しない） */
function send36AgreementWarningEmail_(employee, check) {
  const props = PropertiesService.getScriptProperties();
  const key = 'mail36:' + employee.id + ':' + check.yearMonth;
  if (props.getProperty(key) === check.status) return;

  const recipients = [];
  if (employee.email) recipients.push(employee.email);
  const manager = getEmployeeById_(employee.managerId);
  if (manager && manager.email) recipients.push(manager.email);
  const adminEmail = getSetting_('NOTIFICATION_EMAIL');
  if (adminEmail) recipients.push(String(adminEmail));
  if (recipients.length === 0) return;

  const label = check.status === STATUS.AGREEMENT_36.EXCEEDED ? '【超過】' : '【警告】';
  const a = check.agreement;
  const body = [
    employee.name + 'さんの時間外労働について、36協定に関するアラートが発生しました。',
    '',
    '■現在の状況（' + check.yearMonth + '）',
    '・ステータス: ' + check.status,
    '・月間の法定時間外: ' + check.monthlyOvertime,
    '・月間の時間外＋休日労働: ' + check.monthlyTotal,
    '・直近' + check.maxAverageMonths + 'か月平均（時間外＋休日）: ' + check.maxAverage,
    '・協定期間の法定時間外累計: ' + check.yearlyOvertime,
    '・原則上限を超えた月数: ' + check.specialMonthCount + '回',
    '',
    '■警告内容',
    check.warnings.map(function(w) { return '・' + w; }).join('\n'),
    '',
    '■36協定上限',
    '・月間上限: ' + a.monthlyLimit + '時間',
    '・年間上限: ' + a.yearlyLimit + '時間',
    '・特別条項 月上限（時間外＋休日）: ' + a.specialMonthlyLimit + '時間',
    '・特別条項 年上限: ' + a.specialYearlyLimit + '時間',
    '',
    '早急に対応をお願いします。'
  ].join('\n');

  sendMail_(recipients, label + ' 36協定 時間外労働アラート - ' + employee.name, body);
  props.setProperty(key, check.status);
}

/** 残業状況（ダッシュボード・残業状況ページ用） */
function getOvertimeSummary_(employee) {
  const today = todayYmd_();
  const ym = ymOf_(today);
  const totals = getMonthlyTotals_(employee.id, ym);
  const check = check36Agreement_(employee, ym);
  const agreement = check.agreement;
  const monthlyLegal = getLegalOvertime_(employee.id, ym);
  const yearlyLegal = getPeriodLegalOvertime_(employee.id, ym);
  const percentage = function(minutes, limitHours) {
    return limitHours > 0 ? Math.round(minutes / 60 / limitHours * 100) : null;
  };

  return {
    yearMonth: ym,
    fiscalYear: getFiscalYear_(today),
    isExempt: check.isExempt,
    monthly: {
      overtime: formatHm_(monthlyLegal),
      scheduledOvertime: formatHm_(totals.scheduledOvertimeMinutes),
      legalHolidayWork: formatHm_(totals.legalHolidayMinutes),
      nightWork: formatHm_(totals.nightMinutes),
      holidayWork: formatHm_(totals.holidayMinutes),
      total: formatHm_(monthlyLegal + totals.legalHolidayMinutes),
      limit: agreement ? agreement.monthlyLimit : null,
      percentage: agreement ? percentage(monthlyLegal, agreement.monthlyLimit) : null
    },
    yearly: {
      overtime: formatHm_(yearlyLegal),
      limit: agreement ? agreement.yearlyLimit : null,
      percentage: agreement ? percentage(yearlyLegal, agreement.yearlyLimit) : null,
      specialMonthCount: check.specialMonthCount || 0,
      specialMonthLimit: check.specialMonthCountLimit || LEGAL_36_SPECIAL_MONTH_COUNT
    },
    maxAverage: check.maxAverage || '0:00',
    status: check.status,
    warnings: check.warnings
  };
}


// ---- config.js ----
/**
 * 勤怠管理システム - 設定ファイル
 *
 * 注意: Apps Script では全ファイルが同じグローバルスコープを共有する。
 * 名前が「_」で終わらない関数はブラウザから google.script.run で呼び出せてしまうため、
 * 内部関数は必ず「_」で終わる名前にすること（公開 API は Api.js に集約）。
 * また、トップレベルで他ファイルの定数を参照しないこと（ファイルの読み込み順に依存するため）。
 */

// タイムゾーン（スプレッドシートのタイムゾーンが取得できない場合の既定値）
const DEFAULT_TIMEZONE = 'Asia/Tokyo';

// スクリプトプロパティのキー
const SCRIPT_PROPERTY_KEYS = {
  SPREADSHEET_ID: 'SPREADSHEET_ID'
};

// シート名定義
const SHEET_NAMES = {
  EMPLOYEES: '従業員マスタ',
  WORK_PATTERNS: '勤務形態マスタ',
  LEAVE_TYPES: '休暇種類マスタ',
  CALENDAR: 'カレンダーマスタ',
  AGREEMENT_36: '36協定設定',
  ATTENDANCE: '勤怠記録',
  LEAVE_REQUESTS: '休暇申請',
  LEAVE_BALANCE: '休暇残数',
  MONTHLY_SUMMARY: '月次集計',
  SETTINGS: '設定',
  DOCUMENTS: 'ドキュメント',
  // 以下は initialSetup() で自動作成される
  CREDENTIALS: '認証情報',
  AUDIT_LOG: '勤怠修正履歴'
};

// 自動作成シートのヘッダー
const SHEET_HEADERS = {
  CREDENTIALS: ['社員ID', 'ソルト', 'パスワードハッシュ', '更新日時', '要変更'],
  AUDIT_LOG: ['日時', '記録ID', '対象社員ID', '対象日', '修正者ID', '項目', '修正前', '修正後', '理由'],
  MONTHLY_SUMMARY: [
    '社員ID', '年月', '出勤日数', '所定労働時間', '実労働時間', '所定外残業時間', '深夜労働時間',
    '休日労働時間', '有給取得日数', '欠勤日数', '遅刻回数', '早退回数', '36協定ステータス',
    '年間法定時間外', '更新日時', '月間法定時間外', '月間法定休日労働'
  ]
};

// 列インデックス定義（0始まり）
const COLUMNS = {
  EMPLOYEES: {
    ID: 0,
    NAME: 1,
    EMAIL: 2,
    DEPARTMENT: 3,
    POSITION: 4,
    WORK_PATTERN_ID: 5,
    HIRE_DATE: 6,
    MANAGER_ID: 7,
    ROLE: 8,
    STATUS: 9
  },
  WORK_PATTERNS: {
    ID: 0,
    NAME: 1,
    START_TIME: 2,
    END_TIME: 3,
    BREAK_MINUTES: 4,
    SCHEDULED_HOURS: 5,
    IS_FLEX: 6,
    CORE_START: 7,
    CORE_END: 8,
    NOTE: 9
  },
  LEAVE_TYPES: {
    ID: 0,
    NAME: 1,
    IS_PAID: 2,
    ANNUAL_DAYS: 3,
    CAN_CARRY_OVER: 4,
    MAX_CARRY_OVER: 5,
    ALLOW_HALF_DAY: 6,
    ALLOW_HOURLY: 7,
    ADVANCE_NOTICE: 8,
    NOTE: 9
  },
  AGREEMENT_36: {
    ID: 0,
    NAME: 1,
    MONTHLY_LIMIT: 2,
    YEARLY_LIMIT: 3,
    SPECIAL_MONTHLY_LIMIT: 4,
    SPECIAL_YEARLY_LIMIT: 5,
    SPECIAL_MONTH_COUNT: 6,
    WARNING_THRESHOLD: 7,
    DEPARTMENT: 8,
    NOTE: 9
  },
  ATTENDANCE: {
    RECORD_ID: 0,
    EMPLOYEE_ID: 1,
    DATE: 2,
    CLOCK_IN: 3,
    CLOCK_OUT: 4,
    BREAK_MINUTES: 5,
    WORK_PATTERN_ID: 6,
    WORK_TYPE: 7,
    SCHEDULED_HOURS: 8,
    ACTUAL_HOURS: 9,
    OVERTIME_HOURS: 10,
    NIGHT_HOURS: 11,
    HOLIDAY_HOURS: 12,
    NOTE: 13,
    PUNCH_METHOD: 14,
    UPDATED_AT: 15
  },
  LEAVE_REQUESTS: {
    REQUEST_ID: 0,
    EMPLOYEE_ID: 1,
    LEAVE_TYPE_ID: 2,
    START_DATE: 3,
    END_DATE: 4,
    UNIT: 5,
    HOURS: 6,
    REQUESTED_AT: 7,
    REASON: 8,
    STATUS: 9,
    APPROVER_ID: 10,
    APPROVED_AT: 11,
    APPROVER_COMMENT: 12,
    DAYS_TAKEN: 13
  },
  LEAVE_BALANCE: {
    EMPLOYEE_ID: 0,
    LEAVE_TYPE_ID: 1,
    YEAR: 2,
    CARRIED_OVER: 3,
    GRANTED: 4,
    USED: 5,
    REMAINING: 6,
    UPDATED_AT: 7
  },
  MONTHLY_SUMMARY: {
    EMPLOYEE_ID: 0,
    YEAR_MONTH: 1
  },
  CREDENTIALS: {
    EMPLOYEE_ID: 0,
    SALT: 1,
    HASH: 2,
    UPDATED_AT: 3,
    MUST_CHANGE: 4
  }
};

// ステータス定義
const STATUS = {
  LEAVE_REQUEST: {
    PENDING: '申請中',
    APPROVED: '承認',
    REJECTED: '却下',
    CANCELLED: '取消'
  },
  EMPLOYEE: {
    ACTIVE: '在籍',
    LEAVE: '休職',
    RETIRED: '退職'
  },
  AGREEMENT_36: {
    NORMAL: '正常',
    WARNING: '警告',
    EXCEEDED: '超過'
  }
};

// 権限
const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  USER: 'user'
};

// 勤務区分
const WORK_TYPES = {
  NORMAL: '通常',
  HOLIDAY_WORK: '休日出勤',
  SUBSTITUTE: '代休',
  PAID_LEAVE: '有給'
};

// 取得単位
const LEAVE_UNITS = {
  FULL_DAY: '全日',
  AM: '午前',
  PM: '午後',
  HOURLY: '時間'
};

// 「設定」シートのキーと既定値
const SETTING_DEFAULTS = {
  FISCAL_YEAR_START: 4,              // 年度開始月
  AGREEMENT_36_START_MONTH: '',      // 36協定の対象期間の開始月（空なら年度開始月）
  LEGAL_HOLIDAY_WEEKDAY: 0,          // 法定休日の曜日（0=日曜 … 6=土曜）
  WEEK_START_DAY: 0,                 // 週の起算曜日（就業規則の定め。0=日曜）
  NIGHT_WORK_START: '22:00',
  NIGHT_WORK_END: '05:00',
  // 日次の残業端数処理: 'なし'（分単位）または '切り上げ'。
  // 日ごとの切り捨て・四捨五入は賃金全額払いの原則に反するため受け付けない（'なし' 扱い）。
  OVERTIME_ROUND: 'なし',
  OVERTIME_UNIT: 15,
  // 月次の残業端数処理: 'なし' または '30分単位'（1時間未満の端数を30分未満切り捨て・30分以上切り上げ）
  OVERTIME_MONTHLY_ROUND: 'なし',
  LATE_THRESHOLD: 0,                 // 遅刻判定の猶予（分）
  EARLY_LEAVE_THRESHOLD: 0,          // 早退判定の猶予（分）
  MAX_SHIFT_HOURS: 24,               // 日付をまたぐ退勤打刻を受け付ける最大勤務時間
  PAID_LEAVE_TYPE_ID: 'LEAVE001',    // 年次有給休暇の休暇種類ID
  ABSENCE_LEAVE_TYPE_ID: 'LEAVE010', // 欠勤の休暇種類ID
  NOTIFICATION_EMAIL: '',            // 管理者への通知先（カンマ区切り可）
  ALLOW_IFRAME_EMBED: 'いいえ',       // Googleサイト等への埋め込みを許可する場合は「はい」
  LEAVE_OBLIGATION_ALERT_MONTHS: 3   // 年5日取得義務の期限が何か月前になったら通知するか
};


// ---- utils.js ----
/**
 * 勤怠管理システム - ユーティリティ関数（GAS 依存部分）
 *
 * パフォーマンス対策として、シートの読み込み結果は「1回の実行の間だけ」メモ化する。
 * （google.script.run の呼び出しやトリガー実行ごとにグローバルは初期化されるため、
 *   実行をまたいで古いデータが残ることはない）
 * 書き込み時は該当シートのメモを破棄する。
 */

const MEMO_ = {};

function memo_(key, factory) {
  if (!Object.prototype.hasOwnProperty.call(MEMO_, key)) {
    MEMO_[key] = factory();
  }
  return MEMO_[key];
}

/** prefix で始まるメモを破棄する（省略時はすべて） */
function clearMemo_(prefix) {
  Object.keys(MEMO_).forEach(function(key) {
    if (!prefix || key.indexOf(prefix) === 0) delete MEMO_[key];
  });
}

/** シートの書き込み後に呼ぶ。シートの値と、そこから派生したメモを破棄する */
function invalidateSheet_(sheetName) {
  clearMemo_('values:' + sheetName);
  clearMemo_('derived:');
}

// ========================================
// エラー・レスポンス
// ========================================

/** 利用者に見せてよいエラー（業務エラー） */
class AppError_ extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'AppError_';
    this.code = code || 'ERROR';
  }
}

function successResponse_(data, message) {
  return {
    success: true,
    message: message || 'Success',
    data: data === undefined ? null : data,
    timestamp: formatDateTime_(new Date())
  };
}

function errorResponse_(message, code) {
  return {
    success: false,
    message: message,
    errorCode: code || 'ERROR',
    timestamp: formatDateTime_(new Date())
  };
}

// ========================================
// スプレッドシート
// ========================================

function getSpreadsheet_() {
  return memo_('spreadsheet', function() {
    const id = PropertiesService.getScriptProperties().getProperty(SCRIPT_PROPERTY_KEYS.SPREADSHEET_ID);
    if (id) return SpreadsheetApp.openById(id);
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
    throw new Error('スクリプトプロパティ「SPREADSHEET_ID」にスプレッドシートIDを設定してください（README 参照）');
  });
}

function getTimeZone_() {
  return memo_('timezone', function() {
    try {
      return getSpreadsheet_().getSpreadsheetTimeZone() || DEFAULT_TIMEZONE;
    } catch (e) {
      return DEFAULT_TIMEZONE;
    }
  });
}

/** シートを取得する。存在しない場合、optional なら null、それ以外は例外 */
function getSheet_(sheetName, optional) {
  const sheet = memo_('sheet:' + sheetName, function() {
    return getSpreadsheet_().getSheetByName(sheetName);
  });
  if (!sheet && !optional) {
    throw new Error('シート「' + sheetName + '」が見つかりません');
  }
  return sheet;
}

/** シートの全値（ヘッダー含む） */
function getSheetValues_(sheetName, optional) {
  return memo_('values:' + sheetName, function() {
    const sheet = getSheet_(sheetName, optional);
    if (!sheet) return [];
    return sheet.getDataRange().getValues();
  });
}

/**
 * ヘッダーを除いた行を {row, rowIndex} で返す（rowIndex はシート上の行番号）。
 * 先頭列が空の行は除外する。
 */
function getSheetRecords_(sheetName, optional) {
  const values = getSheetValues_(sheetName, optional);
  const records = [];
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === '' || values[i][0] === null) continue;
    records.push({ row: values[i], rowIndex: i + 1 });
  }
  return records;
}

function appendRow_(sheetName, rowData) {
  getSheet_(sheetName).appendRow(rowData);
  invalidateSheet_(sheetName);
}

/** 1行をまとめて書き込む（セル単位の setValue を繰り返さない） */
function writeRow_(sheetName, rowIndex, rowData) {
  getSheet_(sheetName).getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  invalidateSheet_(sheetName);
}

/** シートがなければヘッダー付きで作成する */
function ensureSheet_(sheetName, headers) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    clearMemo_('sheet:' + sheetName);
    invalidateSheet_(sheetName);
  }
  return sheet;
}

/** 行データを列数に合わせて複製する（書き込み用） */
function copyRow_(row, length) {
  const copy = row.slice(0, length);
  while (copy.length < length) copy.push('');
  return copy;
}

// ========================================
// 排他制御
// ========================================

/**
 * スクリプトロックを取得して fn を実行する。
 * 同時打刻・二重承認などで読み込み〜書き込みの間に他の処理が割り込まないようにする。
 * ロック取得後にメモを破棄し、必ず最新の値で判定する。
 */
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new AppError_('処理が混み合っています。しばらくしてから再度お試しください', 'LOCK_TIMEOUT');
  }
  try {
    clearMemo_('values:');
    clearMemo_('derived:');
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

// ========================================
// 値の変換
// ========================================

/** シートの値（Date / 文字列）を 'yyyy/MM/dd' に変換する。不正なら '' */
function toYmd_(value) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, getTimeZone_(), 'yyyy/MM/dd');
  }
  if (value === null || value === undefined || value === '') return '';
  return normalizeYmd_(String(value).trim().split(/[ T]/)[0]);
}

/** シートの値（Date / 文字列）を 'HH:mm' に変換する。不正なら '' */
function toHm_(value) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, getTimeZone_(), 'HH:mm');
  }
  if (value === null || value === undefined || value === '') return '';
  const minutes = parseHm_(value);
  if (isNaN(minutes)) return '';
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

/**
 * 時間の長さ（"8:00" / Date / 数値の時間）を分に変換する。
 * 不正・空の場合は defaultMinutes（省略時 0）。
 */
function toDurationMinutes_(value, defaultMinutes) {
  const fallback = defaultMinutes === undefined ? 0 : defaultMinutes;
  if (value === null || value === undefined || value === '') return fallback;
  if (value instanceof Date) {
    const hm = toHm_(value);
    return hm ? parseHm_(hm) : fallback;
  }
  if (typeof value === 'number') {
    return isNaN(value) ? fallback : Math.round(value * 60);
  }
  const str = String(value).trim();
  const minutes = parseHm_(str);
  if (!isNaN(minutes)) return minutes;
  const hours = Number(str);
  return isNaN(hours) ? fallback : Math.round(hours * 60);
}

/** 日時を 'yyyy/MM/dd HH:mm:ss' に変換する */
function formatDateTime_(value) {
  if (!value) return '';
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, getTimeZone_(), 'yyyy/MM/dd HH:mm:ss');
  }
  return String(value);
}

/** 数値に変換する。不正なら defaultValue */
function toNumber_(value, defaultValue) {
  if (value === '' || value === null || value === undefined) return defaultValue;
  const n = Number(value);
  return isNaN(n) ? defaultValue : n;
}

/** ID 同士を比較する（シート上で数値になっていても一致させる） */
function sameId_(a, b) {
  const x = normalizeId_(a);
  return x !== '' && x === normalizeId_(b);
}

function normalizeId_(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/** 衝突しない一意IDを生成する */
function generateId_(prefix) {
  const date = Utilities.formatDate(new Date(), getTimeZone_(), 'yyyyMMdd');
  const random = Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  return prefix + date + '-' + random;
}

/** 今日の日付 'yyyy/MM/dd' */
function todayYmd_() {
  return Utilities.formatDate(new Date(), getTimeZone_(), 'yyyy/MM/dd');
}

/** 現在時刻 'HH:mm' */
function nowHm_() {
  return Utilities.formatDate(new Date(), getTimeZone_(), 'HH:mm');
}

/** 文字列入力の長さ制限 */
function sanitizeText_(value, maxLength) {
  const str = value === null || value === undefined ? '' : String(value);
  return str.trim().slice(0, maxLength || 500);
}

// ========================================
// 設定
// ========================================

function getSystemSettings_() {
  return memo_('values:settings-map', function() {
    const settings = {};
    getSheetRecords_(SHEET_NAMES.SETTINGS, true).forEach(function(record) {
      settings[String(record.row[0]).trim()] = record.row[1];
    });
    return settings;
  });
}

/** 設定値（未設定なら SETTING_DEFAULTS、さらに defaultValue） */
function getSetting_(key, defaultValue) {
  const settings = getSystemSettings_();
  const value = settings[key];
  if (value !== undefined && value !== null && value !== '') return value;
  if (Object.prototype.hasOwnProperty.call(SETTING_DEFAULTS, key) && SETTING_DEFAULTS[key] !== '') {
    return SETTING_DEFAULTS[key];
  }
  return defaultValue === undefined ? null : defaultValue;
}

function getSettingNumber_(key, defaultValue) {
  return toNumber_(getSetting_(key, defaultValue), defaultValue);
}

/** 時刻設定（"22:00" や Date）を分で取得 */
function getSettingMinutes_(key) {
  const hm = toHm_(getSetting_(key));
  const fallback = parseHm_(SETTING_DEFAULTS[key]);
  return hm ? parseHm_(hm) : fallback;
}

function getFiscalYearStartMonth_() {
  return getSettingNumber_('FISCAL_YEAR_START', 4);
}

function getAgreementStartMonth_() {
  return getSettingNumber_('AGREEMENT_36_START_MONTH', getFiscalYearStartMonth_());
}

function getFiscalYear_(ymd) {
  return fiscalYearOf_(ymd, getFiscalYearStartMonth_());
}

/** 日次の残業端数処理モード（'none' | 'up'） */
function getDailyRoundingMode_() {
  const value = String(getSetting_('OVERTIME_ROUND'));
  if (value === '切り上げ') return 'up';
  if (value !== 'なし' && value !== '') {
    console.warn('OVERTIME_ROUND「' + value + '」は日次の端数処理として認められないため、分単位で計算します');
  }
  return 'none';
}

function getMonthlyRoundingMode_() {
  return String(getSetting_('OVERTIME_MONTHLY_ROUND')) === '30分単位' ? 'half-hour' : 'none';
}

function isYes_(value) {
  return value === true || ['はい', 'あり', '可', 'TRUE', 'true', '1', 'yes', 'YES'].indexOf(String(value).trim()) !== -1;
}

// ========================================
// カレンダー
// ========================================

function getHolidaySet_() {
  return memo_('values:holiday-set', function() {
    const set = {};
    getSheetRecords_(SHEET_NAMES.CALENDAR, true).forEach(function(record) {
      const ymd = toYmd_(record.row[0]);
      if (ymd) set[ymd] = true;
    });
    return set;
  });
}

function isHoliday_(ymd) {
  return getHolidaySet_()[ymd] === true;
}

function isWeekend_(ymd) {
  const day = weekdayYmd_(ymd);
  return day === 0 || day === 6;
}

function isWorkingDay_(ymd) {
  return !isWeekend_(ymd) && !isHoliday_(ymd);
}

// ========================================
// メール
// ========================================

function sendMail_(recipients, subject, body) {
  const list = (Array.isArray(recipients) ? recipients : [recipients])
    .join(',')
    .split(',')
    .map(function(s) { return s.trim(); })
    .filter(function(s, i, arr) { return s && arr.indexOf(s) === i; });
  if (list.length === 0) return;
  try {
    MailApp.sendEmail(list.join(','), subject, body);
  } catch (e) {
    console.error('メール送信エラー:', e);
  }
}

/*
 * デモ用の架空データ。サーバー側の関数と同じスコープで実行する（build.js が連結する）。
 * 会社名・氏名・メールはすべて架空。日付は「今日」を基準に毎回作る。
 */
var DEMO_ACCOUNTS_ = [
  { id: 'EMP001', password: 'demo-admin-01', label: '管理者' },
  { id: 'EMP002', password: 'demo-manager-01', label: '上長' },
  { id: 'EMP003', password: 'demo-staff-01', label: '一般社員' }
];

function seedDemo_(documents) {
  var today = todayYmd_();
  var fyStart = (function() {
    var fy = getFiscalYear_(today);
    return fy + '/04/01';
  })();

  function put(name, rows) {
    var sheet = getSpreadsheet_().insertSheet(name);
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  }

  put(SHEET_NAMES.EMPLOYEES, [
    ['社員ID', '氏名', 'メール', '部署', '役職', '勤務形態ID', '入社日', '上長ID', '権限', 'ステータス'],
    ['EMP001', '山本 美咲', 'yamamoto@example.com', '総務部', '部長', 'WP001', '2016/04/01', '', 'admin', '在籍'],
    ['EMP002', '中村 健太', 'nakamura@example.com', '営業部', '課長', 'WP001', '2018/04/01', 'EMP001', 'manager', '在籍'],
    ['EMP003', '佐藤 結衣', 'sato@example.com', '営業部', '一般', 'WP001', '2023/04/01', 'EMP002', 'user', '在籍'],
    ['EMP004', '高橋 大輔', 'takahashi@example.com', '営業部', '主任', 'WP001', '2020/10/01', 'EMP002', 'user', '在籍'],
    ['EMP005', '小林 彩', 'kobayashi@example.com', '総務部', '一般', 'WP001', '2024/04/01', 'EMP001', 'user', '在籍']
  ]);
  put(SHEET_NAMES.WORK_PATTERNS, [
    ['ID', '名称', '始業', '終業', '休憩', '所定労働時間', 'フレックス', 'コア開始', 'コア終了', '備考'],
    ['WP001', '通常勤務', '09:00', '18:00', 60, '8:00', 'なし', '', '', '']
  ]);
  put(SHEET_NAMES.LEAVE_TYPES, [
    ['ID', '名称', '有給/無給', '年間日数', '繰越', '繰越上限', '半日', '時間単位', '事前申請', '備考'],
    ['LEAVE001', '年次有給休暇', '有給', '', '可', 20, '可', '可', '', ''],
    ['LEAVE002', '慶弔休暇', '有給', 5, '不可', '', '不可', '不可', '', ''],
    ['LEAVE003', '夏季休暇', '有給', 3, '不可', '', '不可', '不可', '', '']
  ]);
  var holidays = [
    ['2026/01/01', '元日'], ['2026/01/12', '成人の日'], ['2026/02/11', '建国記念の日'], ['2026/02/23', '天皇誕生日'],
    ['2026/03/20', '春分の日'], ['2026/04/29', '昭和の日'], ['2026/05/04', 'みどりの日'], ['2026/05/05', 'こどもの日'],
    ['2026/05/06', '振替休日'], ['2026/07/20', '海の日'], ['2026/08/11', '山の日'], ['2026/09/21', '敬老の日'],
    ['2026/09/22', '国民の休日'], ['2026/09/23', '秋分の日'], ['2026/10/12', 'スポーツの日'], ['2026/11/03', '文化の日'],
    ['2026/11/23', '勤労感謝の日'], ['2026/12/29', '年末休暇'], ['2026/12/30', '年末休暇'], ['2026/12/31', '年末休暇'],
    ['2027/01/01', '元日'], ['2027/01/04', '年始休暇'], ['2027/01/11', '成人の日'], ['2027/02/11', '建国記念の日'],
    ['2027/02/23', '天皇誕生日'], ['2027/03/22', '振替休日'], ['2027/04/29', '昭和の日'], ['2027/05/03', '憲法記念日'],
    ['2027/05/04', 'みどりの日'], ['2027/05/05', 'こどもの日'], ['2027/07/19', '海の日'], ['2027/08/11', '山の日'],
    ['2027/09/20', '敬老の日'], ['2027/09/23', '秋分の日'], ['2027/10/11', 'スポーツの日'], ['2027/11/03', '文化の日'],
    ['2027/11/23', '勤労感謝の日']
  ];
  put(SHEET_NAMES.CALENDAR, [['日付', '名称']].concat(holidays));
  put(SHEET_NAMES.AGREEMENT_36, [
    ['ID', '名称', '月上限', '年上限', '特別月上限', '特別年上限', '特別回数', '警告閾値', '部署', '備考'],
    ['36AGR001', '一般', 45, 360, 100, 720, 6, 80, '', '']
  ]);
  put(SHEET_NAMES.ATTENDANCE, [
    ['記録ID', '社員ID', '日付', '出勤', '退勤', '休憩', '勤務形態ID', '勤務区分', '所定', '実働', '残業', '深夜', '休日', '備考', '打刻方法', '更新日時']
  ]);
  put(SHEET_NAMES.LEAVE_REQUESTS, [
    ['申請ID', '社員ID', '休暇種類ID', '開始日', '終了日', '単位', '時間数', '申請日時', '理由', 'ステータス', '承認者ID', '承認日時', 'コメント', '取得日数']
  ]);
  put(SHEET_NAMES.LEAVE_BALANCE, [['社員ID', '休暇種類ID', '年度', '繰越', '付与', '使用', '残数', '更新日']]);
  put(SHEET_NAMES.SETTINGS, [['キー', '値'], ['NOTIFICATION_EMAIL', '']]);
  put(SHEET_NAMES.DOCUMENTS, [['ID', 'タイトル', 'コンテンツ', '最終更新日']].concat(documents.map(function(d) {
    return [d.id, d.title, d.html, '2026/04/01'];
  })));
  ensureSheet_(SHEET_NAMES.CREDENTIALS, SHEET_HEADERS.CREDENTIALS);
  ensureSheet_(SHEET_NAMES.AUDIT_LOG, SHEET_HEADERS.AUDIT_LOG);
  ensureSheet_(SHEET_NAMES.MONTHLY_SUMMARY, SHEET_HEADERS.MONTHLY_SUMMARY);
  clearMemo_('');

  // 有給の残数（直近の付与日の年度で登録）
  var employees = getActiveEmployees_();
  var carried = { EMP001: 20, EMP002: 12, EMP003: 4, EMP004: 9, EMP005: 0 };
  employees.forEach(function(emp) {
    var grant = getLatestPaidLeaveGrant_(emp.hireDate, today);
    if (!grant) return;
    var c = carried[emp.id] || 0;
    appendRow_(SHEET_NAMES.LEAVE_BALANCE, [emp.id, 'LEAVE001', getFiscalYear_(grant.date), c, grant.days, 0, c + grant.days, grant.date]);
  });
  clearMemo_('');

  // 休暇申請（承認済み・申請中）
  var byId = {};
  employees.forEach(function(e) { byId[e.id] = e; });
  function nthWorkingDay(fromYmd, step, n) {
    var d = fromYmd;
    var count = 0;
    while (count < n) {
      d = addDaysYmd_(d, step);
      if (isWorkingDay_(d)) count++;
    }
    return d;
  }
  var leaveDays = {};
  function request(empId, typeId, start, end, unit, reason, decide) {
    try {
      var res = createLeaveRequest_(byId[empId], { leaveTypeId: typeId, startDate: start, endDate: end, unit: unit, reason: reason });
      clearMemo_('');
      if (decide) {
        decideLeaveRequest_(byId[byId[empId].managerId] || byId.EMP001, res.requestId || res.id, decide === 'approve', decide === 'approve' ? '承認します' : '');
        clearMemo_('');
        if (decide === 'approve' && unit === '全日') {
          for (var d = start; d <= end; d = addDaysYmd_(d, 1)) leaveDays[empId + d] = true;
        }
      }
    } catch (e) {
      if (typeof console !== 'undefined') console.warn('デモの休暇申請を作れませんでした', e);
    }
  }
  var past1 = nthWorkingDay(today, -1, 12);
  var past2 = nthWorkingDay(today, -1, 25);
  var next1 = nthWorkingDay(today, 1, 6);
  var next2 = nthWorkingDay(today, 1, 10);
  request('EMP003', 'LEAVE001', past2, past2, '全日', '私用のため', 'approve');
  request('EMP004', 'LEAVE001', past1, past1, '午前', '通院のため', 'approve');
  request('EMP003', 'LEAVE001', next1, next1, '全日', '家族の行事のため', null);
  request('EMP004', 'LEAVE001', next2, nthWorkingDay(next2, 1, 1), '全日', '帰省のため', null);
  request('EMP005', 'LEAVE001', next1, next1, '午後', '役所での手続きのため', null);

  // 勤怠記録（年度初めから昨日まで。同じ人・同じ日なら毎回同じ値になるよう疑似乱数を固定）
  function rand(key) {
    var h = 2166136261;
    for (var i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }
  var profile = {
    EMP001: { inBase: 8 * 60 + 40, extra: 40 },
    EMP002: { inBase: 8 * 60 + 45, extra: 80 },
    EMP003: { inBase: 8 * 60 + 50, extra: 30 },
    EMP004: { inBase: 8 * 60 + 35, extra: 200 },
    EMP005: { inBase: 8 * 60 + 52, extra: 15 }
  };
  var forgot = nthWorkingDay(today, -1, 3); // 佐藤さんが退勤を押し忘れた日（修正機能の体験用）
  var rows = [];
  var start = fyStart < addMonthsYmd_(today, -3) ? fyStart : addMonthsYmd_(today, -3);
  for (var d = start; d < today; d = addDaysYmd_(d, 1)) {
    if (!isWorkingDay_(d)) continue;
    employees.forEach(function(emp) {
      if (leaveDays[emp.id + d]) return;
      var p = profile[emp.id];
      var r1 = rand(emp.id + d + 'in');
      var r2 = rand(emp.id + d + 'out');
      var inMin = p.inBase + Math.floor(r1 * 20);
      var outMin = 18 * 60 + Math.floor(r2 * p.extra);
      if (rand(emp.id + d + 'late') > 0.93) outMin += 60 + Math.floor(r2 * 60);
      var clockIn = formatHm_(inMin).padStart(5, '0');
      var clockOut = formatHm_(outMin).padStart(5, '0');
      var row = [
        generateId_('ATT'), emp.id, d, clockIn, clockOut, 60, 'WP001', WORK_TYPES.NORMAL, '8:00',
        '', '', '', '', '', 'Web', d + ' ' + clockOut + ':00'
      ];
      if (emp.id === 'EMP003' && d === forgot) {
        row[4] = '';
        row[13] = '';
      } else {
        applyTimesToRow_(row, null, computeAttendanceTimes_(emp, clockIn, clockOut, 60, 0, 480), WORK_TYPES.NORMAL);
      }
      rows.push(row);
    });
  }
  // 今日：佐藤さん（体験用）以外は出勤済みにしておく
  var nowHm = nowHm_();
  if (isWorkingDay_(today) && nowHm >= '09:00') {
    employees.forEach(function(emp) {
      if (emp.id === 'EMP003') return;
      var inMin = profile[emp.id].inBase + Math.floor(rand(emp.id + today + 'in') * 20);
      var clockIn = formatHm_(inMin).padStart(5, '0');
      rows.push([generateId_('ATT'), emp.id, today, clockIn, '', 60, 'WP001', WORK_TYPES.NORMAL, '8:00', '', '', '', '', '', 'Web', today + ' ' + clockIn + ':00']);
    });
  }
  var attendance = getSpreadsheet_().getSheetByName(SHEET_NAMES.ATTENDANCE);
  if (rows.length) attendance.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  clearMemo_('');

  DEMO_ACCOUNTS_.forEach(function(a) { saveCredential_(a.id, a.password, false); });
  clearMemo_('');
}

window.__SERVER = {
  api: { apiGetSession: apiGetSession, apiLogin: apiLogin, apiLogout: apiLogout, apiChangePassword: apiChangePassword, apiResetPassword: apiResetPassword, apiGetDashboard: apiGetDashboard, apiClockIn: apiClockIn, apiClockOut: apiClockOut, apiGetMonthlyAttendance: apiGetMonthlyAttendance, apiUpdateAttendance: apiUpdateAttendance, apiGetLeaveTypes: apiGetLeaveTypes, apiGetMyLeaveRequests: apiGetMyLeaveRequests, apiCreateLeaveRequest: apiCreateLeaveRequest, apiGetLeaveBalances: apiGetLeaveBalances, apiGetPendingRequests: apiGetPendingRequests, apiApproveLeaveRequest: apiApproveLeaveRequest, apiRejectLeaveRequest: apiRejectLeaveRequest, apiGetOvertimeSummary: apiGetOvertimeSummary, apiGetEmployees: apiGetEmployees, apiGet36Alerts: apiGet36Alerts, apiGetDocument: apiGetDocument },
  clearMemo: clearMemo_,
  accounts: DEMO_ACCOUNTS_,
  seed: function () { seedDemo_([{"id":"work-rules","title":"就業規則","html":"<h3>第1章 総則</h3>\n<h4>（目的）</h4>\n<p>第1条 この就業規則は、株式会社ひなた商事（以下「会社」という）の従業員の勤務条件、服務規律その他必要な事項を定めることを目的とします。</p>\n<h4>（適用範囲）</h4>\n<p>第2条 この就業規則は、会社に雇用される全ての従業員に適用されます。</p>\n<h3>第2章 勤務時間・休憩・休日</h3>\n<h4>（勤務時間）</h4>\n<p>第3条 始業及び終業の時刻は、次の通りとします。</p>\n<p>・通常勤務：9:00～18:00（休憩12:00～13:00）</p>\n<p>・フレックスタイム制：コアタイム 10:00～15:00</p>\n<h4>（休憩）</h4>\n<p>第4条 勤務時間が6時間を超える場合は45分以上、8時間を超える場合は60分以上の休憩を取得するものとします。</p>\n<h4>（休日）</h4>\n<p>第5条 休日は次の通りとします。</p>\n<p>・土曜日</p>\n<p>・日曜日</p>\n<p>・国民の祝日</p>\n<p>・年末年始（12月29日～1月3日）</p>\n<p>・その他会社が指定する日</p>\n<h3>第3章 服務規律</h3>\n<h4>（服務）</h4>\n<p>第6条 従業員は、職務の遂行にあたり、誠実に業務を行うものとします。</p>\n<h4>（遵守事項）</h4>\n<p>第7条 従業員は、次の事項を遵守しなければなりません。</p>\n<p>1. 服務規律を遵守し、職場の秩序を維持すること</p>\n<p>2. 職務上の秘密を漏洩しないこと</p>\n<p>3. 会社の施設、物品を適切に使用すること</p>\n<p>4. ハラスメント行為を行わないこと</p>\n<p>5. 安全衛生に関する規則を遵守すること</p>"},{"id":"leave-rules","title":"休暇規程","html":"<h3>第1章 総則</h3>\n<h4>（目的）</h4>\n<p>第1条 この休暇規程は、従業員の休暇に関する取扱いを定めるものとします。</p>\n<h3>第2章 年次有給休暇</h3>\n<h4>（付与日数）</h4>\n<p>第2条 年次有給休暇は、採用日から6ヶ月経過後に10日を付与し、その後は継続勤務年数に応じて以下の通り付与します。</p>\n<p>継続勤務年数と付与日数：</p>\n<p>・6ヶ月: 10日</p>\n<p>・1年6ヶ月: 11日</p>\n<p>・2年6ヶ月: 12日</p>\n<p>・3年6ヶ月: 14日</p>\n<p>・4年6ヶ月: 16日</p>\n<p>・5年6ヶ月: 18日</p>\n<p>・6年6ヶ月以上: 20日</p>\n<h4>（時季指定）</h4>\n<p>第3条 年次有給休暇の取得時季は、従業員が申請し、会社が承認するものとします。ただし、会社は業務の正常な運営に支障がある場合、時季変更権を行使することができます。</p>\n<h4>（繰越し）</h4>\n<p>第4条 年次有給休暇のうち、取得しなかったものは最大20日まで翌年に繰り越すことができます。</p>\n<h4>（取得単位）</h4>\n<p>第5条 年次有給休暇は、全日、半日（午前・午後）、または時間単位（1時間単位）で取得することができます。</p>\n<h3>第3章 特別休暇</h3>\n<h4>（特別休暇の種類）</h4>\n<p>第6条 特別休暇は以下の通りとします。</p>\n<p>・結婚休暇: 5日</p>\n<p>・配偶者の出産休暇: 2日</p>\n<p>・忌引休暇: 配偶者7日、父母・子5日、祖父母3日、兄弟姉妹3日</p>\n<p>・慶弔休暇: その他会社が認めるもの</p>\n<h3>第4章 育児・介護休暇</h3>\n<h4>（育児休業）</h4>\n<p>第7条 従業員は、子が1歳に達するまで（一定の条件で最長2歳まで）育児休業を取得することができます。</p>\n<h4>（介護休業）</h4>\n<p>第8条 従業員は、要介護状態にある家族を介護するため、通算93日までの介護休業を取得することができます。</p>"},{"id":"attendance-manual","title":"勤怠管理マニュアル","html":"<h3>1. はじめに</h3>\n<p>このマニュアルでは、勤怠管理システムの基本的な操作方法について説明します。</p>\n<h3>2. ログイン方法</h3>\n<p>(1) 管理者から案内された勤怠管理システムのURLを開きます。</p>\n<p>(2) 会社の Google アカウントでアクセスした場合は自動的にログインします。</p>\n<p>(3) それ以外の場合は、社員IDとパスワードを入力して「ログイン」ボタンをクリックします。初回は管理者から受け取った一時パスワードでログインし、パスワードを変更してください。</p>\n<h3>3. 打刻方法</h3>\n<h4>（出勤打刻）</h4>\n<p>(1) ダッシュボードにアクセスします。</p>\n<p>(2) 「出勤」ボタンをクリックします。</p>\n<p>(3) 「出勤を記録しました」と表示されれば完了です。</p>\n<h4>（退勤打刻）</h4>\n<p>(1) ダッシュボードにアクセスします。</p>\n<p>(2) 「退勤」ボタンをクリックします。</p>\n<p>(3) 「退勤を記録しました」と表示されれば完了です。</p>\n<h3>4. 休暇申請手順</h3>\n<p>(1) サイドメニューから「休暇申請」を選択します。</p>\n<p>(2) 「新規申請」ボタンをクリックします。</p>\n<p>(3) 休暇種類、期間、理由を入力します。</p>\n<p>(4) 「申請する」ボタンをクリックします。</p>\n<p>(5) 上長の承認後に休暇が確定します。</p>\n<h3>5. 承認フロー</h3>\n<p>【申請者】 申請 → 【上長】 承認/却下 → 【申請者】 完了通知</p>\n<h3>6. 勤怠記録の確認</h3>\n<p>(1) サイドメニューから「勤怠記録」を選択します。</p>\n<p>(2) 月を選択して自分の勤怠を確認できます。</p>\n<p>(3) 「月間集計」で出勤日数や残業時間を確認できます。</p>\n<h3>7. 注意事項</h3>\n<p>・出勤打刻は始業時刻に行ってください。</p>\n<p>・退勤打刻を忘れると、正確な勤怠管理ができなくなります。</p>\n<p>・休暇申請は事前に行ってください（急な場合は当日中）。</p>\n<p>・打刻忘れの場合は、管理者に連絡してください。</p>"},{"id":"agreement-36","title":"36協定について","html":"<h3>1. 36協定とは</h3>\n<p>36協定（さぶろくきょうてい）とは、労働基準法第36条に基づき、会社と労働者の代表が締結する「時間外労働・休日労働に関する協定」です。この協定を締結し、所轄労働基準監督署に届け出ることで、法定労働時間（1日8時間、週40時間）を超える労働が可能になります。</p>\n<h3>2. 時間外労働の上限</h3>\n<h4>（通常の上限）</h4>\n<p>・月45時間</p>\n<p>・年360時間</p>\n<p>・年間のうち、月45時間を超える月は6ヶ月以内</p>\n<h4>（特別条項適用時の上限）</h4>\n<p>・月100時間未満（休日労働を含む）</p>\n<p>・年720時間以内（休日労働は含まない）</p>\n<p>・複数月平均80時間以内（休日労働を含む）</p>\n<p>・月45時間超は年6回まで</p>\n<h3>3. 割増賃金</h3>\n<p>時間外労働には以下の割増率が適用されます。</p>\n<p>・時間外労働（月60時間まで）: 25%増し</p>\n<p>・時間外労働（月60時間超）: 50%増し</p>\n<p>・深夜労働（22:00～5:00）: 25%増し</p>\n<p>・休日労働: 35%増し</p>\n<p>・時間外＋深夜: 50%増し</p>\n<h3>4. 残業時間の確認方法</h3>\n<p>(1) システムにログインし、サイドメニューから「残業状況」を選択します。</p>\n<p>(2) 36協定ステータスで現在の残業状況を確認できます。</p>\n<p>(3) 月間・年間の残業時間がプログレスバーで表示されます。</p>\n<p>(4) 警告レベルを超えた場合は、ステータスバッジで通知されます。</p>\n<h3>5. 健康確保措置</h3>\n<p>月45時間を超える時間外労働を行った従業員に対しては、以下の健康確保措置を実施します。</p>\n<p>・医師による面接指導の実施</p>\n<p>・勤務間インターバル確保の推奨</p>\n<p>・長時間労働者への注意喚起</p>"},{"id":"telework-rules","title":"テレワーク規程","html":"<h3>第1章 総則</h3>\n<h4>（目的）</h4>\n<p>第1条 このテレワーク規程は、従業員がテレワーク（在宅勤務）を行うにあたり、必要な事項を定めるものとします。</p>\n<h4>（定義）</h4>\n<p>第2条 テレワークとは、情報通信技術を利用して、通常の勤務場所（オフィス）以外の場所で業務を行うことをいいます。</p>\n<h3>第2章 対象者と要件</h3>\n<h4>（対象者）</h4>\n<p>第3条 テレワークの対象者は、以下の全ての条件を満たす従業員とします。</p>\n<p>1. 入社から6ヶ月以上経過していること</p>\n<p>2. 業務上、テレワークが可能な職種であること</p>\n<p>3. 所属長の推薦があること</p>\n<h3>第3章 申請手続き</h3>\n<h4>（申請方法）</h4>\n<p>第4条 テレワークを希望する従業員は、テレワーク申請書を所属長に提出し、承認を得なければなりません。</p>\n<h4>（実施日）</h4>\n<p>第5条 テレワークの実施日は、原則として週3日以内とします。</p>\n<h3>第4章 勤務ルール</h3>\n<h4>（勤務時間）</h4>\n<p>第6条 テレワーク中の勤務時間は、通常の勤務時間と同様とします。</p>\n<h4>（勤怠管理）</h4>\n<p>第7条 テレワーク実施日も、通常通りシステムへの出退勤打刻を行うものとします。</p>\n<h3>第5章 環境整備</h3>\n<h4>（情報セキュリティ）</h4>\n<p>第8条 テレワーク実施にあたり、以下のセキュリティ対策を徹底しなければなりません。</p>\n<p>1. VPN接続の利用</p>\n<p>2. 画面ロックの徹底</p>\n<p>3. 機密情報の適切な取扱い</p>\n<p>4. 公衆Wi-Fiの利用禁止</p>\n<h4>（費用負担）</h4>\n<p>第9条 テレワークに必要な通信費用は、会社が定める基準に基づき補助します。</p>"},{"id":"faq","title":"よくある質問","html":"<h3>Q1. 打刻を忘れてしまいました</h3>\n<p>管理者または上長に連絡し、勤怠記録の修正を依頼してください。システム上でも後から修正申請が可能です。</p>\n<h3>Q2. 自分の休暇残数を確認したい</h3>\n<p>システムにログイン後、サイドメニューの「休暇残数」から確認できます。年次有給休暇の付与日数、使用日数、残日数が一覧で表示されます。</p>\n<h3>Q3. 半日休暇の申請方法を教えてください</h3>\n<p>休暇申請フォームで、取得単位を「午前」または「午後」に選択して申請してください。半日休暇は0.5日として計算されます。</p>\n<h3>Q4. 休暇の申請期限はありますか</h3>\n<p>原則として、休暇開始日の3営業日前までに申請してください。ただし、急な事情の場合は当日でも受け付けます。</p>\n<h3>Q5. 残業時間の上限はありますか</h3>\n<p>36協定に基づき、月45時間、年360時間が上限です。特別条項適用時は月100時間未満（休日労働を含む）、年720時間以内、2〜6か月平均80時間以内（休日労働を含む）となります。システムの「残業状況」ページで現在の残業時間を確認できます。</p>\n<h3>Q6. 深夜残業とは何ですか</h3>\n<p>22:00から5:00までの時間帯の労働を深夜労働といい、通常の賃金に25%以上の割増率が適用されます。</p>\n<h3>Q7. ログインできない場合はどうすればよいですか</h3>\n<p>管理者に連絡してください。社員情報が正しく登録されているか、アカウントが有効かどうかを確認します。パスワードを忘れた場合は、管理者が「管理者設定」画面から一時パスワードを再発行します。なお、5回続けてログインに失敗すると15分間ログインできなくなります。</p>\n<h3>Q8. 有給休暇の繰り越しはできますか</h3>\n<p>当年中に取得しなかった年次有給休暇は、最大20日まで翌年に繰り越すことができます。</p>\n<h3>Q9. テレワーク申請はどうすればよいですか</h3>\n<p>「テレワーク規程」をご確認の上、所属長に相談し、承認を得てください。</p>\n<h3>Q10. 勤怠の修正はどうすればよいですか</h3>\n<p>管理者または上長に連絡し、修正依頼を行ってください。修正が必要な場合は、管理者がシステム上で修正を行います。</p>\n<h3>Q11. 年間の残業時間はどこで確認できますか</h3>\n<p>システムの「残業状況」ページで、月間および年間の残業時間をプログレスバーで確認できます。36協定のステータスも同時に表示されます。</p>"}]); }
};
})(window.__GAS);
