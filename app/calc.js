// LENTERA — pure budget math. No DOM, no storage, no network: every function
// is testable in Node. All money is integer rupiah.
export function fmtRp(n) {
  const v = Math.round(n);
  const sign = v < 0 ? '-' : '';
  const digits = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return sign + 'Rp ' + digits;
}

export function monthIncome(transactions) {
  return transactions.filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
}

export function monthExpense(transactions) {
  return transactions.filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
}

export function categoryTotals(transactions) {
  const out = {};
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    out[t.cat] = (out[t.cat] || 0) + t.amount;
  }
  return out;
}

// Months to reach a savings target with a fixed monthly deposit and an
// annual interest rate (monthly compounding). Returns -1 when the goal can
// never be reached (no deposit and no interest on a shortfall), 0 when the
// target is already met. Caps the simulation at 600 months (50 years).
export function monthsToGoal(target, saved, monthlyDeposit, annualRatePct) {
  if (target <= saved) return 0;
  if (monthlyDeposit <= 0 && annualRatePct <= 0) return -1;
  const monthlyRate = annualRatePct / 100 / 12;
  let balance = saved;
  for (let m = 1; m <= 600; m++) {
    balance = balance * (1 + monthlyRate) + monthlyDeposit;
    if (balance >= target) return m;
  }
  return -1;
}

// Projected balance after n months with a monthly deposit (for the chart).
export function projection(target, saved, monthlyDeposit, annualRatePct, months) {
  const monthlyRate = annualRatePct / 100 / 12;
  let balance = saved;
  const points = [{ month: 0, value: Math.round(balance) }];
  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + monthlyRate) + monthlyDeposit;
    points.push({ month: m, value: Math.round(balance) });
  }
  return points;
}

// A budget edit is clamped: negative or non-numeric input becomes 0.
export function clampBudget(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

// Savings rate for a month: (income - expense) / income, as a percent.
export function savingsRate(income, expense) {
  if (income <= 0) return 0;
  return Math.round(((income - expense) / income) * 1000) / 10;
}
