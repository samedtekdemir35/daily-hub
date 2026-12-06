// Kart tipleri. Her tip: async (card) -> HTML string ya da { html, sub } (sub = başlık altı yazısı).
// Saatler telefonun kendi saat diliminde gösterilir (Intl, sabit zone yok).
import { CONFIG } from './config.js';

// site.api.espn.com tarayıcı isteklerini (Akamai) 403 ile reddediyor; site.web.api.espn.com aynı JSON'u CORS ile veriyor.
const ESPN = 'https://site.web.api.espn.com/apis/site/v2/sports';

async function getJSON(url) {
  // 15 sn'de cevap yoksa vazgeç; kart son kayıtlı veriyi "güncellenemedi" etiketiyle gösterir
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout?.(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const tr = (s) => CONFIG.competitions[s] || s;

// ---------- tarih ----------
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
function relDay(d) {
  const now = new Date();
  const t = new Date(now); const y = new Date(now);
  t.setDate(now.getDate() + 1); y.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return 'Bugün';
  if (dayKey(d) === dayKey(t)) return 'Yarın';
  if (dayKey(d) === dayKey(y)) return 'Dün';
  return new Intl.DateTimeFormat('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
}
const hm = (d) => new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' }).format(d);
const when = (iso) => { const d = new Date(iso); return `${relDay(d)} ${hm(d)}`; };
const isToday = (iso) => dayKey(new Date(iso)) === dayKey(new Date());

function countdown(iso) {
  const d = new Date(iso);
  const mins = Math.round((d - Date.now()) / 60000);
  if (mins <= 0) return 'başlıyor';
  if (mins < 60) return `${mins} dk sonra`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} sa ${mins % 60} dk sonra`;
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  return `${Math.round((b - a) / 86400000)} gün sonra`;
}

// "1st in Turkish Super Lig" -> "Süper Lig 1."
function standing(s) {
  const m = /^(\d+)(?:st|nd|rd|th) in (.+)$/.exec(s || '');
  return m ? `${tr(m[2])} ${m[1]}.` : (s || '');
}

// ---------- ESPN ortak ----------
const scoreOf = (c) => (typeof c.score === 'object' ? c.score?.displayValue : c.score) ?? '-';
const status = (e) => e.competitions[0].status.type; // {state: pre|in|post, completed}
const compName = (e) => tr(e.league?.name) || tr(e.league?.abbreviation) || '';

// Logo; yüklenemezse (ör. ağ engeli) takım renginde baş harf rozeti kalır
function logo(team, size = '') {
  const href = team?.logos?.[0]?.href || team?.logo || '';
  const ini = esc((team?.abbreviation || team?.displayName || '?').slice(0, 3));
  // ESPN rengi yoksa addan sabit bir ton üret (her takım hep aynı renk)
  const hue = [...(team?.displayName || ini)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const col = team?.color ? `#${team.color}` : `hsl(${hue} 65% 45%)`;
  return `<span class="logo ${size}" style="--tc:${esc(col)}">${href ? `<img src="${esc(href)}" alt="" loading="lazy" onerror="this.remove()">` : ''}<b>${ini}</b></span>`;
}

function sides(e, myId) {
  const cs = e.competitions[0].competitors;
  const me = cs.find((c) => String(c.team.id) === String(myId) || norm(c.team.abbreviation) === norm(myId));
  const op = cs.find((c) => c !== me);
  return { me, op, home: me?.homeAway === 'home' };
}

function resultRow(e, myId) {
  const { me, op, home } = sides(e, myId);
  const a = Number(scoreOf(me)), b = Number(scoreOf(op));
  const live = status(e).state === 'in';
  const [tag, cls] = live ? ['CANLI', 'live'] : a > b ? ['G', 'win'] : a < b ? ['M', 'loss'] : ['B', 'draw'];
  return `<div class="result">
    <span class="badge ${cls}">${tag}</span>
    ${logo(op.team, 'sm')}
    <span class="vs">${home ? '' : '<i>@</i> '}${esc(op.team.shortDisplayName || op.team.displayName)}</span>
    <span class="score ${cls}">${esc(scoreOf(me))}<em>–</em>${esc(scoreOf(op))}</span>
  </div>`;
}

// Sıradaki maç: ev sahibi solda, ortada saat + geri sayım
function hero(e, label) {
  const cs = e.competitions[0].competitors;
  const h = cs.find((c) => c.homeAway === 'home') || cs[0];
  const a = cs.find((c) => c !== h);
  const d = new Date(e.date);
  const live = status(e).state === 'in';
  const side = (c) => `<div class="side">${logo(c.team, 'lg')}<span>${esc(c.team.shortDisplayName || c.team.displayName)}</span></div>`;
  return `<div class="hero">
    <div class="hero-label">${esc(label)}</div>
    <div class="hero-row">
      ${side(h)}
      <div class="mid">
        ${live
          ? `<div class="big">${esc(scoreOf(h))}–${esc(scoreOf(a))}</div><div class="chip live">● CANLI</div>`
          : `<div class="big">${esc(hm(d))}</div><div class="day">${esc(relDay(d))}</div><div class="chip">${esc(countdown(e.date))}</div>`}
      </div>
      ${side(a)}
    </div>
  </div>`;
}

const section = (label, body) => `<div class="sec"><div class="label">${label}</div>${body}</div>`;

function split(events) {
  const sorted = [...events].sort((x, y) => new Date(x.date) - new Date(y.date));
  const past = sorted.filter((e) => status(e).completed);
  const live = sorted.filter((e) => status(e).state === 'in');
  const next = sorted.filter((e) => status(e).state === 'pre' && !status(e).completed);
  return { last: past.at(-1), live: live[0], next: next[0] };
}

async function soccerEvents(teamId) {
  const [res, fix] = await Promise.all([
    getJSON(`${ESPN}/soccer/all/teams/${teamId}/schedule`),
    getJSON(`${ESPN}/soccer/all/teams/${teamId}/schedule?fixture=true`),
  ]);
  const map = new Map();
  for (const e of [...(res.events || []), ...(fix.events || [])]) map.set(e.id, e);
  return { ...split([...map.values()]), team: res.team || fix.team };
}

const teamSub = (team) => [team?.recordSummary && `${team.recordSummary}`, standing(team?.standingSummary)].filter(Boolean).join(' · ');

function statTiles(items) {
  return `<div class="stats">${items.map(([v, k]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
}

function linksHtml(card) {
  if (!card.links?.length) return '';
  return `<div class="links">${card.links.map((l) =>
    `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}<span>↗</span></a>`).join('')}</div>`;
}

// ---------- hava ----------
const WMO = {
  0: ['☀️', 'Açık'], 1: ['🌤️', 'Az bulutlu'], 2: ['⛅', 'Parçalı bulutlu'], 3: ['☁️', 'Kapalı'],
  45: ['🌫️', 'Sis'], 48: ['🌫️', 'Kırağılı sis'],
  51: ['🌦️', 'Çisenti'], 53: ['🌦️', 'Çisenti'], 55: ['🌦️', 'Yoğun çisenti'], 56: ['🌧️', 'Donan çisenti'], 57: ['🌧️', 'Donan çisenti'],
  61: ['🌧️', 'Hafif yağmur'], 63: ['🌧️', 'Yağmur'], 65: ['🌧️', 'Kuvvetli yağmur'], 66: ['🌧️', 'Donan yağmur'], 67: ['🌧️', 'Donan yağmur'],
  71: ['🌨️', 'Hafif kar'], 73: ['🌨️', 'Kar'], 75: ['❄️', 'Yoğun kar'], 77: ['🌨️', 'Kar taneleri'],
  80: ['🌦️', 'Sağanak'], 81: ['🌧️', 'Sağanak'], 82: ['⛈️', 'Şiddetli sağanak'],
  85: ['🌨️', 'Kar sağanağı'], 86: ['❄️', 'Kar sağanağı'],
  95: ['⛈️', 'Fırtına'], 96: ['⛈️', 'Dolulu fırtına'], 99: ['⛈️', 'Dolulu fırtına'],
};

export const CARD_TYPES = {
  async weather(card) {
    const lat = card.cities.map((c) => c.lat).join(',');
    const lon = card.cities.map((c) => c.lon).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
      + '&current=temperature_2m,weather_code,precipitation,is_day'
      + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max'
      + '&timezone=auto&forecast_days=1';
    let data = await getJSON(url);
    if (!Array.isArray(data)) data = [data];
    // min-max çubuğu için ortak ölçek
    const lo = Math.min(...data.map((d) => d.daily.temperature_2m_min[0]));
    const hi = Math.max(...data.map((d) => d.daily.temperature_2m_max[0]));
    const pct = (v) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
    return `<div class="wx">${data.map((d, i) => {
      let [icon, label] = WMO[d.current.weather_code] || ['🌡️', ''];
      if (!d.current.is_day && d.current.weather_code <= 1) icon = '🌙';
      const mn = d.daily.temperature_2m_min[0], mx = d.daily.temperature_2m_max[0], cur = d.current.temperature_2m;
      const rain = d.daily.precipitation_sum[0];
      const prob = d.daily.precipitation_probability_max?.[0];
      return `<div class="wx-row">
        <div class="wx-icon">${icon}</div>
        <div class="wx-name">${esc(card.cities[i].name)}<small>${esc(label)}</small>${rain > 0 || prob ? `<small class="rain">💧 ${rain.toFixed(1)} mm${prob != null ? ` · %${prob}` : ''}</small>` : ''}</div>
        <div class="wx-temp">${Math.round(cur)}°</div>
        <div class="wx-range">
          <span>${Math.round(mn)}°</span>
          <div class="bar"><i style="left:${pct(mn)}%;right:${100 - pct(mx)}%"></i><u style="left:${pct(Math.min(Math.max(cur, mn), mx))}%"></u></div>
          <span>${Math.round(mx)}°</span>
        </div>
      </div>`;
    }).join('')}</div>`;
  },

  async nbaPlayer(card) {
    const base = `${ESPN}/basketball/nba/teams/${card.team}/schedule`;
    // normal sezon + playoff (playoff yoksa boş döner)
    const [reg, po] = await Promise.all([getJSON(base), getJSON(`${base}?seasontype=3`).catch(() => ({}))]);
    const map = new Map();
    for (const e of [...(reg.events || []), ...(po.events || [])]) map.set(e.id, e);
    const { last, live, next } = split([...map.values()]);
    const teamId = reg.team?.id;

    const statsFor = async (e) => {
      const s = await getJSON(`${ESPN}/basketball/nba/summary?event=${e.id}`);
      const team = (s.boxscore?.players || []).find((p) => String(p.team.id) === String(teamId));
      const st = team?.statistics?.[0];
      const a = st?.athletes?.find((x) => norm(x.athlete.displayName).includes(card.player));
      if (!a) return '<div class="muted small">Kadroda yok</div>';
      if (a.didNotPlay || !a.stats?.length) return `<div class="muted small">Oynamadı${a.reason ? ` (${esc(a.reason)})` : ''}</div>`;
      const v = (k) => a.stats[st.labels.indexOf(k)] ?? '-';
      return statTiles([[v('PTS'), 'SAYI'], [v('REB'), 'RİBAUND'], [v('AST'), 'ASİST'], [v('MIN'), 'DAKİKA']]);
    };
    const fail = () => '<div class="muted small">İstatistik alınamadı</div>';

    let html = '';
    const focus = live || (last && isToday(last.date) ? last : null);
    if (live) html += hero(live, 'Şu an oynanıyor') + (await statsFor(live).catch(fail));
    else if (next) html += hero(next, isToday(next.date) ? 'Bugün maç var' : 'Sıradaki maç');
    if (!live && !(next && isToday(next.date)) && !focus) html = '<div class="pill muted">Bugün maç yok</div>' + html;
    if (last) {
      html += section(`${isToday(last.date) ? 'Bugünkü maç' : 'Son maç'} · ${esc(relDay(new Date(last.date)))}`,
        resultRow(last, teamId) + (await statsFor(last).catch(fail)));
    }
    return { html, sub: [reg.team?.name, teamSub(reg.team)].filter(Boolean).join(' · ') };
  },

  async soccerTeam(card) {
    const { last, live, next, team } = await soccerEvents(card.teamId);
    let html = '';
    if (live) html += hero(live, `Şu an · ${compName(live)}`);
    else if (next) html += hero(next, compName(next));
    if (last) html += section(`Son maç · ${esc(compName(last))} · ${esc(relDay(new Date(last.date)))}`, resultRow(last, card.teamId));
    return { html: html || '<div class="muted">Maç bulunamadı</div>', sub: teamSub(team) };
  },

  async soccerPlayer(card) {
    const { last, live, next, team } = await soccerEvents(card.teamId);
    let html = '';
    if (live) html += hero(live, `Şu an · ${compName(live)}`);
    else if (next) html += hero(next, compName(next));
    const sub = [card.subtitle, standing(team?.standingSummary)].filter(Boolean).join(' · ');
    if (last) {
      const p = await playerInMatch(last, card).catch(() => '<div class="muted small">Kadro bilgisi alınamadı</div>');
      html += section(`Son maç · ${esc(compName(last))} · ${esc(relDay(new Date(last.date)))}`, resultRow(last, card.teamId) + p);
    }
    return { html: (html || '<div class="muted">Maç bulunamadı</div>') + linksHtml(card), sub };
  },

  async currency() {
    // EUR/TRY ve USD/TRY: Frankfurter (ECB referans kuru, iş günlerinde günde bir).
    // Gram altın: gold-api.com XAU/USD (ons) × USD/TRY ÷ 31.1035 (bir onstaki gram).
    const [fx, gold] = await Promise.all([
      getJSON('https://api.frankfurter.dev/v1/latest?from=EUR&to=TRY,USD'),
      getJSON('https://api.gold-api.com/price/XAU'),
    ]);
    const eurTry = fx.rates.TRY;
    const usdTry = fx.rates.TRY / fx.rates.USD;
    const gram = (gold.price * usdTry) / 31.1035;
    const f = (n, d = 2) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
    const fxDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(fx.date + 'T12:00:00'));
    const tile = (sym, name, val, cls = '') => `<div class="fx-item ${cls}"><i>${sym}</i><span>${name}</span><b>${val}</b></div>`;
    return `<div class="fx">
      ${tile('€', 'Euro', f(eurTry, 2))}
      ${tile('$', 'Dolar', f(usdTry, 2))}
      ${tile('Au', 'Gram altın', f(gram, 0), 'gold')}
    </div>
    <div class="note">Kur: ECB ${esc(fxDate)} · Altın: ons $${f(gold.price, 0)}, ${esc(hm(new Date(gold.updatedAt)))} · TL karşılığı</div>`;
  },
};

async function playerInMatch(e, card) {
  const s = await getJSON(`${ESPN}/soccer/all/summary?event=${e.id}`);
  const roster = (s.rosters || []).find((r) => String(r.team.id) === String(card.teamId));
  const p = roster?.roster?.find((x) => String(x.athlete.id) === String(card.athleteId));
  if (!p) return `<div class="muted small">${esc(card.title)} kadroda yoktu</div>`;
  if (!p.starter && !p.subbedIn) return '<div class="muted small">Yedek kulübesinde kaldı, oynamadı</div>';
  const stat = (n) => Number(p.stats?.find((x) => x.name === n)?.value ?? 0);
  // dakika: ESPN vermiyor; oyuna giriş/çıkış dakikasından yaklaşık hesap (uzatmalar hariç)
  const subMin = () => {
    const k = (s.keyEvents || []).find((k) => /substitution/i.test(k.type?.text || '')
      && (k.participants || []).some((pp) => String(pp.athlete?.id) === String(card.athleteId)));
    return k ? parseInt(k.clock?.displayValue, 10) : null;
  };
  let mins = null;
  if (p.starter) mins = p.subbedOut ? subMin() : 90;
  else { const m = subMin(); mins = m != null ? Math.max(1, 90 - m) : null; }
  return statTiles([
    [p.starter ? 'İlk 11' : 'Sonradan', 'ROL'],
    [mins != null ? `~${mins}'` : '?', 'DAKİKA'],
    [stat('totalGoals'), 'GOL'],
    [stat('goalAssists'), 'ASİST'],
  ]);
}
