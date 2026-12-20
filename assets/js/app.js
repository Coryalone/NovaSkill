'use strict';

const byId = id => document.getElementById(id);
const fmt = (n, digits = 1, fixed = false) => n.toLocaleString('ru-RU', {
  maximumFractionDigits: digits, minimumFractionDigits: fixed ? digits : 0
});
const change = n => '+' + fmt(n, 1, !Number.isInteger(n)) + '%';
const row = (title, value) => `<div><dt>${title}</dt><dd>${value}</dd></div>`;
const { months, contractor, launches, operations, funnel, defaults } = sales;
const baseline = calculate(defaults);
const totalGrowth = key => growth(months.at(-1)[key], months[0][key]);

function drawCover() {
  // The three labelled points share a linear scale. The fine contours are illustrative.
  const y = months.map(m => 304 - m.warm * 1.26);
  const x = [69, 274, 479];
  const dots = months.map((m, i) => `
    <path d="M${x[i]} ${y[i]}V307" stroke="#424c36" stroke-dasharray="3 4"/>
    <circle cx="${x[i]}" cy="${y[i]}" r="6" fill="#303d2c" stroke="#f4f1e8" stroke-width="2.5"/>
    <text x="${x[i]}" y="${y[i]-19}" class="value">${m.warm}</text>
    <text x="${x[i]}" y="333">${m.label}</text>`).join('');
  const contours = Array.from({length: 36}, (_, i) => {
    const t = i / 35;
    const a = y[0] + (304 - y[0]) * t;
    const b = y[1] + (304 - y[1]) * t;
    const c = y[2] + (304 - y[2]) * t;
    const wave = Math.sin(t * Math.PI);
    return `<path d="M0 ${a + 9 * (1-t)} Q35 ${a} 69 ${a}
      C135 ${a - 3*(1-t)} 177 ${b + 38 * wave} 274 ${b - 21 * wave}
      S409 ${c + 14*(1-t) + 42*wave} 479 ${c}
      Q518 ${c - 8*(1-t) - 23*wave} 548 ${c - 12*(1-t)}"
      stroke-width="${i === 0 ? 2.8 : 0.94}" />`;
  }).join('');
  byId('landscape').innerHTML = `<svg role="img" aria-label="${months.map(m=>m.label + ' ' + m.warm).join(', ')}" viewBox="0 0 548 345">
    <defs><pattern id="ink" patternUnits="userSpaceOnUse" width="4" height="4"><rect width="4" height="2.35" fill="#c36b45"/></pattern></defs>
    <circle cx="361" cy="93" r="63" fill="url(#ink)"/>
    <path d="M0 192 Q35 ${y[0]} 69 ${y[0]} C135 ${y[0]-3} 177 ${y[1]} 274 ${y[1]}
      S409 ${y[2]+14} 479 ${y[2]} Q518 ${y[2]-8} 548 ${y[2]-12} V304H0Z" fill="#f4f1e8"/>
    <g fill="none" stroke="#374831">${contours}</g>${dots}</svg>`;
}

function renderSummary() {
  drawCover();
  document.querySelectorAll('[data-field="recommended"]').forEach(el => {
    el.textContent = baseline.permanent.recommended;
  });
  const items = [
    ['Рост тёплых контактов', change(totalGrowth('warm')), 'с июня по август', 'M3 19L10 12L14 16L25 5M16 5H25V14'],
    ['Первое касание', operations.median, 'медиана ожидания', 'M14 2A12 12 0 1 1 13.99 2 M14 7V14L19 17'],
    ['Минимум в смене', baseline.minimum, 'менеджеров ежедневно', 'M10 4a4 4 0 1 0 .01 0M2 24v-2a8 7 0 0 1 16 0v2M19 4a4 4 0 0 1 0 8M21 16q5 1 5 8'],
    ['Рекомендуемый штат', baseline.permanent.recommended, 'график 5/2 · резерв 15%', 'M2 7h24v18H2zM8 3v7M20 3v7M3 13h22M10 18l3 3 6-5']
  ];
  byId('kpis').innerHTML = items.map(([name, value, note, icon]) =>
    `<div><dt><svg viewBox="0 0 28 28" aria-hidden="true"><path d="${icon}"/></svg>${name}</dt><dd>${value}<small>${note}</small></dd></div>`).join('');
}

function installSwitch(id, callback) {
  const buttons = [...byId(id).querySelectorAll('button')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button));
      callback(button.value);
    });
  }
  callback(buttons.find(b => b.getAttribute('aria-pressed') === 'true').value);
}

function showMonth(index) {
  const current = months[index], previous = months[index - 1];
  const max = Math.ceil(Math.max(...months.map(m => m.warm)) / 50) * 50;
  byId('bars').innerHTML = [0, 0.25, 0.5, 0.75, 1].map(t =>
    `<div class="gridline" style="bottom:${t * 100}%"><span>${max*t}</span></div>`).join('') +
    months.map((m,i) => `<div class="pair ${i === +index ? 'active' : ''}">
      ${['warm','hot'].map(k => `<div class="bar ${k}" style="height:${m[k]*100/max}%"><b>${m[k]}</b></div>`).join('')}
      <span>${m.label}</span></div>`).join('');
  byId('monthDetails').innerHTML = `<h3>${current.label} · в среднем за день</h3>` +
    ['warm','hot'].map((key,i) => {
      const rate = growth(current[key], previous?.[key]);
      return `<div class="monthStat ${key}"><strong>${current[key]}</strong><span>${i ? 'Горячие заявки' : 'Тёплые контакты'}
        ${rate === null ? '' : `<small>${change(rate)} к прошлому месяцу</small>`}</span></div>`;
    }).join('') + `<p>За весь период число тёплых контактов выросло на ${fmt(totalGrowth('warm'))}%, горячих заявок — на ${fmt(totalGrowth('hot'))}%.</p>`;
}

function renderDemand() {
  byId('period').innerHTML = months.map((m,i) => `<button type="button" value="${i}" aria-pressed="${i===months.length-1}">${m.label}</button>`).join('');
  installSwitch('period', showMonth);
  byId('peaks').textContent = `На живом запуске поток в среднем в ${fmt(launches.live/scenarios.usual.contacts)} раза выше обычного августовского. Пик обычно длится два дня. Максимум горячих заявок — ${launches.maxHot} за день.`;
  byId('comparisons').innerHTML = Object.values(scenarios).map(({label,contacts},i) =>
    `<div>${i ? label : 'Обычный день в августе'}<b>${contacts}</b></div><div class="rail"><i style="width:${contacts/launches.peak*100}%"></i></div>`).join('');
}

function renderOperations() {
  const { evening, interval, auto, fast, working, median } = operations;
  byId('distribution').innerHTML = `<div><strong>${evening}%</strong>с ${interval.replace('–', ' до ')}</div>
    <div><strong>${100-evening}%</strong>в остальное время</div><div style="--share:${evening}%"></div>`;
  byId('automation').innerHTML = `<strong>На ${auto}% сообщений</strong> сначала отвечает только автоматика. Менеджер подключается позже или вовсе не вступает в диалог. Доля потерянных обращений неизвестна.`;
  byId('response').innerHTML = row('Медиана первого касания', median) +
    row('Ответ за 15 минут', fast + '%') + row('Ответ за 3 рабочих часа', working + '%');
  const { people, shift, calls, messages, phoneMinutes, activity } = contractor;
  byId('contractor').innerHTML = row('в штате', people) + row('в среднем в смене', fmt(shift)) +
    row('попыток звонка', calls) + row('сообщений', messages) + row('на линии с гудками', phoneMinutes + ' мин') +
    row('активности', fmt(activity) + ' ч');
  byId('activity').textContent = `Звонки, сообщения и время указаны за день на менеджера. Команда в среднем фиксирует ${fmt(shift)} × ${fmt(activity)} = ${fmt(shift*activity,2)} ч активности в день. Сравнивать их напрямую с ${sales.dayHours} ч полезной работы нельзя. Стоит проверить расписание вечерних смен и очерёдность обработки заявок.`;
}

function showCohort(key) {
  const group = funnel[key];
  const hot = key === 'hot';
  byId('stages').innerHTML = funnel.stages.map((s,i) =>
    `<div class="stage"><div>${s}<b>${group[i]}%</b></div><div class="rail"><i class="${key}" style="width:${group[i]}%"></i></div></div>`).join('');
  byId('conversion').innerHTML = `<h3>Полная оплата за 14 дней</h3>
    <strong class="${key}">${group.at(-1)}%</strong><p>Из 100 ${hot ? 'горячих заявок' : 'тёплых контактов'} до полной оплаты дошли ${group.at(-1)}. У ${hot ? 'тёплых контактов' : 'горячих заявок'} этот показатель составляет ${funnel[hot ? 'warm' : 'hot'].at(-1)}%.</p>`;
  byId('cohortNote').textContent = `В августе на одну горячую заявку приходилось около ${fmt(months.at(-1).warm/months.at(-1).hot)} тёплого контакта. Группы могут пересекаться. Разница в конверсии даёт повод проверить приоритет горячих заявок в пилоте, но сама по себе не доказывает влияние скорости ответа.`;
}

function updateCalculator() {
  const values = Object.fromEntries(new FormData(byId('settings')));
  const params = { scenario: values.scenario };
  for (const key of ['managers', 'hours', 'reserve', 'schedule']) {
    params[key] = Number(values[key]);
    const output = document.querySelector(`output[for="${key}"]`);
    if (output) output.value = fmt(params[key]) + (key === 'reserve' ? '%' : '');
  }
  const { managers, scenario, schedule, hours, reserve } = params;
  const r = calculate(params);
  const statuses = { deficit: 'Дефицит', balance: 'Баланс', surplus: 'Резерв' };
  const time = value => fmt(value) + ' ч';
  byId('calculator').dataset.state = r.status;
  byId('arc').style.strokeDasharray = Math.min(r.coverage, 100) + ' 100';
  byId('percent').textContent = fmt(r.coverage) + '%';
  byId('status').textContent = statuses[r.status];
  byId('hoursSummary').innerHTML = row('Требуется в день', time(r.demand)) + row('Доступно', time(r.capacity)) +
    row('На менеджера', time(r.workload)) + row(r.balance < 0 ? 'Не хватает' : 'Запас времени', time(Math.abs(r.balance))) +
    row('Минимум в смене', r.minimum);
  const peak = scenario !== 'usual';
  const need = r.extra ? `Нужно добавить в смену ещё ${r.extra} чел.` : 'Выбранной смены достаточно по сумме часов.';
  byId('explanation').textContent = peak
    ? `Сценарная оценка для ${scenarios[scenario].contacts} контактов в день. ${need} На пиковые дни можно привлечь подрядчика. Постоянный штат рассчитан по обычному дню.`
    : `При потоке ${scenarios.usual.contacts} контактов в день требуется минимум ${r.minimum} чел. в смене. ${need}`;
  byId('basis').textContent = `Обычный день · минимум ${r.normalMinimum} чел. в смене · график ${schedule}/${7-schedule} · резерв ${reserve}%.`;
  if (!peak && managers !== r.normalMinimum) {
    byId('basis').textContent += ` Для выбранной смены из ${managers} чел. ежедневно штат составит ${r.selected.base} чел. без резерва и ${r.selected.recommended} чел. с резервом.`;
  }
  byId('headcount').innerHTML = row('Базовый', r.permanent.base) + row('С резервом', r.permanent.recommended);
  const d = dailyNeed('usual', hours);
  byId('methodText').innerHTML = `
    <p>Потребность в обычный день — ${sales.dayHours} полезных часов. Для запуска считаем, что трудозатраты растут пропорционально потоку. В выбранном сценарии это ${sales.dayHours} × ${scenarios[scenario].contacts} / ${scenarios.usual.contacts} = ${time(r.demand)}. Пиковые оценки нужно проверить на практике.</p>
    <p>Мощность смены — ${managers} × ${fmt(hours)} = ${time(r.capacity)}. Покрытие показывает отношение мощности к потребности. До 100% есть дефицит, от 100 до 110% включительно — баланс, выше — резерв. Кольцо заполняется до 100%. Указанные границы условны.</p>
    <p>Для обычного дня делим ${sales.dayHours} на ${fmt(hours)} и округляем вверх до ${d.minimum}. За неделю нужно ${sales.dayHours * 7} ч и ${r.permanent.shifts} целых смен. Делим смены на ${schedule}, округляем вверх и получаем штат без резерва. При 7 людях в день нужны 49 смен. Восемь сотрудников на графике 6/1 закроют только 48.</p>
    <p>Резерв — предполагаемая доля недоступных смен из-за отпусков и других отсутствий. Исходные 15% — допущение. Штат с резервом равен ${r.permanent.shifts} / (${schedule} × ${fmt(1-reserve/100,2)}) с округлением вверх. Такой резерв не гарантирует покрытие запуска.</p>`;
}

function setupCalculator() {
  byId('scenario').innerHTML = Object.entries(scenarios).map(([key,s]) =>
    `<option value="${key}">${s.label} · ${s.contacts}</option>`).join('');
  byId('scenario').querySelector(`[value="${defaults.scenario}"]`).defaultSelected = true;
  for (const key of ['managers','hours','reserve']) byId(key).defaultValue = defaults[key];
  byId('settings').querySelector(`[name="schedule"][value="${defaults.schedule}"]`).defaultChecked = true;
  byId('settings').addEventListener('input', updateCalculator);
  byId('settings').addEventListener('reset', () => setTimeout(updateCalculator, 0));
  updateCalculator();
  byId('decisionBasis').textContent = `Для обычного дня нужно ${sales.dayHours} полезных часов. При ${defaults.hours} часах на человека достаточно ${baseline.minimum} менеджеров в смене. Это ${baseline.permanent.shifts} смен в неделю и ${baseline.permanent.base} сотрудников при графике 5/2. Если заложить ${defaults.reserve}% на отсутствия, понадобится ${baseline.permanent.recommended} человек.`;
}

renderSummary();
renderDemand();
renderOperations();
installSwitch('cohort', showCohort);
setupCalculator();
