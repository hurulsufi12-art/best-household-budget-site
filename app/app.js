// LENTERA — Anggaran Keluarga. Hash router + views + state.
// State lives in memory and is saved to localStorage (key lentera-v1) when
// available; every storage access is wrapped so the site keeps working
// where storage is blocked. No network, no fetch, no cookies.
import { DATA } from './data.js';
import { fmtRp, monthIncome, monthExpense, categoryTotals, monthsToGoal, projection, clampBudget, savingsRate } from './calc.js';

const STORE_KEY = 'lentera-v1';
const MONTHS = ['2026-11', '2026-10'];
const MONTH_LABEL = { '2026-11': 'November 2026', '2026-10': 'Oktober 2026' };

function loadState() {
  const seed = {
    month: '2026-11',
    transactions: DATA.transactions.map((t) => ({ ...t })),
    budgets: { ...DATA.budgets },
    goals: DATA.goals.map((g) => ({ ...g })),
  };
  try {
    const raw = window.localStorage && window.localStorage.getItem(STORE_KEY);
    if (!raw) return seed;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.transactions) || !saved.budgets) return seed;
    return { month: MONTHS.includes(saved.month) ? saved.month : '2026-11', transactions: saved.transactions, budgets: saved.budgets, goals: saved.goals || seed.goals };
  } catch {
    return seed;
  }
}

function saveState() {
  try {
    if (window.localStorage) window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch { /* storage unavailable: keep working in memory */ }
}

const state = loadState();
let txFilter = 'Semua';
let txQuery = '';
let saveTarget = 12000000;
let saveMonthly = 1000000;
let saveRate = 6;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function monthTx() { return state.transactions.filter((t) => t.month === state.month); }
function monthName() { return MONTH_LABEL[state.month]; }

// --- SVG charts (pure, no libraries) ---
function donutChart(totals) {
  const cats = Object.keys(totals);
  const total = cats.reduce((s, c) => s + totals[c], 0) || 1;
  const cx = 110, cy = 110, r = 82, ir = 52;
  let a0 = -Math.PI / 2, parts = '';
  for (const c of cats) {
    const frac = totals[c] / total;
    const a1 = a0 + frac * Math.PI * 2;
    const large = frac > 0.5 ? 1 : 0;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const xi1 = cx + ir * Math.cos(a1), yi1 = cy + ir * Math.sin(a1);
    const xi0 = cx + ir * Math.cos(a0), yi0 = cy + ir * Math.sin(a0);
    parts += `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L ${xi1.toFixed(1)} ${yi1.toFixed(1)} A ${ir} ${ir} 0 ${large} 0 ${xi0.toFixed(1)} ${yi0.toFixed(1)} Z" fill="${DATA.categoryColors[c]}"/>`;
    a0 = a1;
  }
  const legend = cats.map((c) => `<li><span class="dot" style="background:${DATA.categoryColors[c]}"></span>${esc(c)} — ${fmtRp(totals[c])}</li>`).join('');
  return `<div class="donut-wrap"><svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Pengeluaran per kategori">`
    + parts
    + `<text x="110" y="104" text-anchor="middle" font-size="13" fill="#6b5d4f">Total</text>`
    + `<text x="110" y="126" text-anchor="middle" font-size="14" font-weight="700" fill="#2b2118">${fmtRp(total)}</text></svg>`
    + `<ul class="legend">${legend}</ul></div>`;
}

function barChart6() {
  const max = Math.max(...DATA.monthly.map((m) => Math.max(m.income, m.expense)));
  const w = 620, h = 240, padL = 70, padB = 26, padT = 12;
  const cw = w - padL - 10, ch = h - padT - padB, bw = cw / DATA.monthly.length;
  let bars = '';
  DATA.monthly.forEach((m, i) => {
    const x = padL + i * bw;
    const ih = (m.income / max) * ch, eh = (m.expense / max) * ch;
    bars += `<rect x="${(x + bw * 0.18).toFixed(1)}" y="${(padT + ch - ih).toFixed(1)}" width="${(bw * 0.28).toFixed(1)}" height="${ih.toFixed(1)}" fill="#2f7d4f" rx="2"/>`
      + `<rect x="${(x + bw * 0.52).toFixed(1)}" y="${(padT + ch - eh).toFixed(1)}" width="${(bw * 0.28).toFixed(1)}" height="${eh.toFixed(1)}" fill="#b3402e" rx="2"/>`
      + `<text x="${(x + bw / 2).toFixed(1)}" y="${(padT + ch + 18).toFixed(1)}" text-anchor="middle" font-size="11" fill="#6b5d4f">${m.label}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Pemasukan vs pengeluaran 6 bulan">`
    + `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ch}" stroke="#d8cfc2"/>`
    + `<line x1="${padL}" y1="${padT + ch}" x2="${w - 10}" y2="${padT + ch}" stroke="#d8cfc2"/>${bars}</svg>`
    + `<p class="chart-key"><span class="key-in">Pemasukan</span><span class="key-out">Pengeluaran</span></p>`;
}

function lineProjection(points, target) {
  const w = 620, h = 230, padL = 70, padB = 26, padT = 14;
  const max = Math.max(target, ...points.map((p) => p.value));
  const cw = w - padL - 12, ch = h - padT - padB;
  const x = (i) => padL + (i / (points.length - 1)) * cw;
  const y = (v) => padT + ch - (v / max) * ch;
  let d = '';
  points.forEach((p, i) => { d += (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(p.value).toFixed(1) + ' '; });
  let dots = '';
  points.forEach((p, i) => {
    if (i % 2 === 0 || i === points.length - 1) {
      dots += `<circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="3" fill="#2f7d4f"/>`
        + `<text x="${x(i).toFixed(1)}" y="${(padT + ch + 18).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#6b5d4f">+${p.month} bln</text>`;
    }
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Proyeksi tabungan">`
    + `<line x1="${padL}" y1="${y(target).toFixed(1)}" x2="${w - 12}" y2="${y(target).toFixed(1)}" stroke="#b3402e" stroke-dasharray="5 4"/>`
    + `<text x="${w - 12}" y="${(y(target) - 6).toFixed(1)}" text-anchor="end" font-size="11" fill="#b3402e">Target ${fmtRp(target)}</text>`
    + `<path d="${d}" fill="none" stroke="#2f7d4f" stroke-width="2.5"/>${dots}</svg>`;
}

// --- Views ---
function monthSwitcher() {
  return `<div class="month-switch" role="group" aria-label="Pilih bulan">`
    + MONTHS.map((m) => `<button type="button" data-month="${m}" class="${m === state.month ? 'on' : ''}">${MONTH_LABEL[m]}</button>`).join('')
    + `</div>`;
}

function viewDashboard() {
  const tx = monthTx();
  const inc = monthIncome(tx), exp = monthExpense(tx), rest = inc - exp;
  const rate = savingsRate(inc, exp);
  const totals = categoryTotals(tx);
  const recent = [...tx].sort((a, b) => b.day - a.day).slice(0, 5)
    .map((t) => `<li><span class="tx-day">${t.day} Nov</span><span>${esc(t.desc)}</span><span class="amt ${t.type}">${t.type === 'income' ? '+' : '−'}${fmtRp(t.amount)}</span></li>`).join('');
  const goals = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    return `<li><div class="goal-head"><strong>${esc(g.name)}</strong><span>${fmtRp(g.saved)} / ${fmtRp(g.target)} · ${pct}%</span></div>`
      + `<div class="bar"><span style="width:${pct}%"></span></div></li>`;
  }).join('');
  return `<h1>Dashboard — ${monthName()}</h1><p class="sub">${esc(DATA.family)} · ${esc(DATA.familyDetail)}</p>${monthSwitcher()}`
    + `<div class="kpi-grid">`
    + `<article class="kpi in"><p class="kpi-label">Pemasukan</p><p class="kpi-value">${fmtRp(inc)}</p><p class="kpi-sub">${tx.filter((t) => t.type === 'income').length} pemasukan</p></article>`
    + `<article class="kpi out"><p class="kpi-label">Pengeluaran</p><p class="kpi-value">${fmtRp(exp)}</p><p class="kpi-sub">${tx.filter((t) => t.type === 'expense').length} pengeluaran</p></article>`
    + `<article class="kpi rest"><p class="kpi-label">Sisa bulan ini</p><p class="kpi-value">${fmtRp(rest)}</p><p class="kpi-sub">Tingkat tabungan ${rate}%</p></article>`
    + `</div><div class="two-col">`
    + `<section class="card"><h2>Pengeluaran per kategori</h2>${donutChart(totals)}</section>`
    + `<section class="card"><h2>Tujuan tabungan</h2><ul class="goals">${goals}</ul></section>`
    + `</div><section class="card"><h2>Transaksi terakhir</h2><ul class="recent">${recent}</ul>`
    + `<p><a class="btn" href="#/transaksi">Lihat semua transaksi →</a> <a class="btn ghost" href="#/transaksi">+ Tambah transaksi</a></p></section>`;
}

function viewBudget() {
  const totals = categoryTotals(monthTx());
  const rows = Object.keys(state.budgets).map((cat) => {
    const spent = totals[cat] || 0, budget = state.budgets[cat];
    const widthPct = Math.min(100, Math.round((spent / budget) * 100));
    const showPct = Math.round((spent / budget) * 100);
    const over = spent > budget;
    return `<article class="budget-row"><div class="budget-head"><strong>${esc(cat)}</strong>`
      + `<span>${fmtRp(spent)} / ${fmtRp(budget)} · ${showPct}%</span></div>`
      + `<div class="bar ${over ? 'over' : ''}"><span style="width:${widthPct}%"></span></div>`
      + `<div class="budget-foot"><span class="${over ? 'over-text' : 'ok-text'}">${over ? 'Melebihi ' + fmtRp(spent - budget) : 'Sisa ' + fmtRp(budget - spent)}</span>`
      + `<label>Ubah anggaran <input type="number" min="0" step="50000" value="${budget}" data-cat="${esc(cat)}"> <button type="button" data-save-cat="${esc(cat)}">Simpan</button></label></div></article>`;
  }).join('');
  const totalBudget = Object.values(state.budgets).reduce((s, v) => s + v, 0);
  const totalSpent = Object.values(totals).reduce((s, v) => s + v, 0);
  return `<h1>Anggaran bulanan — ${monthName()}</h1><p class="sub">Total anggaran ${fmtRp(totalBudget)} · terpakai ${fmtRp(totalSpent)}</p>${monthSwitcher()}`
    + `<div class="budget-list">${rows}</div>`
    + `<p class="note">Ubah angka anggaran lalu tekan Simpan — perubahan tersimpan di perangkat ini dan langsung mengubah dashboard.</p>`;
}

function viewTransactions() {
  const cats = ['Semua', ...Object.keys(state.budgets)];
  let list = monthTx().filter((t) => (txFilter === 'Semua' || t.cat === txFilter || (txFilter === 'Gaji' && t.type === 'income')));
  if (txQuery) list = list.filter((t) => t.desc.toLowerCase().includes(txQuery.toLowerCase()));
  list = [...list].sort((a, b) => b.day - a.day);
  const rows = list.map((t, i) => {
    const idx = state.transactions.indexOf(t);
    return `<tr><td>${t.day}</td><td>${esc(t.cat)}</td><td>${esc(t.desc)}</td>`
      + `<td class="amt ${t.type}">${t.type === 'income' ? '+' : '−'}${fmtRp(t.amount)}</td>`
      + `<td><button type="button" class="del" data-del="${idx}" aria-label="Hapus ${esc(t.desc)}">Hapus</button></td></tr>`;
  }).join('');
  return `<h1>Transaksi — ${monthName()}</h1><p class="sub">${list.length} transaksi ditampilkan</p>${monthSwitcher()}`
    + `<section class="card"><h2>Tambah transaksi</h2><form id="add-form">`
    + `<label>Tanggal <input type="number" name="day" min="1" max="31" value="30" required></label>`
    + `<label>Kategori <select name="cat">${Object.keys(state.budgets).map((c) => `<option>${esc(c)}</option>`).join('')}<option>Gaji</option></select></label>`
    + `<label>Deskripsi <input type="text" name="desc" maxlength="60" placeholder="cth. Belanja mingguan" required></label>`
    + `<label>Jumlah (Rp) <input type="number" name="amount" min="1000" step="1000" placeholder="100000" required></label>`
    + `<label>Tipe <select name="type"><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select></label>`
    + `<button type="submit">Tambah</button><span id="add-msg" role="status"></span></form></section>`
    + `<section class="card"><h2>Daftar transaksi</h2>`
    + `<div class="controls"><label>Cari <input id="tx-search" type="search" placeholder="Cari deskripsi…" value="${esc(txQuery)}"></label> `
    + `<label>Kategori <select id="tx-filter">${cats.map((c) => `<option ${c === txFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>`
    + `<table><thead><tr><th>Tgl</th><th>Kategori</th><th>Deskripsi</th><th>Jumlah</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5">Tidak ada transaksi yang cocok.</td></tr>'}</tbody></table></section>`;
}

function viewSavings() {
  const months = monthsToGoal(saveTarget, 0, saveMonthly, saveRate);
  const goalText = months === -1 ? 'Tidak tercapai dengan setoran ini — naikkan setoran bulanan atau turunkan target.'
    : months === 0 ? 'Target sudah tercapai.'
    : `Tercapai dalam <strong>${months} bulan</strong>${months >= 12 ? ` (${Math.floor(months / 12)} tahun ${months % 12} bulan)` : ''}.`;
  const pts = months > 0 && months <= 60 ? projection(saveTarget, 0, saveMonthly, saveRate, months) : projection(saveTarget, 0, saveMonthly, saveRate, 12);
  const goals = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
    return `<li><div class="goal-head"><strong>${esc(g.name)}</strong><span>${fmtRp(g.saved)} / ${fmtRp(g.target)} · ${pct}%</span></div>`
      + `<div class="bar"><span style="width:${pct}%"></span></div><p class="goal-note">${esc(g.note)} — kurang ${fmtRp(g.target - g.saved)} lagi.</p></li>`;
  }).join('');
  return `<h1>Rencana tabungan</h1><p class="sub">Tiga tujuan ${esc(DATA.family)} — dan kalkulator untuk tujuan barumu.</p>`
    + `<section class="card"><h2>Tujuan tabungan</h2><ul class="goals">${goals}</ul></section>`
    + `<section class="card"><h2>Kalkulator tabungan</h2>`
    + `<div class="calc-grid">`
    + `<label>Target tabungan <output>${fmtRp(saveTarget)}</output><input id="calc-target" type="range" min="1000000" max="100000000" step="1000000" value="${saveTarget}"></label>`
    + `<label>Setoran per bulan <output>${fmtRp(saveMonthly)}</output><input id="calc-monthly" type="range" min="0" max="5000000" step="100000" value="${saveMonthly}"></label>`
    + `<label>Bunga per tahun <output>${saveRate}%</output><input id="calc-rate" type="range" min="0" max="12" step="0.5" value="${saveRate}"></label>`
    + `</div><p class="calc-result">${goalText}</p>${lineProjection(pts, saveTarget)}</section>`;
}

function viewReport() {
  const tips = DATA.tips.map((t) => `<li><strong>${esc(t.title)}</strong><p>${esc(t.body)}</p></li>`).join('');
  const rows = DATA.monthly.map((m) => `<tr><td>${m.label} 2026</td><td>${fmtRp(m.income)}</td><td>${fmtRp(m.expense)}</td><td class="${m.income - m.expense >= 0 ? 'ok-text' : 'over-text'}">${fmtRp(m.income - m.expense)}</td></tr>`).join('');
  return `<h1>Laporan bulanan</h1><p class="sub">Juni – November 2026 · ${esc(DATA.family)}</p>`
    + `<section class="card"><h2>Pemasukan vs pengeluaran (6 bulan)</h2>${barChart6()}</section>`
    + `<section class="card"><h2>Ringkasan per bulan</h2><table><thead><tr><th>Bulan</th><th>Pemasukan</th><th>Pengeluaran</th><th>Sisa</th></tr></thead><tbody>${rows}</tbody></table></section>`
    + `<section class="card"><h2>Tips hemat dari datamu</h2><ul class="tips">${tips}</ul></section>`;
}

// --- Router + events ---
const ROUTES = {
  '/': { title: 'Dashboard', render: viewDashboard },
  '/anggaran': { title: 'Anggaran', render: viewBudget },
  '/transaksi': { title: 'Transaksi', render: viewTransactions },
  '/tabungan': { title: 'Tabungan', render: viewSavings },
  '/laporan': { title: 'Laporan', render: viewReport },
};

function currentPath() {
  const hash = window.location.hash || '#/';
  const path = hash.slice(1) || '/';
  return ROUTES[path] ? path : '/';
}

export function render() {
  const path = currentPath();
  document.getElementById('view').innerHTML = ROUTES[path].render();
  document.title = ROUTES[path].title + ' — LENTERA, Anggaran Keluarga';
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + path);
  });
  wireEvents(path);
  window.scrollTo(0, 0);
}

function wireEvents(path) {
  document.querySelectorAll('[data-month]').forEach((b) => {
    b.addEventListener('click', () => { state.month = b.getAttribute('data-month'); saveState(); render(); });
  });
  if (path === '/anggaran') {
    document.querySelectorAll('[data-save-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-save-cat');
        const input = document.querySelector(`input[data-cat="${cat}"]`);
        state.budgets[cat] = clampBudget(input ? input.value : 0);
        saveState();
        render();
      });
    });
  }
  if (path === '/transaksi') {
    const form = document.getElementById('add-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const amount = clampBudget(fd.get('amount'));
      const day = clampBudget(fd.get('day'));
      const desc = String(fd.get('desc') || '').trim();
      const msg = document.getElementById('add-msg');
      if (amount < 1000 || day < 1 || day > 31 || !desc) {
        msg.textContent = 'Periksa isian: tanggal 1–31, jumlah minimal Rp 1.000, deskripsi wajib.';
        return;
      }
      state.transactions.push({
        month: state.month, day, cat: String(fd.get('cat')), desc,
        amount, type: String(fd.get('type')),
      });
      saveState();
      render();
    });
    document.getElementById('tx-search').addEventListener('input', (e) => {
      txQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const back = document.getElementById('tx-search');
      if (back) { back.focus(); back.setSelectionRange(pos, pos); }
    });
    document.getElementById('tx-filter').addEventListener('change', (e) => {
      txFilter = e.target.value;
      render();
    });
    document.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.transactions.splice(Number(btn.getAttribute('data-del')), 1);
        saveState();
        render();
      });
    });
  }
  if (path === '/tabungan') {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => { fn(Number(el.value)); render(); });
    };
    bind('calc-target', (v) => { saveTarget = v; });
    bind('calc-monthly', (v) => { saveMonthly = v; });
    bind('calc-rate', (v) => { saveRate = v; });
  }
}

window.addEventListener('hashchange', render);
render();
