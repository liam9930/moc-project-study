const PAGE = 60;
const RELEASE = '__release';
const isRelease = (p) => p.startsWith('製作發行') || p === '本土語言專輯';
const state = { grants: [], artists: new Map(), shown: PAGE, filtered: [] };
const $ = (id) => document.getElementById(id);

const fmt = (n) => n.toLocaleString('zh-TW');
const money = (n) => (n >= 1e8 ? `${(n / 1e8).toFixed(2)} 億` : n >= 1e4 ? `${fmt(Math.round(n / 1e4))} 萬` : `${fmt(n)} 元`);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 金額級距（萬元，含下限不含上限）。依實際分布切：國藝會多在 10–30 萬，影視局專輯多在 50–200 萬
const BANDS = [
  ['未滿 10 萬', null, 10], ['10–30 萬', 10, 30], ['30–50 萬', 30, 50], ['50–100 萬', 50, 100],
  ['100–200 萬', 100, 200], ['200–500 萬', 200, 500], ['500 萬以上', 500, null],
];
const STATUS = { '完成': ['已完成', 'ok'], '執行中': ['執行中', 'warn'], '其他': ['評估表未標進度', ''] };

async function init() {
  const [grants, artists, programs] = await Promise.all([
    fetch('data/grants.json').then((r) => r.json()),
    fetch('data/artists.json').then((r) => r.json()),
    fetch('data/programs.json').then((r) => r.json()),
  ]).catch(() => { $('grid').textContent = '資料載入失敗，請重新整理。'; throw new Error('load'); });
  // 網站本身的重複列不顯示
  state.grants = grants.filter((g) => !g.flags.includes('網站重複列'));
  for (const a of artists) state.artists.set(a.name, a);
  state.programs = programs.programs;
  state.programsSource = programs.source;
  state.byId = new Map(grants.map((g) => [g.id, g]));

  const years = [...new Set(state.grants.map((g) => g.year))].filter(Boolean).sort((a, b) => b - a);
  $('year').innerHTML += years.map((y) => `<option value="${y}">${y} 年（${y + 1911}）</option>`).join('');
  const funders = [...new Set(state.grants.map((g) => g.funder))].sort();
  $('funder').innerHTML = `<option value="">所有補助單位</option>` + funders.map((f) => `<option>${esc(f)}</option>`).join('');
  $('funder').hidden = funders.length < 2;
  $('funder-note').textContent = funders.length < 2 ? `目前收錄的補助都來自${funders[0]}。`
    : `收錄 ${funders.length} 個用稅金補助音樂的單位：${funders.join('、')}。`;
  fillPrograms('', RELEASE);

  // 類別跟著補助單位變：只列該單位有的類別；原本選的類別還在就保留
  $('funder').addEventListener('input', () => fillPrograms($('funder').value, $('program').value));
  $('bands').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-band]');
    if (!b) return;
    const [, lo, hi] = BANDS[+b.dataset.band];
    const same = $('amin').value === String(lo ?? '') && $('amax').value === String(hi ?? '');
    $('amin').value = same ? '' : lo ?? '';
    $('amax').value = same ? '' : hi ?? '';
    state.shown = PAGE; apply();
  });
  for (const id of ['q', 'funder', 'year', 'program', 'sort', 'onlyWork', 'amin', 'amax']) $(id).addEventListener('input', () => { state.shown = PAGE; apply(); });
  $('more').addEventListener('click', () => { state.shown += PAGE; render(); });
  window.addEventListener('hashchange', route);
  apply();
  route();
}

// 上方的總數只跟著年度與補助單位變，不受類別、搜尋影響，才看得出「那一年總共發了多少」
function fillPrograms(funder, keep) {
  const gs = funder ? state.grants.filter((g) => g.funder === funder) : state.grants;
  const progs = [...new Set(gs.map((g) => g.program))].filter(Boolean).sort();
  const hasRelease = progs.some(isRelease);
  $('program').innerHTML = (hasRelease ? `<option value="${RELEASE}">音樂作品（專輯、EP、原聲帶）</option>` : '')
    + `<option value="">所有類別</option>`
    + progs.map((p) => `<option value="${esc(p)}">${esc(p)}（${fmt(gs.filter((g) => g.program === p).length)}）</option>`).join('');
  const ok = keep === '' || (keep === RELEASE ? hasRelease : progs.includes(keep));
  $('program').value = ok ? keep : '';
}

function renderStats(year, funder) {
  const gs = state.grants.filter((g) => (!year || g.year === year) && (!funder || g.funder === funder));
  const total = gs.reduce((s, g) => s + g.amount, 0);
  const music = gs.filter((g) => isRelease(g.program)).reduce((s, g) => s + g.amount, 0);
  const artists = new Set(gs.map((g) => g.artist).filter(Boolean)).size;
  const ys = gs.map((g) => g.year).filter(Boolean);
  const label = year ? `${year} 年（${year + 1911}）` : ys.length ? `${Math.min(...ys)}–${Math.max(...ys)} 年` : '';
  $('stats').innerHTML = [
    [money(total), `${label}補助總額`],
    ...(music ? [[money(music), '其中影視局音樂作品類']] : []),
    [fmt(gs.length), '補助案'],
    [fmt(artists), '可辨識的藝人'],
  ].map(([b, t]) => `<div class="stat"><b>${b}</b><span>${t}</span></div>`).join('');
}

function programBlock(name, p) {
  return `<div class="pinfo">
    <b>${esc(name)}</b>${p.cap ? `<span class="chip">${esc(p.cap)}</span>` : ''}
    <p><span class="small">補助對象：</span>${esc(p.who)}</p>
    <p><span class="small">條件：</span>${esc(p.conditions)}</p>
    <p class="small">依據「${esc(p.basis)}」，${esc(p.version)}</p>
  </div>`;
}

// 選了類別就說明這類補助給誰、要符合什麼條件
function renderProgramInfo(prog) {
  const P = state.programs || {};
  let names;
  if (prog === RELEASE) names = Object.keys(P).filter(isRelease);
  else if (prog) names = [prog];
  else names = Object.keys(P);
  const blocks = names.filter((n) => P[n]).map((n) => programBlock(n, P[n])).join('');
  const label = prog === RELEASE ? '音樂作品類包含哪些補助？' : prog ? `「${prog}」補助給誰？` : '各類補助給誰？';
  $('program-info').innerHTML = blocks ? `<details ${prog && prog !== RELEASE ? 'open' : ''}>
    <summary>${esc(label)}</summary>
    <div class="pinfo-grid">${blocks}</div>
    <p class="small">摘錄自<a href="${esc(state.programsSource)}" target="_blank" rel="noopener">文化部獎補助資訊網</a>的各要點，條件以當年度官方要點為準。</p>
  </details>` : '';
}

function apply() {
  const q = $('q').value.trim().toLowerCase();
  const year = +$('year').value || null;
  const prog = $('program').value;
  const funder = $('funder').value;
  const onlyWork = $('onlyWork').checked;
  const lo = $('amin').value === '' ? null : +$('amin').value * 1e4;
  const hi = $('amax').value === '' ? null : +$('amax').value * 1e4;
  renderStats(year, funder);
  renderProgramInfo(prog);
  const base = state.grants.filter((g) =>
    (!funder || g.funder === funder) &&
    (!year || g.year === year) &&
    (!prog || (prog === RELEASE ? isRelease(g.program) : g.program === prog)) &&
    (!onlyWork || g.work) &&
    (!q || [g.artist, g.artistGuess, g.work, g.applicant, g.case].some((s) => s && s.toLowerCase().includes(q))));
  renderBands(base);
  let list = base.filter((g) => (lo == null || g.amount >= lo) && (hi == null || g.amount < hi));
  const sort = $('sort').value;
  list.sort(sort === 'year' ? (a, b) => b.year - a.year || b.amount - a.amount
    : sort === 'amount-asc' ? (a, b) => a.amount - b.amount : (a, b) => b.amount - a.amount);
  state.filtered = list;
  const sum = list.reduce((s, g) => s + g.amount, 0);
  $('count').textContent = `下方列出 ${fmt(list.length)} 筆，合計 ${money(sum)}`;
  render();
}

// 每個級距旁邊標出在其他篩選條件下有幾筆，長條顯示占比
function renderBands(base) {
  const counts = BANDS.map(([, lo, hi]) => base.filter((g) => (lo == null || g.amount >= lo * 1e4) && (hi == null || g.amount < hi * 1e4)).length);
  const max = Math.max(1, ...counts);
  const cur = [$('amin').value, $('amax').value];
  $('bands').innerHTML = BANDS.map(([label, lo, hi], i) => {
    const on = cur[0] === String(lo ?? '') && cur[1] === String(hi ?? '') && (cur[0] || cur[1]);
    return `<button type="button" class="band ${on ? 'on' : ''}" data-band="${i}" aria-pressed="${!!on}" ${counts[i] ? '' : 'disabled'}>
      <span class="bar" style="--w:${(counts[i] / max) * 100}%"></span>
      <span class="bl">${label}</span><span class="bn">${fmt(counts[i])}</span>
    </button>`;
  }).join('');
}

function card(g) {
  const who = g.artist || g.artistGuess || g.applicant;
  const st = g.eval && STATUS[g.eval.status];
  return `<button class="card" data-id="${g.id}">
    <span class="who">${esc(who)}</span>
    <span class="work ${g.work ? '' : 'none'}">${g.work ? `《${esc(g.work)}》` : esc(g.case)}</span>
    <span class="meta">
      <span class="chip">${g.year} 年</span>
      <span class="chip">${esc(g.program)}</span>
      ${st ? `<span class="chip ${st[1]}">${st[0]}</span>` : ''}
    </span>
    <span class="amt">${fmt(g.amount)} 元</span>
  </button>`;
}

function render() {
  const list = state.filtered.slice(0, state.shown);
  $('grid').innerHTML = list.map(card).join('');
  $('more').hidden = state.filtered.length <= state.shown;
}

document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-id]');
  if (c) openGrant(+c.dataset.id);
});

function openGrant(id) {
  const g = state.byId.get(id);
  const ev = g.eval;
  const artistLink = g.artist
    ? `<a href="#artist/${encodeURIComponent(g.artist)}" onclick="document.getElementById('detail').close()">${esc(g.artist)}</a>`
    : g.artistGuess ? `${esc(g.artistGuess)} <span class="small">（推測，未確認）</span>` : '<span class="small">非單一藝人的案子</span>';
  const rows = [
    ['藝人', artistLink],
    ['作品', g.work ? `《${esc(g.work)}》` : (g.source ? '<span class="small">名單未列作品名</span>' : '<span class="small">評估表未列作品名</span>')],
    ['補助金額', `${fmt(g.amount)} 元`],
    ['年度', `${g.year} 年（${g.adYear}）`],
    ['補助單位', `${esc(g.funder)}${g.funderUnit ? `<span class="small">（${esc(g.funderUnit)}）</span>` : ''}`],
    ['依據', esc(g.basis)],
    ['類別', esc(g.program) + (state.programs?.[g.program] ? `<div class="small">補助對象：${esc(state.programs[g.program].who)}</div>` : '')],
    ['申請者', esc(g.applicant)],
    ['案名', esc(g.case)],
  ];
  if (ev) {
    rows.push(['執行進度', STATUS[ev.status]?.[0] || esc(ev.status)]);
    if (ev.tracks) rows.push(['曲數', `${ev.tracks} 首`]);
    if (ev.release) rows.push(['發行', esc(ev.release)]);
  }
  const L = g.listen || {};
  $('detail').innerHTML = `<div class="dlg">
    <button class="close" aria-label="關閉" onclick="this.closest('dialog').close()">×</button>
    <h2>${g.work ? `《${esc(g.work)}》` : esc(g.artist || g.artistGuess || g.applicant)}</h2>
    ${g.announcement ? `<div class="small">${esc(g.announcement)}（${esc(g.publishDate)} 公告）</div>` : ''}
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${ev?.benefit ? `<div class="small">效益評估表寫的成果：</div><div class="benefit">${esc(ev.benefit)}</div>` : ''}
    ${L.spotify ? `<div class="listen">
      <a href="${L.spotify}" target="_blank" rel="noopener">在 Spotify 搜尋</a>
      <a href="${L.streetvoice}" target="_blank" rel="noopener">在 StreetVoice 搜尋</a>
      <a href="${L.youtube}" target="_blank" rel="noopener">在 YouTube 搜尋</a>
    </div>` : ''}
    ${g.flags.length ? `<p class="small">資料備註：${g.flags.map(esc).join('、')}</p>` : ''}
  </div>`;
  $('detail').showModal();
}

// 藝人頁的一筆補助：誰申請、錢可以用在哪、評估表寫的成果
function planItem(g) {
  const ev = g.eval;
  const st = ev && STATUS[ev.status];
  const prog = state.programs?.[g.program];
  const use = ev?.use || prog?.conditions || '';
  const rows = [
    ['申請者', esc(g.applicant) + (g.artistFromCase ? ' <span class="small">（藝人名從案名比對）</span>' : '')],
    [ev?.use ? '經費用途' : '補助內容', use ? esc(use) : '<span class="small">沒有資料</span>'],
    ['成果', ev?.benefit ? esc(ev.benefit) : `<span class="small">${ev ? '評估表沒有寫' : '沒有對到效益評估表'}</span>`],
  ];
  return `<div class="plan">
    <button class="plan-head" data-id="${g.id}">
      <span class="chip">${g.year} 年</span><span class="chip">${esc(g.program)}</span>
      ${st ? `<span class="chip ${st[1]}">${st[0]}</span>` : ''}
      ${g.flags.includes('待人工確認') ? '<span class="chip warn">待人工確認</span>' : ''}
      <span class="plan-name">${esc(g.case)}</span>
      <span class="amt">${fmt(g.amount)} 元</span>
    </button>
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
  </div>`;
}

function route() {
  const m = location.hash.match(/^#artist\/(.+)$/);
  const a = m && state.artists.get(decodeURIComponent(m[1]));
  const tenders = location.hash === '#tenders';
  if ($('detail').open) $('detail').close();
  $('list-view').hidden = !!a || tenders;
  $('artist-view').hidden = !a;
  $('tender-view').hidden = !tenders;
  // 上方的補助統計只在補助頁顯示，避免和標案金額混在一起
  $('stats').hidden = $('funder-note').hidden = tenders;
  if (tenders) { $('tab-grants').removeAttribute('aria-current'); $('tab-tenders').setAttribute('aria-current', 'page'); }
  else { $('tab-tenders').removeAttribute('aria-current'); $('tab-grants').setAttribute('aria-current', 'page'); }
  if (tenders) { initTenders(); return; }
  if (!a) return;
  const gs = a.grants.map((id) => state.byId.get(id)).sort((x, y) => y.year - x.year);
  $('artist-view').innerHTML = `
    <a href="#" class="back">← 回到全部補助</a>
    <div class="artist-head">
      <h1>${esc(a.name)}</h1>
      <div class="stats">
        <div class="stat"><b>${fmt(a.total)} 元</b><span>補助總額</span></div>
        <div class="stat"><b>${gs.length}</b><span>補助案</span></div>
        <div class="stat"><b>${a.shows.length}</b><span>抓到的售票演出</span></div>
      </div>
    </div>
    <h2>補助紀錄</h2>
    <p class="small">補助撥給申請的公司或團體，用來執行這位藝人的計畫（製作、行銷、巡演、出國等），不等於藝人個人的收入。</p>
    <div class="plans">${gs.map(planItem).join('')}</div>
    <h2>演出</h2>
    ${a.shows.length ? `<table><thead><tr><th>時間</th><th>縣市</th><th>場館</th><th>演出</th></tr></thead><tbody>
      ${a.shows.map((s) => `<tr><td>${esc(s.start.slice(0, 10))}</td><td>${esc(s.city)}</td><td>${esc(s.venue)}</td>
      <td><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></td></tr>`).join('')}
    </tbody></table>` : '<p class="small">目前沒有抓到 KKTIX／iNDIEVOX 上的售票演出。不代表沒有演出，可能是用其他平台售票或不售票。</p>'}`;
  window.scrollTo(0, 0);
}

// ---- 標案（政府採購）：和補助分開，第一次切過來才載入 ----
const tstate = { list: null, filtered: [], shown: PAGE, loading: null };

function initTenders() {
  if (tstate.loading) return tstate.loading;
  tstate.loading = fetch('data/tenders.json').then((r) => r.json()).then((list) => {
    tstate.list = list;
    const years = [...new Set(list.map((t) => t.year))].filter(Boolean).sort((a, b) => b - a);
    $('tyear').innerHTML += years.map((y) => `<option value="${y}">${y} 年（${y + 1911}）</option>`).join('');
    for (const id of ['tq', 'tyear', 'tsort']) $(id).addEventListener('input', () => { tstate.shown = PAGE; applyTenders(); });
    $('tmore').addEventListener('click', () => { tstate.shown += PAGE; renderTenders(); });
    $('tbody').addEventListener('click', (e) => {
      const w = e.target.closest('button.win');
      if (!w) return;
      $('tq').value = w.textContent; tstate.shown = PAGE; applyTenders();
    });
    applyTenders();
  }).catch(() => { $('tcount').textContent = '標案資料載入失敗，請重新整理。'; });
  return tstate.loading;
}

function applyTenders() {
  const q = $('tq').value.trim().toLowerCase();
  const year = +$('tyear').value || null;
  const byYear = tstate.list.filter((t) => !year || t.year === year);
  const total = byYear.reduce((s, t) => s + t.amount, 0);
  const ys = byYear.map((t) => t.year).filter(Boolean);
  const label = year ? `${year} 年（${year + 1911}）` : ys.length ? `${Math.min(...ys)}–${Math.max(...ys)} 年` : '';
  $('tstats').innerHTML = [
    [money(total), `${label}決標金額合計`],
    [fmt(byYear.length), '標案'],
    [fmt(new Set(byYear.map((t) => t.org)).size), '機關'],
  ].map(([b, t]) => `<div class="stat"><b>${b}</b><span>${t}</span></div>`).join('');
  const list = byYear.filter((t) => !q || [t.name, t.org, ...t.winners].some((s) => s.toLowerCase().includes(q)));
  const sort = $('tsort').value;
  list.sort(sort === 'date' ? (a, b) => b.date.localeCompare(a.date) || b.amount - a.amount
    : sort === 'amount-asc' ? (a, b) => a.amount - b.amount : (a, b) => b.amount - a.amount);
  tstate.filtered = list;
  $('tcount').textContent = `下方列出 ${fmt(list.length)} 筆，合計 ${money(list.reduce((s, t) => s + t.amount, 0))}`;
  renderTenders();
}

function renderTenders() {
  $('tbody').innerHTML = tstate.filtered.slice(0, tstate.shown).map((t) => `<tr>
    <td>${esc(t.date)}</td>
    <td>${esc(t.org)}</td>
    <td><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.name)}</a>${t.location ? `<div class="small">${esc(t.location)}</div>` : ''}</td>
    <td>${t.winners.length ? t.winners.map((w) => `<button type="button" class="win" title="只看這家廠商">${esc(w)}</button>`).join('<br>') : '<span class="small">未抓到</span>'}</td>
    <td class="num">${fmt(t.amount)} 元</td>
  </tr>`).join('');
  $('tmore').hidden = tstate.filtered.length <= tstate.shown;
}

init();
