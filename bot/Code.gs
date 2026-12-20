// Google Apps Script, V8. Bind to a new, empty spreadsheet.
const REPORT = 'Задание №1';
const INBOX = 'Задача 2';
const HEADERS = ['Email', 'Дата и время поступления (МСК)', 'Метка доставки'];
const SUMMARY = 'Рекомендуется начать поэтапный переход на собственный отдел продаж со штатом 12 менеджеров при графике 5/2 и кадровом резерве 15%. Собственную команду следует ориентировать на приоритетную обработку горячих заявок и вечернего потока, временно сохранив подрядчика для покрытия пиковых нагрузок. Решение о полном отказе от аутсорсинга необходимо принять по результатам пилота после сравнения скорости обработки, конверсии и стоимости продажи.';

function properties_() {
  return PropertiesService.getScriptProperties();
}

function required_(key) {
  const value = properties_().getProperty(key);
  if (!value) throw new Error('Заполните свойство ' + key);
  return value.trim();
}

function setup() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  const props = properties_();
  if (!file) throw new Error('Запустите setup из таблицы.');
  const id = props.getProperty('SHEET_ID');
  if (id && id !== file.getId()) throw new Error('Выбрана другая таблица.');
  if (!id) {
    const sheets = file.getSheets();
    if (sheets.length !== 1 || sheets[0].getLastRow() !== 0) {
      throw new Error('При первом запуске нужна пустая таблица с одним листом.');
    }
    props.setProperty('SHEET_ID', file.getId());
    sheets[0].setName(REPORT);
  }
  const report = file.getSheetByName(REPORT);
  if (!report) throw new Error('Нет листа с результатами.');
  const inbox = file.getSheetByName(INBOX) || file.insertSheet(INBOX);
  if (inbox.getLastRow() && inbox.getRange('A1').getValue() !== HEADERS[0]) {
    throw new Error('Проверьте заголовок листа для записи.');
  }
  for (const key of ['HOOK_KEY', 'DELIVERY_KEY']) {
    if (!props.getProperty(key)) props.setProperty(key, Utilities.getUuid() + Utilities.getUuid());
  }
  file.setSpreadsheetTimeZone('Europe/Moscow');
  const green = '#303d2c', cream = '#f4f1e8';
  const heading = range => range.setBackground(green).setFontColor(cream).setFontWeight('bold');
  const rows = [
    ['NovaSkill', 'Отчёт о работе отдела продаж  /  июнь — август 2026'],
    ['Лендинг', props.getProperty('SITE_URL') || 'Ожидает публикации'],
    ['Исходный код', props.getProperty('SOURCE_URL') || 'Ожидает публикации'],
    ['Рекомендация', SUMMARY],
    ['Время работы', props.getProperty('REPORT_TIME') || '8 мин · локальная реализация и проверки'],
    ['Инструменты', 'ChatGPT / Codex, HTML, CSS, JavaScript, SVG, Node.js, Playwright, Chrome'],
    ['Ограничения', '15% на отсутствия — допущение. В пиковые дни трудозатраты оценены пропорционально потоку. Экономику полного перехода предстоит проверить.']
  ];
  report.getRange('A1:B7').setValues(rows).setWrap(true).setVerticalAlignment('middle');
  report.setColumnWidth(1, 180).setColumnWidth(2, 620).setRowHeights(1, 7, 48);
  report.setRowHeight(4, 140).setRowHeight(7, 84);
  report.getRange('A2:A7').setBackground(cream).setFontWeight('bold');
  heading(report.getRange('A1:B1'));
  inbox.getRange('A1:C1').setValues([HEADERS]);
  inbox.getRange('E1:F4').setValues([
    ['NovaSkill', 'Бот для сбора email'],
    ['Telegram', props.getProperty('BOT_URL') || 'Ожидает подключения'],
    ['Время работы', props.getProperty('BOT_TIME') || 'Заполнить после проверки'],
    ['Тестовые данные', 'Используйте только адреса на example.com. Адреса видны читателям таблицы.']
  ]).setVerticalAlignment('middle').setWrap(true);
  inbox.setColumnWidth(1, 300).setColumnWidth(2, 255).setColumnWidth(4, 32);
  inbox.setColumnWidth(5, 170).setColumnWidth(6, 380).setRowHeights(1, 4, 44).setRowHeight(4, 70);
  inbox.getRange('E2:E4').setBackground(cream).setFontWeight('bold');
  heading(inbox.getRange('A1:C1'));
  heading(inbox.getRange('E1:F1'));
  inbox.hideColumns(3);
  [report, inbox].forEach(sheet => sheet.setFrozenRows(1));
  SpreadsheetApp.flush();
}

function telegram_(method, payload) {
  const token = required_('BOT_TOKEN');
  try {
    const response = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'post', contentType: 'application/json',
      muteHttpExceptions: true, payload: JSON.stringify(payload)
    });
    const data = JSON.parse(response.getContentText());
    if (response.getResponseCode() === 200 && data.ok) return data.result;
  } catch (ignored) {
    // Network errors may contain a request URL with credentials.
  }
  throw new Error('Не удалось выполнить запрос к Telegram.');
}

function endpoint_() {
  const url = required_('WEB_APP_URL');
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) {
    throw new Error('Нужен адрес опубликованного веб-приложения с окончанием /exec.');
  }
  return url + '/' + required_('HOOK_KEY');
}

function connectBot() {
  const url = endpoint_();
  const username = telegram_('getMe', {}).username;
  if (!/^iloyou[a-z0-9_]*bot$/i.test(username)) throw new Error('Проверьте имя бота.');
  const link = 'https://t.me/' + username;
  const props = properties_();
  if (props.getProperty('BOT_URL') && props.getProperty('BOT_URL') !== link) {
    throw new Error('К этой таблице уже привязан другой бот.');
  }
  const sheet = SpreadsheetApp.openById(required_('SHEET_ID')).getSheetByName(INBOX);
  telegram_('setWebhook', {url: url, allowed_updates:['message'], max_connections:1});
  props.setProperty('BOT_URL', link);
  sheet.getRange('F2').setValue(link);
  checkWebhook();
}

function checkWebhook() {
  const info = telegram_('getWebhookInfo', {});
  if (info.url !== endpoint_()) throw new Error('Адрес webhook не совпал.');
  console.log('Очередь обновлений: ' + info.pending_update_count);
  if (info.last_error_date) console.log('Последняя ошибка доставки: ' + new Date(info.last_error_date*1000).toISOString());
}

function isEmail_(text) {
  if (text.length > 254 || text.includes('..')) return false;
  const parts = text.split('@');
  if (parts.length !== 2 || parts[0].length > 64 || parts[0].endsWith('.')) return false;
  return /^[a-z0-9][a-z0-9._%+-]*$/i.test(parts[0]) &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(parts[1]);
}

function saveEmail_(updateId, email) {
  const sheet = SpreadsheetApp.openById(required_('SHEET_ID')).getSheetByName(INBOX);
  if (!sheet || sheet.getRange('A1').getValue() !== HEADERS[0]) {
    throw new Error('Лист для записи недоступен.');
  }
  // Atomic row write. Column C stores an opaque marker, never a Telegram ID.
  const signature = Utilities.computeHmacSha256Signature(String(updateId), required_('DELIVERY_KEY'));
  const key = 'evt_' + Utilities.base64EncodeWebSafe(signature);
  const last = sheet.getLastRow();
  const found = sheet.getRange(2, 3, Math.max(1, last - 1), 1)
    .createTextFinder('^' + key + '(:ok)?$').useRegularExpression(true).matchCase(true).findNext();
  if (found) return found.getValue() === key ? found : null;
  // Metadata in E:F does not participate in the append position.
  let row = sheet.getRange(sheet.getMaxRows(), 1).getNextDataCell(SpreadsheetApp.Direction.UP).getRow() + 1;
  if (sheet.getRange(sheet.getMaxRows(), 1).getValue() !== '') row = sheet.getMaxRows() + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  sheet.getRange(row, 1).setNumberFormat('@');
  sheet.getRange(row, 2).setNumberFormat('dd.MM.yyyy HH:mm:ss');
  sheet.getRange(row, 1, 1, 3).setValues([[email, new Date(), key]]);
  SpreadsheetApp.flush();
  const marker = sheet.getRange(row, 3);
  if (sheet.getRange(row, 1).getValue() !== email || marker.getValue() !== key) {
    throw new Error('Запись не подтверждена.');
  }
  return marker;
}

function handle_(update) {
  const msg = update.message;
  if (!Number.isSafeInteger(update.update_id) || !msg || !msg.chat ||
      msg.chat.type !== 'private' || !Number.isSafeInteger(msg.chat.id) || msg.from?.is_bot) return;
  const send = text => telegram_('sendMessage', {chat_id: msg.chat.id, text: text});
  const input = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (/^\/start(?:@\w+)?(?:\s|$)/i.test(input)) {
    send('Пришлите один тестовый email, например pilot@example.com. Адрес будет виден всем, у кого есть ссылка на таблицу. Не отправляйте личные данные.');
    return;
  }
  if (!isEmail_(input)) {
    send('Не удалось распознать email. Попробуйте ещё раз, например pilot@example.com.');
    return;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(12000);
  try {
    let marker;
    try {
      marker = saveEmail_(update.update_id, input);
    } catch (ignored) {
      send('Не удалось подтвердить запись. Проверьте таблицу и повторите отправку, если адреса в ней нет.');
      return;
    }
    if (!marker) return;
    send('Готово! Email записан в таблицу.');
    marker.setValue(marker.getValue() + ':ok');
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  const ok = () => HtmlService.createHtmlOutput('ok');
  if (!e || !e.pathInfo || e.pathInfo !== required_('HOOK_KEY') ||
      !e.postData || e.postData.length > 100000) return ok();
  let update;
  try {
    update = JSON.parse(e.postData.contents);
  } catch (ignored) {
    return ok();
  }
  if (update) handle_(update);
  return ok();
}
