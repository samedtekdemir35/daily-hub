import { CONFIG } from './config.js';
import { CARD_TYPES } from './cards.js';

const main = document.getElementById('cards');
const updated = document.getElementById('updated');
const btn = document.getElementById('refresh');
const CACHE_KEY = (i) => `dh-card-${i}`;
let lastLoad = 0;
let loading = false;

function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }

const timeFmt = (t) => new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' }).format(t);

function greet() {
  const h = new Date().getHours();
  document.getElementById('greet').textContent = h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler';
  document.getElementById('today').textContent = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
}

function shell() {
  greet();
  main.innerHTML = CONFIG.cards.map((c, i) => {
    const [a1, a2] = c.accent || ['#2563eb', '#7c3aed'];
    return `
    <section class="card" id="card-${i}" style="--a1:${a1};--a2:${a2};--i:${i}">
      <header>
        <span class="ico">${c.icon || '•'}</span>
        <div class="ttl"><h2>${c.title}</h2><span class="sub">${c.subtitle || ''}</span></div>
        <span class="state"></span>
      </header>
      <div class="body"><div class="skeleton"></div><div class="skeleton short"></div></div>
    </section>`;
  }).join('');
  // önceki veriyi hemen göster (çevrimdışıyken de)
  CONFIG.cards.forEach((c, i) => {
    const cached = read(CACHE_KEY(i));
    if (cached) setCard(i, cached, `eski · ${timeFmt(new Date(cached.t))}`);
  });
}

// res: HTML string ya da { html, sub }
function setCard(i, res, state = '') {
  const el = document.getElementById(`card-${i}`);
  const html = typeof res === 'string' ? res : res.html;
  el.querySelector('.body').innerHTML = html;
  if (res && res.sub) el.querySelector('.sub').textContent = res.sub;
  el.querySelector('.state').textContent = state;
  el.classList.toggle('stale', !!state);
}

async function loadAll() {
  if (loading) return;
  loading = true;
  btn.classList.add('spin');
  await Promise.all(CONFIG.cards.map(async (c, i) => {
    const fn = CARD_TYPES[c.type];
    try {
      if (!fn) throw new Error(`Bilinmeyen kart tipi: ${c.type}`);
      const r = await fn(c);
      const res = typeof r === 'string' ? { html: r } : r;
      setCard(i, res);
      store(CACHE_KEY(i), { ...res, t: Date.now() });
    } catch (err) {
      console.error(c.type, err);
      const cached = read(CACHE_KEY(i));
      if (cached) setCard(i, cached, `güncellenemedi · ${timeFmt(new Date(cached.t))}`);
      else setCard(i, `<div class="error">Yüklenemedi. Yenilemek için dokun.</div>`);
    }
  }));
  lastLoad = Date.now();
  updated.textContent = `Güncellendi ${timeFmt(new Date())}`;
  btn.classList.remove('spin');
  loading = false;
}

btn.addEventListener('click', loadAll);
main.addEventListener('click', (e) => { if (e.target.closest('.error')) loadAll(); });

// Uygulama tekrar öne gelince (1 dk'dan eskiyse) yenile
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastLoad > 60_000) {
    greet();
    loadAll();
  }
});

// Aşağı çekip bırakınca yenile (ana ekrandan açılan uygulamada Safari'nin kendi yenilemesi yok)
(() => {
  const ptr = document.getElementById('ptr');
  let startY = null, dist = 0;
  window.addEventListener('touchstart', (e) => { startY = window.scrollY <= 0 ? e.touches[0].clientY : null; dist = 0; }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (startY == null) return;
    dist = Math.max(0, e.touches[0].clientY - startY);
    ptr.style.transform = `translateY(${Math.min(dist, 120) / 2}px)`;
    ptr.style.opacity = Math.min(dist / 80, 1);
    ptr.classList.toggle('ready', dist > 80);
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (startY != null && dist > 80) loadAll();
    startY = null; dist = 0;
    ptr.style.transform = ''; ptr.style.opacity = 0; ptr.classList.remove('ready');
  });
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

shell();
loadAll();
