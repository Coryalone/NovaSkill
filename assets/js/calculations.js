'use strict';

function growth(value, previous) {
  return previous ? (value / previous - 1) * 100 : null;
}

function dailyNeed(scenario, hours) {
  const demand = sales.dayHours * scenarios[scenario].contacts / scenarios.usual.contacts;
  return { demand, minimum: Math.ceil(demand / hours) };
}

function staffing(daily, schedule, reserve) {
  const shifts = daily * 7;
  return {
    shifts,
    base: Math.ceil(shifts / schedule),
    // Use whole percentages to avoid rounding up exact integers due to float error.
    recommended: Math.ceil(shifts * 100 / (schedule * (100 - reserve)))
  };
}

function coverageStatus(coverage) {
  if (coverage < 100) return 'deficit';
  return coverage <= 110 ? 'balance' : 'surplus';
}

function calculate({ managers, scenario, schedule, hours, reserve }) {
  const { demand, minimum } = dailyNeed(scenario, hours);
  const capacity = managers * hours;
  const coverage = capacity * 100 / demand;
  const normal = dailyNeed('usual', hours);
  return {
    demand, minimum, capacity, coverage,
    balance: capacity - demand,
    workload: demand / managers,
    status: coverageStatus(coverage),
    extra: Math.max(0, minimum - managers),
    normalMinimum: normal.minimum,
    // Permanent headcount covers the normal day. Launches require temporary help.
    permanent: staffing(normal.minimum, schedule, reserve),
    selected: staffing(managers, schedule, reserve)
  };
}
