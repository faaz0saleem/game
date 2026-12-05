/**
 * Native, readable "computer" content and result exhibits. Every price,
 * chart point and order preview reads from data available at scene time.
 */
import { availableAt, latestAt, type Close } from '../engine/market';
import { fmtBtc, fmtCents, fmtSats, formatQuote, satsForCents, valueCents } from '../engine/money';
import { PERSON_NAME } from '../engine/names';
import { fmtStoryClock, fmtStoryDate, fmtUtcDate } from '../engine/time';
import { publicAt } from '../engine/world';
import type { GameState, ResultRecord } from '../engine/types';
import { CONTENT } from '../content/index';
import { esc } from './dom';

const series = CONTENT.series;

export function chartSvg(closes: Close[], selected?: string): string {
  const w = 320, h = 170, padL = 46, padR = 12, padT = 14, padB = 32;
  if (!closes.length) return `<p class="muted">No published closes yet.</p>`;
  const vals = closes.map((c) => Number(c.text));
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 0.02) { lo -= 0.02; hi += 0.02; }
  lo = Math.max(0, Math.floor(lo * 100) / 100); hi = Math.ceil(hi * 100) / 100;
  const n = closes.length;
  const x = (i: number) => n === 1 ? (padL + w - padR) / 2 : padL + (i * (w - padL - padR)) / (n - 1);
  const y = (v: number) => padT + ((hi - v) / (hi - lo)) * (h - padT - padB);
  const ticks = [lo, (lo + hi) / 2, hi];
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="BTC daily closes, USD, published so far">`;
  for (const t of ticks) s += `<line x1="${padL}" x2="${w - padR}" y1="${y(t)}" y2="${y(t)}" stroke="#dde3ea"/><text x="${padL - 6}" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="#4a5564">$${t.toFixed(2)}</text>`;
  s += `<line x1="${padL}" x2="${padL}" y1="${padT}" y2="${h - padB}" stroke="#9aa5b2"/><line x1="${padL}" x2="${w - padR}" y1="${h - padB}" y2="${h - padB}" stroke="#9aa5b2"/>`;
  if (n > 1) s += `<polyline points="${closes.map((c, i) => `${x(i)},${y(Number(c.text))}`).join(' ')}" fill="none" stroke="#d98a1e" stroke-width="2.5"/>`;
  closes.forEach((c, i) => {
    const sel = selected === c.date;
    s += `<g class="pt" data-date="${c.date}" tabindex="0" role="button" aria-label="${fmtUtcDate(c.date)} close ${formatQuote(c.close)}"><circle cx="${x(i)}" cy="${y(Number(c.text))}" r="${sel ? 7 : 5}" fill="${sel ? '#1c2a4a' : '#d98a1e'}" stroke="#fff" stroke-width="2"/><circle cx="${x(i)}" cy="${y(Number(c.text))}" r="16" fill="transparent"/></g>`;
    s += `<text x="${x(i)}" y="${h - padB + 16}" font-size="11" text-anchor="middle" fill="#4a5564">${fmtUtcDate(c.date).slice(4)}</text>`;
  });
  s += `<text x="${(padL + w) / 2}" y="${h - 3}" font-size="10" text-anchor="middle" fill="#6c7684">UTC day close · source: Maketo (CC BY 4.0)</text></svg>`;
  return s;
}

function clubHeader(state: GameState): string {
  const last = latestAt(series, state.time);
  const nextPost = last ? '' : '';
  return `<h3>CoinClub · BTC/USD board</h3>` +
    (last
      ? `<div class="muted">Latest published close (UTC day ${esc(fmtUtcDate(last.date))}, 2010)</div><div class="quote-big">${formatQuote(last.close)}</div>`
      : `<div class="muted">No close published yet.</div>`) +
    `<div class="muted">Closes post when the UTC day ends — 7:00 p.m. in Dayton.${nextPost}</div>`;
}

function threads(state: GameState): string {
  const pub = publicAt(state.time).filter((e) => e.id === 'pizza-thread');
  return `<h3 style="margin-top:12px">Board threads</h3>` + pub.map((e) =>
    `<div class="thread"><b>Pizza for bitcoins?</b> — 10,000 BTC for two pizzas<div class="date">Started ${esc(fmtStoryDate(e.at))} · old thread</div></div>`).join('') +
    `<div class="thread"><b>Club seller rules</b> — benchmark = latest published UTC close · $1.00 minimum · bank-linked members only<div class="date">Pinned</div></div>`;
}

function chartPage(state: GameState, selected?: string): string {
  const closes = availableAt(series, state.time);
  const sel = closes.find((c) => c.date === selected) ?? closes[closes.length - 1];
  return clubHeader(state) + chartSvg(closes, sel?.date) +
    (sel ? `<div class="tooltip" aria-live="polite">${esc(fmtUtcDate(sel.date))}, 2010 · close ${formatQuote(sel.close)}</div>` : '') +
    `<p class="muted">Showing ${closes.length} published close${closes.length === 1 ? '' : 's'} as of ${esc(fmtStoryDate(state.time))}, ${esc(fmtStoryClock(state.time))}. Nothing later exists yet.</p>`;
}

function orderPage(state: GameState): string {
  const q = latestAt(series, state.time)!;
  const sats = satsForCents(100, q.close);
  const sup = state.money.bankLinkedBy ? PERSON_NAME[state.money.bankLinkedBy] : '—';
  return clubHeader(state) +
    `<h3 style="margin-top:12px">Order preview</h3><dl class="kv">` +
    `<dt>Spend</dt><dd>$1.00</dd>` +
    `<dt>Price</dt><dd>${formatQuote(q.close)}</dd>` +
    `<dt>Benchmark</dt><dd>${esc(fmtUtcDate(q.date))} close</dd>` +
    `<dt>You receive</dt><dd>${fmtBtc(sats)} BTC</dd>` +
    `<dt>In sats</dt><dd>${fmtSats(sats)}</dd>` +
    `<dt>Fee</dt><dd>$0.00</dd>` +
    `<dt>From</dt><dd>Household balance (${fmtCents(state.money.bankCents)})</dd>` +
    `<dt>Supervised by</dt><dd>${esc(sup)}</dd></dl>` +
    `<span class="blue-btn">Buy</span> <span class="muted">— use the actions below to decide</span>`;
}

function accountPage(state: GameState): string {
  const m = state.money;
  return `<h3>Account</h3><dl class="kv">` +
    `<dt>Bank link</dt><dd>${m.bankLinkedBy ? `Household (${esc(PERSON_NAME[m.bankLinkedBy])} supervises)` : 'None — buying disabled'}</dd>` +
    `<dt>Household balance</dt><dd>${fmtCents(m.bankCents)}</dd>` +
    `<dt>BTC held</dt><dd>${fmtSats(m.sats)} sats</dd>` +
    `<dt>Pocket cash (off-site)</dt><dd>${fmtCents(m.cashCents)}</dd></dl>` +
    (m.bankLinkedBy ? '' : `<span class="grey-btn">Buy — bank-linked members only</span>`);
}

function paperPage(state: GameState): string {
  const q = latestAt(series, state.time)!;
  const sats = satsForCents(100, q.close);
  return clubHeader(state) + `<h3 style="margin-top:12px">Paper tracker</h3><p class="muted">Track a pretend position. No money moves. Paper positions cannot be sold for cash.</p>` +
    `<dl class="kv"><dt>Pretend spend</dt><dd>$1.00</dd><dt>At</dt><dd>${formatQuote(q.close)}</dd><dt>Paper sats</dt><dd>${fmtSats(sats)}</dd></dl>` +
    `<span class="grey-btn">Buy — bank-linked members only</span>`;
}

const BAKERY_HTML = `<html>
<head><title>Brightside Bakery</title></head>
<body bgcolor="#fff6e5">
<h1>Brightside Bakery</h1>
<p>Fresh bread on Wayne Avenue.</p>
<p>Open 6 a.m. to 2 p.m., Tue–Sat.</p>
<p>Call 937-555-0142</p>
</body>
</html>`;

export function bakeryPreview(): string {
  return `<div class="preview-site"><h1>Brightside Bakery</h1><p>Fresh bread on Wayne Avenue.</p><p>Open 6 a.m. to 2 p.m., Tue–Sat.</p><p>Call 937-555-0142</p></div>`;
}

export function skyMap(): string {
  const st = [[60, 40, 2.6, 'Betelgeuse'], [132, 52, 2], [86, 96, 1.7], [100, 100, 1.7], [114, 104, 1.7], [72, 150, 2], [146, 158, 2.6, 'Rigel'], [210, 60, 2.2, 'Aldebaran'], [250, 30, 1.6], [40, 210, 2.8, 'Sirius'], [230, 140, 2, 'Castor'], [244, 156, 2, 'Pollux']] as const;
  let s = `<svg class="skymap" viewBox="0 0 300 240" role="img" aria-label="December sky map over Dayton at 9 p.m.: Orion, Taurus, Gemini; Geminids peak December 13 to 14">`;
  s += `<circle cx="150" cy="120" r="112" fill="#24335f" stroke="#f4efe4" stroke-opacity="0.4"/>`;
  s += `<path d="M60 40 L86 96 L72 150 M132 52 L114 104 L146 158 M86 96 L114 104" stroke="#f4c97c" stroke-opacity="0.6" fill="none"/>`;
  for (const [x, y, r, name] of st) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>${name ? `<text x="${x + 5}" y="${y - 4}" font-size="9" fill="#cdd6e8">${name}</text>` : ''}`;
  s += `<text x="100" y="128" font-size="11" fill="#f4c97c" text-anchor="middle">ORION</text><text x="236" y="176" font-size="10" fill="#f4c97c" text-anchor="middle">GEMINI ✶ Dec 13–14</text>`;
  s += `<text x="150" y="232" font-size="9" fill="#cdd6e8" text-anchor="middle">Dayton · facing southeast · Dec 2010, 9 p.m.</text></svg>`;
  return s;
}

export function calendarTable(marks: boolean, todayDay = 3): string {
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  let s = `<table class="cal" aria-label="December 2010"><caption style="font-weight:700;padding:4px">December 2010</caption><tr>${days.map((d) => `<th>${d}</th>`).join('')}</tr><tr>`;
  const first = 3; // Dec 1, 2010 was a Wednesday
  for (let i = 0; i < first; i++) s += '<td></td>';
  for (let d = 1; d <= 31; d++) {
    const col = (first + d - 1) % 7;
    const mark = marks ? ({ 12: ' ★', 14: ' ♥', 25: ' ▢' } as Record<number, string>)[d] ?? '' : '';
    s += `<td class="${d === todayDay ? 'today' : ''}">${d}${mark}</td>`;
    if (col === 6 && d < 31) s += '</tr><tr>';
  }
  return s + '</tr></table>';
}

function libraryPage(): string {
  return `<h3>Public Library · Catalog</h3><div class="muted">Search: html</div>` +
    `<div class="thread"><b>HTML for the World Wide Web, 4th ed.</b><div class="date">005.72 · Main branch · <b>Available</b> · 1 copy</div></div>` +
    `<div class="thread"><b>Creating Web Pages for Kids</b><div class="date">J 006.7 · Checked out · due Dec 11</div></div>` +
    `<div class="thread"><b>Stars and Planets</b><div class="date">J 523.8 · Branch · Available</div></div>`;
}

export interface PcScreen { addr: string; title: string; render: (tab: string, state: GameState, sel?: string) => string; tabs: { id: string; label: string }[] }

export function pcScreen(id: string): PcScreen {
  switch (id) {
    case 'pc-morning':
      return {
        addr: 'http://coinclub.example/board', title: 'CoinClub — Internet Browser',
        tabs: [{ id: 'chart', label: 'CoinClub' }, { id: 'threads', label: 'Board' }],
        render: (tab, s, sel) => tab === 'threads' ? clubHeader(s) + threads(s) : chartPage(s, sel),
      };
    case 'pc-afternoon':
      return {
        addr: 'C:\\Users\\Family\\Desktop', title: 'Family PC',
        tabs: [{ id: 'notepad', label: 'bakery.html' }, { id: 'club', label: 'CoinClub' }, { id: 'sky', label: 'Sky map' }],
        render: (tab, s, sel) => {
          if (tab === 'notepad') return `<h3>bakery.html — Notepad</h3><pre class="notepad">${esc(BAKERY_HTML)}</pre><h3 style="margin-top:10px">Browser preview</h3>${bakeryPreview()}`;
          if (tab === 'club') return chartPage(s, sel) + threads(s);
          return `<h3>Sky map — print preview</h3>${skyMap()}<p class="muted">1 page · black ink low</p>`;
        },
      };
    case 'pc-quiet':
      return {
        addr: 'http://library.example/catalog', title: 'Family PC',
        tabs: [{ id: 'library', label: 'Library' }, { id: 'sky', label: 'Sky map' }, { id: 'calendar', label: 'Calendar' }],
        render: (tab) => {
          if (tab === 'library') return libraryPage();
          if (tab === 'sky') return `<h3>Sky map — print preview</h3>${skyMap()}`;
          return `<h3>Calendar — print preview</h3>${calendarTable(false)}`;
        },
      };
    case 'pc-club-funded':
      return {
        addr: 'http://coinclub.example/seller', title: 'CoinClub — Internet Browser',
        tabs: [{ id: 'order', label: 'Order' }, { id: 'chart', label: 'Chart' }, { id: 'account', label: 'Account' }],
        render: (tab, s, sel) => tab === 'order' ? orderPage(s) : tab === 'chart' ? chartPage(s, sel) : accountPage(s),
      };
    default:
      return {
        addr: 'http://coinclub.example/seller', title: 'CoinClub — Internet Browser',
        tabs: [{ id: 'chart', label: 'Chart' }, { id: 'paper', label: 'Paper tracker' }, { id: 'account', label: 'Account' }],
        render: (tab, s, sel) => tab === 'paper' ? paperPage(s) : tab === 'chart' ? chartPage(s, sel) : accountPage(s),
      };
  }
}

// ---------------------------------------------------------------------------
// Result exhibits
// ---------------------------------------------------------------------------
export function exhibitHtml(id: string | undefined, r: ResultRecord, s: GameState): string {
  if (!id) return '';
  switch (id) {
    case 'receipt': {
      const t = r.txns.find((x) => x.kind === 'buy');
      if (!t) return '';
      const sup = t.supervisor ? PERSON_NAME[t.supervisor] : '—';
      const q = latestAt(series, s.time)!;
      return `<div class="receipt" role="group" aria-label="Purchase receipt"><h4>CoinClub · Receipt #0001</h4>` +
        `<div class="row"><span>Filled</span><b>Dec 4, 2010 00:05 UTC</b></div>` +
        `<div class="row"><span>Local</span><b>Fri Dec 3, 7:05 p.m. EST</b></div>` +
        `<div class="row"><span>Spent</span><b>${fmtCents(-t.cents)}</b></div>` +
        `<div class="row"><span>Price</span><b>$${t.price} (${t.priceDate} close)</b></div>` +
        `<div class="row"><span>Received</span><b>${fmtBtc(t.sats!)} BTC</b></div>` +
        `<div class="row"><span>Sats</span><b>${fmtSats(t.sats!)}</b></div>` +
        `<div class="row"><span>Fee</span><b>$0.00</b></div>` +
        `<div class="row"><span>From</span><b>Household balance</b></div>` +
        `<div class="row"><span>Supervisor</span><b>${esc(sup)}</b></div>` +
        `<div class="row total"><span>Value now (not cash)</span><b>${fmtCents(valueCents(s.money.sats, q.close))}</b></div>` +
        `<div class="row"><span>Realized proceeds</span><b>${fmtCents(s.money.realizedProceedsCents)}</b></div></div>`;
    }
    case 'register': {
      const t = r.txns.find((x) => x.kind === 'transfer');
      return t ? `<div class="receipt"><h4>Household check register</h4><div class="row"><span>Dec 3 · Miles</span><b>+${fmtCents(t.cents)}</b></div><div class="row"><span>From</span><b>Pocket cash</b></div><div class="row"><span>Supervised by</span><b>${esc(t.supervisor ? PERSON_NAME[t.supervisor] : '—')}</b></div><div class="row total"><span>Miles’s household balance</span><b>${fmtCents(s.money.bankCents)}</b></div></div>` : '';
    }
    case 'paper': {
      const p = s.money.paper[s.money.paper.length - 1];
      return p ? `<div class="receipt"><h4>Paper tracker (practice)</h4><div class="row"><span>Pretend spend</span><b>${fmtCents(p.costCents)}</b></div><div class="row"><span>At</span><b>$${p.price} (${p.priceDate})</b></div><div class="row"><span>Paper sats</span><b>${fmtSats(p.sats)}</b></div><div class="row total"><span>Cash moved</span><b>$0.00</b></div><div class="row"><span>Can be sold for cash</span><b>No</b></div></div>` : '';
    }
    case 'two-dollars':
    case 'one-dollar': {
      const t = r.txns.find((x) => x.kind === 'cash');
      return t ? `<div class="receipt"><h4>Pocket ledger</h4><div class="row"><span>${esc(t.memo)}</span><b>${fmtCents(t.cents, { sign: true })}</b></div><div class="row total"><span>Cash in hand</span><b>${fmtCents(s.money.cashCents)}</b></div></div>` : '';
    }
    case 'bakery-page':
      return `<div class="printout"><div class="addr">file:///C:/Users/Family/Desktop/bakery.html</div>${bakeryPreview()}</div>`;
    case 'quote-card':
      return `<div class="note-card">Thu Dec 2, 2010 — BTC close <b>$0.2550</b><br>source: CoinClub board (UTC day close)<br><small>Fri close posts 7 p.m.</small></div>`;
    case 'star-map':
      return `<div class="printout">${skyMap()}</div>`;
    case 'calendar':
      return `<div class="printout">${calendarTable(true)}</div>`;
    case 'hold-slip':
      return `<div class="receipt"><h4>Hold placed</h4><div class="row"><span>Title</span><b>HTML for the World Wide Web</b></div><div class="row"><span>Pickup</span><b>Main branch, Sat Dec 4</b></div><div class="row"><span>Card</span><b>Mom’s (with permission)</b></div></div>`;
    case 'musk-receipt':
      return `<div class="note-card">Dec 3, 2010 — Miles: Elon Musk, one of the richest people in the world by 2026.<br><small>— dated by Ray, folded into his wallet</small></div>`;
    case 'brace-sketch':
      return `<div class="printout"><svg viewBox="0 0 200 110" width="100%" role="img" aria-label="Sketch of a steel corner brace under the table apron"><rect x="10" y="10" width="180" height="16" fill="none" stroke="#2b3a67" stroke-width="2"/><rect x="150" y="26" width="16" height="78" fill="none" stroke="#2b3a67" stroke-width="2"/><path d="M118 26 H150 V58" fill="none" stroke="#c4513e" stroke-width="4"/><g fill="#c4513e"><circle cx="126" cy="26" r="2.5"/><circle cx="140" cy="26" r="2.5"/><circle cx="150" cy="36" r="2.5"/><circle cx="150" cy="50" r="2.5"/></g><text x="20" y="60" font-size="11" fill="#2b3a67">far end — corner brace, 4 screws</text></svg></div>`;
    default:
      return '';
  }
}
