// Kart tipleri. Her tip: async load(card, ctx) -> HTML string.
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

// ---------- ESPN ortak ----------
const scoreOf = (c) => (typeof c.score === 'object' ? c.score?.displayValue : c.score) ?? '-';
const status = (e) => e.competitions[0].status.type; // {state: pre|in|post, completed, shortDetail}
const compName = (e) => {
  const n = e.league?.name || e.league?.abbreviation || '';
  return CONFIG.competitions[n] || CONFIG.competitions[e.league?.abbreviation] || n;
};

function sides(e, myId) {
  const cs = e.competitions[0].competitors;
  const me = cs.find((c) => String(c.team.id) === String(myId) || norm(c.team.abbreviation) === norm(myId));
  const op = cs.find((c) => c !== me);
  return { me, op, home: me?.homeAway === 'home' };
}

function resultLine(e, myId) {
  const { me, op, home } = sides(e, myId);
  const a = Number(scoreOf(me)), b = Number(scoreOf(op));
  const st = status(e);
  let tag = '', cls = '';
  if (st.state === 'in') { tag = 'CANLI'; cls = 'live'; }
  else if (a > b) { tag = 'G'; cls = 'win'; }
  else if (a < b) { tag = 'M'; cls = 'loss'; }
  else { tag = 'B'; cls = 'draw'; }
  return `<div class="match">
    <span class="badge ${cls}">${tag}</span>
    <span class="vs">${home ? '' : '@ '}${esc(op.team.displayName)}</span>
    <span class="score">${esc(scoreOf(me))}–${esc(scoreOf(op))}</span>
  </div>`;
}

function nextLine(e, myId) {
  const { op, home } = sides(e, myId);
  return `<div class="match">
    <span class="when">${esc(when(e.date))}</span>
    <span class="vs">${home ? '' : '@ '}${esc(op.team.displayName)}</span>
  </div>`;
}

// tamamlanmış (sondan) ve gelecek (baştan) maçları ayır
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
  return split([...map.values()]);
}

// ---------- kart tipleri ----------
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
      + '&current=temperature_2m,weather_code,precipitation'
      + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max'
      + '&timezone=auto&forecast_days=1';
    let data = await getJSON(url);
    if (!Array.isArray(data)) data = [data];
    return `<div class="wx">${data.map((d, i) => {
      const [icon, label] = WMO[d.current.weather_code] || ['🌡️', ''];
      const rain = d.daily.precipitation_sum[0];
      const prob = d.daily.precipitation_probability_max?.[0];
      return `<div class="wx-row">
        <div class="wx-icon" title="${esc(label)}">${icon}</div>
        <div class="wx-name">${esc(card.cities[i].name)}<small>${esc(label)}</small></div>
        <div class="wx-temp">${Math.round(d.current.temperature_2m)}°</div>
        <div class="wx-meta">
          <span>${Math.round(d.daily.temperature_2m_min[0])}° / ${Math.round(d.daily.temperature_2m_max[0])}°</span>
          <span>💧 ${rain.toFixed(1)} mm${prob != null ? ` · %${prob}` : ''}</span>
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
      if (!a) return '<div class="muted">Kadroda yok</div>';
      if (a.didNotPlay || !a.stats?.length) return `<div class="muted">Oynamadı${a.reason ? ` (${esc(a.reason)})` : ''}</div>`;
      const v = (k) => a.stats[st.labels.indexOf(k)] ?? '-';
      return `<div class="stats">
        <div><b>${esc(v('PTS'))}</b><span>SAY</span></div>
        <div><b>${esc(v('REB'))}</b><span>RİB</span></div>
        <div><b>${esc(v('AST'))}</b><span>AST</span></div>
        <div><b>${esc(v('MIN'))}</b><span>DK</span></div>
      </div>`;
    };

    let html = '';
    const focus = live || (last && isToday(last.date) ? last : null);
    if (focus) {
      html += `<div class="label">${live ? 'Şu an' : 'Bugünkü maç'}</div>${resultLine(focus, teamId)}`;
      html += await statsFor(focus).catch(() => '<div class="muted">İstatistik alınamadı</div>');
    } else if (next && isToday(next.date)) {
      html += `<div class="label">Bugün maç var</div>${nextLine(next, teamId)}`;
    } else {
      html += '<div class="label muted">Bugün maç yok</div>';
    }
    if (last && last !== focus) {
      html += `<div class="label">Son maç · ${esc(relDay(new Date(last.date)))}</div>${resultLine(last, teamId)}`;
      html += await statsFor(last).catch(() => '<div class="muted">İstatistik alınamadı</div>');
    }
    if (next && !(isToday(next.date) && !focus)) {
      html += `<div class="label">Sıradaki maç</div>${nextLine(next, teamId)}`;
    }
    return html;
  },

  async soccerTeam(card) {
    const { last, live, next } = await soccerEvents(card.teamId);
    let html = '';
    if (live) html += `<div class="label">Şu an · ${esc(compName(live))}</div>${resultLine(live, card.teamId)}`;
    if (next) html += `<div class="label">Sıradaki maç · ${esc(compName(next))}</div>${nextLine(next, card.teamId)}`;
    if (last) html += `<div class="label">Son maç · ${esc(compName(last))} · ${esc(relDay(new Date(last.date)))}</div>${resultLine(last, card.teamId)}`;
    return html || '<div class="muted">Maç bulunamadı</div>';
  },

  async soccerPlayer(card) {
    const { last, live, next } = await soccerEvents(card.teamId);
    let html = '';
    if (live) html += `<div class="label">Şu an · ${esc(compName(live))}</div>${resultLine(live, card.teamId)}`;
    if (next) html += `<div class="label">Sıradaki maç · ${esc(compName(next))}</div>${nextLine(next, card.teamId)}`;
    if (last) {
      html += `<div class="label">Son maç · ${esc(compName(last))} · ${esc(relDay(new Date(last.date)))}</div>${resultLine(last, card.teamId)}`;
      html += await playerInMatch(last, card).catch(() => '<div class="muted">Kadro bilgisi alınamadı</div>');
    }
    return (html || '<div class="muted">Maç bulunamadı</div>') + linksHtml(card);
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
    return `<div class="fx">
      <div class="fx-item"><span>EUR/TRY</span><b>${f(eurTry, 4)}</b></div>
      <div class="fx-item"><span>USD/TRY</span><b>${f(usdTry, 4)}</b></div>
      <div class="fx-item"><span>Gram altın</span><b>${f(gram, 0)} ₺</b></div>
    </div>
    <div class="note">Kur: ECB, ${esc(fxDate)} · Altın: ons $${f(gold.price, 0)} (${esc(when(gold.updatedAt))}), USD/TRY ile hesaplandı</div>`;
  },
};

// config'teki links: [{label, url}] -> kartın altında dış bağlantılar
function linksHtml(card) {
  if (!card.links?.length) return '';
  return `<div class="links">${card.links.map((l) =>
    `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>`;
}

async function playerInMatch(e, card) {
  const s = await getJSON(`${ESPN}/soccer/all/summary?event=${e.id}`);
  const roster = (s.rosters || []).find((r) => String(r.team.id) === String(card.teamId));
  const p = roster?.roster?.find((x) => String(x.athlete.id) === String(card.athleteId));
  if (!p) return `<div class="muted">${esc(card.title)} kadroda yoktu</div>`;
  const stat = (n) => Number(p.stats?.find((x) => x.name === n)?.value ?? 0);
  // dakika: ESPN vermiyor; oyuna giriş/çıkış dakikasından yaklaşık hesap (uzatmalar hariç)
  const subMin = () => {
    const k = (s.keyEvents || []).find((k) => /substitution/i.test(k.type?.text || '')
      && (k.participants || []).some((pp) => String(pp.athlete?.id) === String(card.athleteId)));
    return k ? parseInt(k.clock?.displayValue, 10) : null;
  };
  let mins = null;
  if (p.starter) mins = p.subbedOut ? subMin() : 90;
  else if (p.subbedIn) { const m = subMin(); mins = m != null ? Math.max(1, 90 - m) : null; }
  if (!p.starter && !p.subbedIn) return `<div class="muted">Yedek kulübesinde kaldı, oynamadı</div>`;
  const g = stat('totalGoals'), a = stat('goalAssists');
  return `<div class="stats">
    <div><b>${p.starter ? '11' : 'Yedek'}</b><span>${p.starter ? 'İLK 11' : 'GİRDİ'}</span></div>
    <div><b>${mins != null ? `~${mins}'` : '?'}</b><span>DK</span></div>
    <div><b>${g}</b><span>GOL</span></div>
    <div><b>${a}</b><span>ASİST</span></div>
  </div>`;
}
