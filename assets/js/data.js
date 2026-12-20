'use strict';

const sales = {
  months: [
    { label: 'Июнь', warm: 92, hot: 9 },
    { label: 'Июль', warm: 127, hot: 14 },
    { label: 'Август', warm: 176, hot: 18 }
  ],
  launches: { live: 420, peak: 690, maxHot: 86, days: 2 },
  operations: { evening: 64, interval: '18:30–22:30', median: '8 ч 40 мин', fast: 6, working: 34, auto: 65 },
  contractor: { people: 12, shift: 9.2, calls: 96, messages: 118, phoneMinutes: 128, activity: 6.2 },
  funnel: {
    stages: ['Исходная группа', 'Начали диалог', 'Оформили заказ или внесли деньги', 'Полностью оплатили за 14 дней'],
    warm: [100, 64, 18, 7],
    hot: [100, 82, 61, 43]
  },
  dayHours: 48,
  defaults: { managers: 7, scenario: 'usual', schedule: 5, hours: 7, reserve: 15 }
};

const scenarios = {
  usual: { label: 'Обычный день', contacts: sales.months.at(-1).warm },
  live: { label: 'Живой запуск', contacts: sales.launches.live },
  peak: { label: 'Максимальный пик', contacts: sales.launches.peak }
};
