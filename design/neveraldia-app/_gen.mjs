// Generates the three Neveraldia direction artboards (self-contained HTML).
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

const TODAY = new Date(2026, 11, 21);
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const ZONES = { fridge: 'Nevera', freezer: 'Congelador', pantry: 'Despensa' };
const ZICON = { fridge: 'fridge', freezer: 'snow', pantry: 'jar' };

const ITEMS = [
  { n: 'Pechuga de pollo', q: '600', u: 'g', z: 'fridge', d: -1, fr: true },
  { n: 'Yogur natural', q: '4', u: 'ud', z: 'fridge', d: 0 },
  { n: 'Leche semidesnatada', q: '1,5', u: 'l', z: 'fridge', d: 1 },
  { n: 'Espinacas frescas', q: '200', u: 'g', z: 'fridge', d: 3, fr: true },
  { n: 'Huevos camperos', q: '10', u: 'ud', z: 'fridge', d: 12 },
  { n: 'Queso manchego curado', q: '250', u: 'g', z: 'fridge', d: 24 },
  { n: 'Pan de barra', q: '2', u: 'ud', z: 'freezer', d: 40 },
  { n: 'Merluza en filetes', q: '800', u: 'g', z: 'freezer', d: 94 },
  { n: 'Guisantes', q: '1', u: 'kg', z: 'freezer', d: 160 },
  { n: 'Pan de molde integral', q: '1', u: 'ud', z: 'pantry', d: 5, fr: true },
  { n: 'Lentejas pardinas', q: '1', u: 'kg', z: 'pantry', d: 210 },
  { n: 'Arroz bomba', q: '1', u: 'kg', z: 'pantry', d: 300 },
  { n: 'Tomate triturado', q: '3', u: 'ud', z: 'pantry', d: 420 },
  { n: 'Aceite de oliva virgen extra', q: '1', u: 'l', z: 'pantry', d: null },
];
const EXPIRING = ITEMS.filter((i) => i.d !== null && i.d <= 7).sort((a, b) => a.d - b.d);
const byZone = (z) => ITEMS.filter((i) => i.z === z);

const dateOf = (d) => new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + d);
const state = (d) => (d === null ? 'none' : d < 0 ? 'expired' : d === 0 ? 'today' : d <= 3 ? 'soon' : 'ok');
const text = (d) => {
  if (d === null) return 'Sin caducidad';
  if (d < 0) return d === -1 ? 'Caducó ayer' : `Caducó hace ${-d} días`;
  if (d === 0) return 'Caduca hoy';
  if (d === 1) return 'Caduca mañana';
  if (d > 14) { const t = dateOf(d); return `Caduca el ${t.getDate()} ${MONTHS[t.getMonth()]}`; }
  return `Caduca en ${d} días`;
};
const dayLabel = (d) => { const t = dateOf(d); return `${DAYS[t.getDay()]} ${t.getDate()}`; };
const SICON = { expired: 'xoct', today: 'clock', soon: 'clock', ok: 'check', none: 'minus' };

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  fridge: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 9.5h12M9 5.5v2M9 12.5v3"/>',
  snow: '<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 3.5l3 2 3-2M9 20.5l3-2 3 2"/>',
  jar: '<path d="M8 3h8v3H8zM7 6h10a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1zM6 11h12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  xoct: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9l6 6M15 9l-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  minus: '<path d="M6 12h12"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2.5l2.2 11h11l2-8H7"/>',
  utensils: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M17 21V3c-2 1.5-3 4-3 7v3h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
};
const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const pill = (d) => `<span class="pill s-${state(d)}">${ic(SICON[state(d)], 16)}${text(d)}</span>`;
const qty = (i) => `${i.q}&nbsp;${i.u}`;

const status = `<div class="statusbar" aria-hidden="true"><span>9:41</span><span>●●● 87%</span></div>`;
const TABS = [['Inventario', 'fridge'], ['Caducan', 'clock'], ['Lista', 'cart'], ['Recetas', 'utensils'], ['Ajustes', 'gear']];
const tabbar = (active) => `<nav class="tabbar" aria-label="Secciones">${TABS.map(([l, i]) => `<a href="#" class="tab${l === active ? ' on' : ''}"${l === active ? ' aria-current="page"' : ''}><span class="tab-ic">${ic(i, 22)}</span><span>${l}</span></a>`).join('')}</nav>`;
const actions = (i) => `<div class="acts"><button class="act">${ic('check', 18)}Comido</button>${i.fr && i.z !== 'freezer' ? `<button class="act">${ic('snow', 18)}Congelar</button>` : ''}<button class="act">${ic('trash', 18)}Tirado</button></div>`;

const BASE = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;background:#E7E8EC;color:#1B1D22}
.board{padding:40px 48px}
.board-head{max-width:1300px;margin-bottom:28px}
.board-head h1{font-size:26px;line-height:1.2}
.board-head p{font-size:15px;color:#454852;margin-top:6px;max-width:900px;line-height:1.45}
.phones{display:flex;gap:40px;align-items:flex-start}
figure{display:flex;flex-direction:column;gap:10px}
figcaption{font-size:13px;font-weight:600;color:#454852}
.phone{width:412px;height:915px;border-radius:36px;overflow:hidden;position:relative;background:var(--bg);color:var(--text);box-shadow:0 12px 40px rgba(20,22,30,.18),0 0 0 8px #15171C;display:flex;flex-direction:column}
.statusbar{height:32px;display:flex;justify-content:space-between;align-items:center;padding:0 24px;font-size:13px;font-weight:600;flex:none}
.scroll{flex:1;overflow:hidden;position:relative}
button,input,a{font:inherit;color:inherit}
button{background:none;border:0;cursor:pointer}
a{text-decoration:none}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.ic{flex:none}
.pill{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:600;line-height:1;padding:5px 9px 5px 7px;border-radius:999px}
.s-expired{background:var(--ex-bg);color:var(--ex-fg)}
.s-today,.s-soon{background:var(--soon-bg);color:var(--soon-fg)}
.s-ok{background:var(--ok-bg);color:var(--ok-fg)}
.s-none{background:var(--none-bg);color:var(--none-fg)}
.tabbar{flex:none;display:flex;background:var(--tab-bg);border-top:1px solid var(--border);padding:6px 4px 18px}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12px;color:var(--text2);min-height:52px;justify-content:center}
.tab-ic{display:grid;place-items:center;width:56px;height:30px;border-radius:15px}
.tab.on{color:var(--text);font-weight:700}
.tab.on .tab-ic{background:var(--tab-on);color:var(--tab-on-fg)}
.acts{display:flex;gap:8px;margin-top:12px}
.act{flex:1;min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;font-size:14px;font-weight:600;background:var(--surface2);color:var(--text)}
.tnum{font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const page = (title, tradeoff, css, phones) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Neveraldia · ${title}</title><style>${BASE}${css}</style></head>
<body><main class="board"><header class="board-head"><h1>${title}</h1><p>${tradeoff}</p></header>
<div class="phones">${phones.map(([cap, cls, body]) => `<figure><figcaption>${cap}</figcaption><section class="phone ${cls}" aria-label="${cap}">${body}</section></figure>`).join('')}</div>
</main></body></html>`;

// Shared semantic state colours (checked for AA on their own backgrounds).
const STATES = {
  light: '--ex-bg:#FCE6E3;--ex-fg:#9B1C14;--soon-bg:#FFEFC9;--soon-fg:#6E4500;--ok-bg:#DFF2E6;--ok-fg:#185C35;--none-bg:#ECEEF1;--none-fg:#454B55;',
  dark: '--ex-bg:#46201C;--ex-fg:#FFB8AE;--soon-bg:#3F2F0C;--soon-fg:#FFD27D;--ok-bg:#163525;--ok-fg:#93DCB2;--none-bg:#2A2E33;--none-fg:#BFC5CC;',
};

/* ---------- 01 · Lista por zonas (fresco, denso) ---------- */
function d1() {
  const css = `
.d1.light{--bg:#F5F8F6;--surface:#FFFFFF;--surface2:#E8EFEB;--text:#13201A;--text2:#4B5A53;--primary:#0C6E52;--onprimary:#FFFFFF;--border:#D5DFDA;--focus:#0C6E52;--tab-bg:#FFFFFF;--tab-on:#CDEBDF;--tab-on-fg:#0A4D3A;${STATES.light}}
.d1.dark{--bg:#0D1311;--surface:#151D1A;--surface2:#1F2925;--text:#E7F0EC;--text2:#A1B2AA;--primary:#5FD3AC;--onprimary:#06251B;--border:#26322D;--focus:#5FD3AC;--tab-bg:#121916;--tab-on:#1E4537;--tab-on-fg:#BDF2DE;${STATES.dark}}
.d1 .top{display:flex;align-items:center;justify-content:space-between;padding:8px 20px 12px}
.d1 h1{font-size:30px;font-weight:750;letter-spacing:-.02em}
.d1 .icon-btn{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;background:var(--surface2)}
.d1 .alert{margin:0 16px 12px;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:var(--soon-bg);color:var(--soon-fg);min-height:56px}
.d1 .alert span{flex:1;font-size:14px;line-height:1.35}
.d1 .search{margin:0 16px;display:flex;align-items:center;gap:10px;height:48px;padding:0 14px;border-radius:14px;background:var(--surface);border:1px solid var(--border);color:var(--text2)}
.d1 .search input{border:0;background:none;flex:1;font-size:16px;color:var(--text)}
.d1 .search input::placeholder{color:var(--text2)}
.d1 .chips{display:flex;gap:8px;padding:12px 16px;overflow:hidden}
.d1 .chip{min-height:40px;padding:0 14px;border-radius:20px;border:1px solid var(--border);font-size:14px;font-weight:600;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;background:var(--surface)}
.d1 .chip small{font-weight:500;color:var(--text2)}
.d1 .chip[aria-pressed=true]{background:var(--text);color:var(--bg);border-color:var(--text)}
.d1 .chip[aria-pressed=true] small{color:inherit;opacity:.8}
.d1 .zone-h{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text2);padding:14px 20px 6px}
.d1 .zone-h .n{margin-left:auto;font-weight:600}
.d1 ul{list-style:none;background:var(--surface);margin:0 16px;border-radius:16px;border:1px solid var(--border)}
.d1 li+li{border-top:1px solid var(--border)}
.d1 .row{width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:60px;text-align:left}
.d1 .row .main{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}
.d1 .name{font-size:16px;font-weight:600}
.d1 .meta{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:600}
.d1 .meta.s-expired,.d1 .meta.s-today,.d1 .meta.s-soon,.d1 .meta.s-ok,.d1 .meta.s-none{background:none}
.d1 .meta.s-ok,.d1 .meta.s-none{color:var(--text2);font-weight:500}
.d1 .qty{font-size:15px;font-weight:650;color:var(--text)}
.d1 .fab{position:absolute;right:16px;bottom:16px;height:56px;padding:0 22px 0 18px;border-radius:18px;background:var(--primary);color:var(--onprimary);display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:16px;box-shadow:0 6px 18px rgba(0,0,0,.22)}
.d1 .sub{font-size:15px;color:var(--text2);padding:0 20px 8px}
.d1 .sec{padding:16px 20px 8px;display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700}
.d1 .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;margin:0 16px 10px;padding:14px}
.d1 .card .l1{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.d1 .card .l2{margin-top:8px;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text2)}
`;
  const rows = (z) => byZone(z).map((i) => `<li><button class="row"><span class="main"><span class="name">${i.n}</span><span class="meta s-${state(i.d)}">${ic(SICON[state(i.d)], 15)}${text(i.d)}</span></span><span class="qty tnum">${qty(i)}</span></button></li>`).join('');
  const inv = `${status}<div class="scroll">
<header class="top"><h1>Inventario</h1><button class="icon-btn" aria-label="Escanear código">${ic('scan', 22)}</button></header>
<a class="alert" href="#">${ic('clock', 22)}<span><strong>5 productos caducan esta semana</strong><br>1 ya ha caducado · revisar ahora</span>${ic('chev', 20)}</a>
<label class="search">${ic('search')}<input placeholder="Buscar producto" aria-label="Buscar en el inventario"></label>
<div class="chips" role="group" aria-label="Filtrar por zona"><button class="chip" aria-pressed="true">Todo <small>14</small></button><button class="chip" aria-pressed="false">Nevera <small>6</small></button><button class="chip" aria-pressed="false">Congelador <small>3</small></button><button class="chip" aria-pressed="false">${ic('sliders', 16)}Filtros</button></div>
${['fridge', 'freezer', 'pantry'].map((z) => `<h2 class="zone-h">${ic(ZICON[z], 16)}${ZONES[z]}<span class="n">${byZone(z).length}</span></h2><ul>${rows(z)}</ul>`).join('')}
<button class="fab">${ic('plus', 22)}Añadir</button>
</div>${tabbar('Inventario')}`;
  const groups = [['Ya caducado', 'xoct', EXPIRING.filter((i) => i.d < 0)], ['Hoy', 'clock', EXPIRING.filter((i) => i.d === 0)], ['Esta semana', 'clock', EXPIRING.filter((i) => i.d > 0)]];
  const exp = `${status}<div class="scroll">
<header class="top"><h1>Caducidades</h1></header><p class="sub">Lo que caduca en los próximos 7 días. Márcalo para que tu inventario cuadre.</p>
${groups.map(([t, i, list]) => `<h2 class="sec">${ic(i, 18)}${t}</h2>${list.map((x) => `<article class="card"><div class="l1"><span class="name">${x.n}</span><span class="qty tnum">${qty(x)}</span></div><div class="l2">${pill(x.d)}<span>${ZONES[x.z]}</span></div>${actions(x)}</article>`).join('')}`).join('')}
</div>${tabbar('Caducan')}`;
  writeFileSync(`${OUT}/01-lista-por-zonas.html`, page('01 · Lista por zonas',
    'Fresco y sobrio. Lista densa agrupada por zona; el aviso de caducidad es una única franja accionable arriba. Muchos productos por pantalla y lectura rápida; menos carácter visual y las acciones viven en Caducidades, no en cada fila.',
    css, [['Inventario · claro', 'd1 light', inv], ['Caducidades · claro', 'd1 light', exp], ['Inventario · oscuro', 'd1 dark', inv]]));
}

/* ---------- 02 · Úsalo primero (cálido, editorial) ---------- */
function d2() {
  const css = `
.d2.light{--bg:#FBF5EE;--surface:#FFFFFF;--surface2:#F3E8DC;--text:#2A1F18;--text2:#6A584C;--primary:#A84A22;--onprimary:#FFFFFF;--border:#EADCCD;--focus:#A84A22;--tab-bg:#FFFBF6;--tab-on:#F6D9C8;--tab-on-fg:#6E2B0E;${STATES.light}}
.d2.dark{--bg:#18120F;--surface:#231B16;--surface2:#30251E;--text:#F4EAE1;--text2:#C2AFA1;--primary:#F2986D;--onprimary:#3A1505;--border:#3A2D25;--focus:#F2986D;--tab-bg:#1D1612;--tab-on:#55301E;--tab-on-fg:#FFD9C4;${STATES.dark}}
.d2 .serif{font-family:ui-serif,"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif}
.d2 .greet{padding:10px 20px 16px}
.d2 .date{font-size:14px;color:var(--text2)}
.d2 h1{font-size:34px;font-weight:600;letter-spacing:-.01em;margin-top:2px}
.d2 .sec-h{display:flex;align-items:baseline;justify-content:space-between;padding:6px 20px 10px}
.d2 h2{font-size:21px;font-weight:600}
.d2 .link{font-size:14px;font-weight:700;color:var(--primary);min-height:44px;display:inline-flex;align-items:center}
.d2 .hs{display:flex;gap:12px;padding:0 20px 18px;overflow:hidden}
.d2 .use{flex:none;width:168px;border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:6px}
.d2 .use .big{font-size:28px;font-weight:600;line-height:1.05}
.d2 .use .k{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:700}
.d2 .use h3{font-size:15px;font-weight:650;color:var(--text);margin-top:4px}
.d2 .use p{font-size:13px;color:var(--text2)}
.d2 .use button{margin-top:6px;min-height:44px;border-radius:12px;background:var(--surface);color:var(--text);font-weight:700;font-size:14px;border:1px solid var(--border)}
.d2 .zones{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:0 20px 18px}
.d2 .zone{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px;min-height:96px;display:flex;flex-direction:column;gap:4px;text-align:left}
.d2 .zone .zi{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--surface2);color:var(--primary)}
.d2 .zone b{font-size:15px;margin-top:4px}
.d2 .zone span{font-size:13px;color:var(--text2)}
.d2 .item{display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px 14px;margin:0 20px 8px;min-height:64px}
.d2 .item .m{flex:1;display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.d2 .item .nm{font-size:16px;font-weight:600}
.d2 .q{font-size:15px;font-weight:700}
.d2 .fab{position:absolute;right:20px;bottom:18px;width:60px;height:60px;border-radius:30px;background:var(--primary);color:var(--onprimary);display:grid;place-items:center;box-shadow:0 8px 20px rgba(80,30,10,.3)}
.d2 .intro{font-size:15px;color:var(--text2);padding:0 20px 14px;line-height:1.4}
.d2 .tl{position:relative;padding:0 20px 0 44px}
.d2 .tl::before{content:"";position:absolute;left:27px;top:8px;bottom:0;width:2px;background:var(--border)}
.d2 .day{position:relative;font-size:18px;font-weight:600;margin:6px 0 10px}
.d2 .day::before{content:"";position:absolute;left:-22px;top:6px;width:12px;height:12px;border-radius:6px;background:var(--primary);box-shadow:0 0 0 4px var(--bg)}
.d2 .card{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:14px;margin-bottom:12px}
.d2 .card .l1{display:flex;justify-content:space-between;gap:8px}
.d2 .card .l2{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px;color:var(--text2)}
`;
  const urgent = EXPIRING.filter((i) => i.d <= 3);
  const big = (d) => (d < 0 ? 'Caducado' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`);
  const inv = `${status}<div class="scroll">
<header class="greet"><p class="date">Lunes, 21 de diciembre</p><h1 class="serif">Tu cocina</h1></header>
<section aria-labelledby="first"><div class="sec-h"><h2 id="first" class="serif">Úsalo primero</h2><a class="link" href="#">Ver los 5</a></div>
<div class="hs">${urgent.map((i) => `<article class="use s-${state(i.d)}"><span class="k">${ic(SICON[state(i.d)], 15)}${text(i.d)}</span><span class="big serif">${big(i.d)}</span><h3>${i.n}</h3><p class="tnum">${qty(i)} · ${ZONES[i.z]}</p><button>Gastar</button></article>`).join('')}</div></section>
<section aria-labelledby="home"><div class="sec-h"><h2 id="home" class="serif">Tu casa</h2></div>
<div class="zones">${['fridge', 'freezer', 'pantry'].map((z) => `<button class="zone"><span class="zi">${ic(ZICON[z], 20)}</span><b>${ZONES[z]}</b><span>${byZone(z).length} productos</span></button>`).join('')}</div></section>
<section aria-labelledby="fr"><div class="sec-h"><h2 id="fr" class="serif">Nevera</h2><a class="link" href="#">Buscar</a></div>
${byZone('fridge').map((i) => `<div class="item"><div class="m"><span class="nm">${i.n}</span>${pill(i.d)}</div><span class="q tnum">${qty(i)}</span></div>`).join('')}</section>
<button class="fab" aria-label="Añadir producto">${ic('plus', 28)}</button>
</div>${tabbar('Inventario')}`;
  const days = [...new Set(EXPIRING.map((i) => i.d))];
  const head = (d) => (d < 0 ? 'Ya caducado' : d === 0 ? `Hoy · ${dayLabel(0)}` : d === 1 ? `Mañana · ${dayLabel(1)}` : cap(dayLabel(d)));
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const exp = `${status}<div class="scroll">
<header class="greet"><p class="date">Próximos 7 días</p><h1 class="serif">Caducidades</h1></header>
<p class="intro">Ordenado por día. Marca qué has hecho con cada producto y el inventario se actualiza solo.</p>
<div class="tl">${days.map((d) => `<h2 class="day serif">${head(d)}</h2>${EXPIRING.filter((i) => i.d === d).map((x) => `<article class="card"><div class="l1"><b>${x.n}</b><span class="q tnum">${qty(x)}</span></div><div class="l2">${pill(x.d)}<span>${ZONES[x.z]}</span></div>${actions(x)}</article>`).join('')}`).join('')}</div>
</div>${tabbar('Caducan')}`;
  writeFileSync(`${OUT}/02-usalo-primero.html`, page('02 · Úsalo primero',
    'Cálido y editorial. La pantalla principal empieza por lo que hay que gastar ya (tarjetas grandes con el día), luego las tres zonas y la lista. Muy clara para evitar desperdicio y con más personalidad; ve menos productos por pantalla y la búsqueda queda en segundo plano.',
    css, [['Inventario · claro', 'd2 light', inv], ['Caducidades · claro', 'd2 light', exp], ['Inventario · oscuro', 'd2 dark', inv]]));
}

/* ---------- 03 · Zonas con identidad (color por zona, cuadrícula) ---------- */
function d3() {
  const css = `
.d3.light{--bg:#F3F4F9;--surface:#FFFFFF;--surface2:#E6E8F2;--text:#10132A;--text2:#4A4F68;--primary:#2A4FD0;--onprimary:#FFFFFF;--border:#DADDEA;--focus:#2A4FD0;--tab-bg:#FFFFFF;--tab-on:#DCE4FF;--tab-on-fg:#1B3699;--z-fridge:#2A4FD0;--z-freezer:#0A6F8C;--z-pantry:#94540A;${STATES.light}}
.d3.dark{--bg:#0B0D18;--surface:#151A2C;--surface2:#1F2540;--text:#EDF0FB;--text2:#A9B0CC;--primary:#8EA8FF;--onprimary:#0B1440;--border:#262D48;--focus:#8EA8FF;--tab-bg:#10131F;--tab-on:#26336B;--tab-on-fg:#D5DEFF;--z-fridge:#3355D6;--z-freezer:#0B6E8A;--z-pantry:#8F520A;${STATES.dark}}
.d3 .top{display:flex;justify-content:space-between;align-items:center;padding:8px 16px 12px 20px}
.d3 h1{font-size:28px;font-weight:800;letter-spacing:-.02em}
.d3 .icon-btn{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--surface);border:1px solid var(--border)}
.d3 .seg{display:flex;margin:0 16px;padding:4px;border-radius:16px;background:var(--surface2);gap:4px}
.d3 .seg button{flex:1;min-height:44px;border-radius:12px;font-size:14px;font-weight:650;display:inline-flex;align-items:center;justify-content:center;gap:5px;color:var(--text2)}
.d3 .seg button[aria-selected=true]{background:var(--z-fridge);color:#fff}
.d3 .hero{margin:14px 16px;border-radius:22px;padding:18px;background:var(--z-fridge);color:#fff;display:flex;flex-direction:column;gap:10px}
.d3 .hero .n{font-size:44px;font-weight:800;line-height:1}
.d3 .hero .t{font-size:15px;opacity:.95}
.d3 .hero a{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.16);border-radius:14px;padding:10px 12px;font-size:14px;font-weight:650;min-height:44px;color:#fff}
.d3 .hero a span{flex:1}
.d3 .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 16px 96px}
.d3 .tile{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:6px;min-height:132px;text-align:left}
.d3 .tile h3{font-size:15px;font-weight:650;line-height:1.25}
.d3 .tile .q{font-size:26px;font-weight:800;margin-top:auto}
.d3 .tile .q small{font-size:14px;font-weight:600;color:var(--text2);margin-left:3px}
.d3 .tile .pill{align-self:flex-start;font-size:12px}
.d3 .bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:8px;padding:8px;border-radius:20px;background:var(--surface);border:1px solid var(--border);box-shadow:0 8px 24px rgba(10,15,40,.16)}
.d3 .bar button{flex:1;min-height:48px;border-radius:14px;font-size:14px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--surface2)}
.d3 .bar .pri{background:var(--primary);color:var(--onprimary);flex:1.3}
.d3 .sub{font-size:15px;color:var(--text2);padding:0 20px 12px}
.d3 .exp{display:flex;gap:12px;background:var(--surface);border:1px solid var(--border);border-radius:18px;margin:0 16px 10px;padding:12px}
.d3 .cnt{flex:none;width:64px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-weight:800;padding:8px 0}
.d3 .cnt b{font-size:22px;line-height:1}
.d3 .cnt span{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.d3 .exp .m{flex:1;min-width:0}
.d3 .exp .l1{display:flex;justify-content:space-between;gap:8px;font-weight:650}
.d3 .zt{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--text2);margin-top:4px}
.d3 .dot{width:10px;height:10px;border-radius:3px}
.d3 .exp .acts{margin-top:10px}
.d3 .exp .act{font-size:13px;min-height:44px}
`;
  const fridge = byZone('fridge');
  const inv = `${status}<div class="scroll">
<header class="top"><h1>Inventario</h1><button class="icon-btn" aria-label="Buscar producto">${ic('search', 22)}</button></header>
<div class="seg" role="tablist" aria-label="Zona"><button role="tab" aria-selected="false">Todo</button><button role="tab" aria-selected="true">${ic('fridge', 16)}Nevera</button><button role="tab" aria-selected="false">${ic('snow', 16)}Congel.</button><button role="tab" aria-selected="false">${ic('jar', 16)}Despensa</button></div>
<section class="hero" aria-label="Resumen de la nevera"><div><span class="n tnum">${fridge.length}</span></div><span class="t">productos en la nevera</span><a href="#">${ic('clock', 20)}<span>4 caducan en 3 días o menos</span>${ic('chev', 18)}</a></section>
<div class="grid">${fridge.map((i) => `<button class="tile"><h3>${i.n}</h3><span class="q tnum">${i.q}<small>${i.u}</small></span>${pill(i.d)}</button>`).join('')}</div>
<div class="bar"><button class="pri">${ic('scan', 20)}Escanear</button><button>${ic('pen', 18)}A mano</button><button>${ic('chat', 18)}Escribir</button></div>
</div>${tabbar('Inventario')}`;
  const cnt = (d) => (d < 0 ? ['Ayer', 'caducó'] : d === 0 ? ['Hoy', 'caduca'] : [`${d}`, d === 1 ? 'día' : 'días']);
  const exp = `${status}<div class="scroll">
<header class="top"><h1>Caducidades</h1></header><p class="sub">Próximos 7 días, lo más urgente primero.</p>
${EXPIRING.map((x) => { const [b, s] = cnt(x.d); return `<article class="exp"><div class="cnt s-${state(x.d)}">${ic(SICON[state(x.d)], 16)}<b class="tnum">${b}</b><span>${s}</span></div><div class="m"><div class="l1"><span>${x.n}</span><span class="tnum">${qty(x)}</span></div><span class="zt"><span class="dot" style="background:var(--z-${x.z})"></span>${ZONES[x.z]} · ${text(x.d)}</span>${actions(x)}</div></article>`; }).join('')}
</div>${tabbar('Caducan')}`;
  writeFileSync(`${OUT}/03-zonas-con-identidad.html`, page('03 · Zonas con identidad',
    'Moderno y con color. Cada zona tiene su color e icono (nevera azul, congelador petróleo, despensa ámbar) y se navega por zonas con un selector; los productos van en cuadrícula con la cantidad grande. Las tres formas de añadir quedan siempre visibles. Muy reconocible y táctil; cabe menos texto por producto y compite más color en pantalla.',
    css, [['Inventario · claro', 'd3 light', inv], ['Caducidades · claro', 'd3 light', exp], ['Inventario · oscuro', 'd3 dark', inv]]));
}


/* ---------- 04 · Lista por zonas + identidad de zona + días ---------- */
function d4() {
  const css = `
.d4.light{--bg:#F5F8F6;--surface:#FFFFFF;--surface2:#E8EFEB;--text:#13201A;--text2:#4B5A53;--primary:#0C6E52;--onprimary:#FFFFFF;--border:#D5DFDA;--focus:#0C6E52;--tab-bg:#FFFFFF;--tab-on:#CDEBDF;--tab-on-fg:#0A4D3A;--z-fridge:#2563C9;--z-freezer:#0E7490;--z-pantry:#9A5B0A;--zt-fridge:#E3ECFB;--zt-freezer:#DDF1F6;--zt-pantry:#F8ECD9;${STATES.light}}
.d4.dark{--bg:#0D1311;--surface:#151D1A;--surface2:#1F2925;--text:#E7F0EC;--text2:#A1B2AA;--primary:#5FD3AC;--onprimary:#06251B;--border:#26322D;--focus:#5FD3AC;--tab-bg:#121916;--tab-on:#1E4537;--tab-on-fg:#BDF2DE;--z-fridge:#8CB4FF;--z-freezer:#6FD0E6;--z-pantry:#F0B766;--zt-fridge:#1B2A45;--zt-freezer:#123540;--zt-pantry:#3A2A12;${STATES.dark}}
.d4 .top{display:flex;align-items:center;justify-content:space-between;padding:8px 20px 12px}
.d4 h1{font-size:30px;font-weight:750;letter-spacing:-.02em}
.d4 .icon-btn{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;background:var(--surface2)}
.d4 .search{margin:0 16px;display:flex;align-items:center;gap:10px;height:48px;padding:0 14px;border-radius:14px;background:var(--surface);border:1px solid var(--border);color:var(--text2)}
.d4 .search input{border:0;background:none;flex:1;font-size:16px;color:var(--text)}
.d4 .search input::placeholder{color:var(--text2)}
.d4 .seg{display:flex;margin:12px 16px 0;padding:4px;border-radius:16px;background:var(--surface2);gap:2px}
.d4 .seg button{flex:1;min-height:44px;border-radius:12px;font-size:13px;font-weight:650;display:inline-flex;align-items:center;justify-content:center;gap:5px;color:var(--text2)}
.d4 .seg button[aria-selected=true]{background:var(--surface);color:var(--text);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.d4 .seg button[aria-selected=true] .ic{color:var(--zc,var(--primary))}
.d4 .alert{margin:12px 16px 0;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:var(--soon-bg);color:var(--soon-fg);min-height:56px}
.d4 .alert span{flex:1;font-size:14px;line-height:1.35}
.d4 .zsum{margin:12px 16px 0;border-radius:18px;padding:16px;background:var(--zt);display:flex;align-items:center;gap:14px}
.d4 .zsum .zi{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:var(--zc);color:var(--bg)}
.d4 .zsum b{font-size:22px;display:block}
.d4 .zsum span{font-size:14px;color:var(--text2)}
.d4 .zone-h{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text2);padding:16px 20px 6px}
.d4 .zone-h .zi{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;background:var(--zt);color:var(--zc)}
.d4 .zone-h .n{margin-left:auto;font-weight:600}
.d4 ul{list-style:none;background:var(--surface);margin:0 16px;border-radius:16px;border:1px solid var(--border)}
.d4 li+li{border-top:1px solid var(--border)}
.d4 .row{width:100%;display:flex;align-items:center;gap:12px;padding:10px 14px 10px 10px;min-height:64px;text-align:left}
.d4 .days{flex:none;width:52px;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.d4 .days b{font-size:18px;font-weight:800}
.d4 .days small{font-size:11px;font-weight:700;margin-top:3px}
.d4 .row .main{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}
.d4 .name{font-size:16px;font-weight:600}
.d4 .meta{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:600;background:none!important}
.d4 .meta.s-ok,.d4 .meta.s-none{color:var(--text2);font-weight:500}
.d4 .qty{font-size:15px;font-weight:650}
.d4 .bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:8px;padding:8px;border-radius:20px;background:var(--surface);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,.16)}
.d4 .bar button{flex:1;min-height:48px;border-radius:14px;font-size:14px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--surface2)}
.d4 .bar .pri{background:var(--primary);color:var(--onprimary);flex:1.3}
.d4 .pad{height:90px}
.d4 .sub{font-size:15px;color:var(--text2);padding:0 20px 8px}
.d4 .sec{padding:16px 20px 8px;display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700}
.d4 .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;margin:0 16px 10px;padding:12px;display:flex;gap:12px}
.d4 .card .days{width:60px;height:auto;align-self:stretch;min-height:64px}
.d4 .card .m{flex:1;min-width:0}
.d4 .card .l1{display:flex;justify-content:space-between;gap:8px;font-weight:650;font-size:16px}
.d4 .zt{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--text2);margin-top:4px}
.d4 .dot{width:10px;height:10px;border-radius:3px}
.d4 .card .acts{margin-top:10px}
.d4 .card .act{font-size:13px}
`;
  const short = (d) => { const t = dateOf(d); return `${t.getDate()} ${MONTHS[t.getMonth()]}`; };
  const label = (d) => ({ expired: 'Caducado', today: 'Caduca hoy', soon: 'Caduca pronto', ok: 'Bien', none: 'Sin caducidad' })[state(d)];
  const meta = (d) => d === null ? 'Sin caducidad' : `${label(d)} · ${d < 0 ? 'desde el' : 'el'} ${short(d)}`;
  const days = (d) => {
    if (d === null) return `<span class="days s-none" aria-label="Sin caducidad"><b>—</b></span>`;
    const [b, s] = d < 0 ? [`${-d}`, -d === 1 ? 'día pas.' : 'días pas.'] : d === 0 ? ['Hoy', ''] : [`${d}`, d === 1 ? 'día' : 'días'];
    return `<span class="days s-${state(d)}" aria-label="${text(d)}"><b class="tnum">${b}</b>${s ? `<small>${s}</small>` : ''}</span>`;
  };
  const zv = (z) => `--zc:var(--z-${z});--zt:var(--zt-${z})`;
  const row = (i) => `<li><button class="row">${days(i.d)}<span class="main"><span class="name">${i.n}</span><span class="meta s-${state(i.d)}">${ic(SICON[state(i.d)], 15)}${meta(i.d)}</span></span><span class="qty tnum">${qty(i)}</span></button></li>`;
  const seg = (sel) => `<div class="seg" role="tablist" aria-label="Zona">${[['all', 'Todo', null], ['fridge', 'Nevera', 'fridge'], ['freezer', 'Congel.', 'snow'], ['pantry', 'Despensa', 'jar']].map(([k, l, i]) => `<button role="tab" aria-selected="${k === sel}" style="${k === 'all' ? '' : zv(k)}">${i ? ic(i, 16) : ''}${l}</button>`).join('')}</div>`;
  const bar = `<div class="bar"><button class="pri">${ic('scan', 20)}Escanear</button><button>${ic('pen', 18)}A mano</button><button>${ic('chat', 18)}Escribir</button></div>`;
  const sorted = (z) => byZone(z).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  const inv = `${status}<div class="scroll">
<header class="top"><h1>Inventario</h1><button class="icon-btn" aria-label="Ajustes de vista">${ic('sliders', 22)}</button></header>
<label class="search">${ic('search')}<input placeholder="Buscar producto" aria-label="Buscar en el inventario"></label>
${seg('all')}
<a class="alert" href="#">${ic('clock', 22)}<span><strong>5 productos caducan esta semana</strong><br>1 ya ha caducado · revisar ahora</span>${ic('chev', 20)}</a>
${['fridge', 'freezer', 'pantry'].map((z) => `<h2 class="zone-h" style="${zv(z)}"><span class="zi">${ic(ZICON[z], 15)}</span>${ZONES[z]}<span class="n">${byZone(z).length}</span></h2><ul>${sorted(z).map(row).join('')}</ul>`).join('')}
<div class="pad"></div>${bar}
</div>${tabbar('Inventario')}`;
  const pantry = sorted('pantry');
  const invP = `${status}<div class="scroll">
<header class="top"><h1>Inventario</h1><button class="icon-btn" aria-label="Ajustes de vista">${ic('sliders', 22)}</button></header>
<label class="search">${ic('search')}<input placeholder="Buscar en la despensa" aria-label="Buscar en la despensa"></label>
${seg('pantry')}
<section class="zsum" style="${zv('pantry')}" aria-label="Resumen de la despensa"><span class="zi">${ic('jar', 26)}</span><div><b class="tnum">${pantry.length} productos</b><span>1 caduca esta semana · 1 sin fecha</span></div></section>
<h2 class="zone-h" style="${zv('pantry')}"><span class="zi">${ic('jar', 15)}</span>Despensa<span class="n">${pantry.length}</span></h2><ul>${pantry.map(row).join('')}</ul>
<div class="pad"></div>${bar}
</div>${tabbar('Inventario')}`;
  const groups = [['Ya caducado', 'xoct', EXPIRING.filter((i) => i.d < 0)], ['Hoy', 'clock', EXPIRING.filter((i) => i.d === 0)], ['Esta semana', 'clock', EXPIRING.filter((i) => i.d > 0)]];
  const exp = `${status}<div class="scroll">
<header class="top"><h1>Caducidades</h1></header><p class="sub">Lo que caduca en los próximos 7 días. Márcalo para que tu inventario cuadre.</p>
${groups.map(([t, i, list]) => `<h2 class="sec">${ic(i, 18)}${t}</h2>${list.map((x) => `<article class="card">${days(x.d)}<div class="m"><div class="l1"><span>${x.n}</span><span class="tnum">${qty(x)}</span></div><span class="zt"><span class="dot" style="background:var(--z-${x.z})"></span>${ZONES[x.z]} · ${meta(x.d)}</span>${actions(x)}</div></article>`).join('')}`).join('')}
</div>${tabbar('Caducan')}`;
  writeFileSync(`${OUT}/04-zonas-y-dias.html`, page('04 · Lista por zonas + días',
    'Base de la 01 (fresca, lista densa por zonas) con lo de la 03: selector de zona con color e icono propios (nevera azul, congelador petróleo, despensa ámbar), resumen por zona y las tres formas de añadir siempre visibles. Cada producto muestra a la izquierda cuántos días le quedan, ordenado de más urgente a menos.',
    css, [['Inventario · claro', 'd4 light', inv], ['Caducidades · claro', 'd4 light', exp], ['Despensa · oscuro', 'd4 dark', invP]]));
}

d1(); d2(); d3(); d4();

writeFileSync(`${OUT}/design.json`, JSON.stringify({
  title: 'Neveraldia · rediseño',
  brief: 'App móvil Android para controlar nevera, congelador y despensa. Tarea principal: saber de un vistazo qué tengo y qué caduca pronto, y marcar qué he gastado. Tres direcciones visuales para Inventario y Caducidades, en claro y oscuro.',
  artboards: [
    { file: '01-lista-por-zonas.html', title: 'Lista por zonas', tradeoff: 'Densa y rápida de leer; menos carácter, acciones solo en Caducidades', width: 1412, height: 1110 },
    { file: '02-usalo-primero.html', title: 'Úsalo primero', tradeoff: 'Cálida y centrada en evitar desperdicio; menos productos por pantalla', width: 1412, height: 1110 },
    { file: '03-zonas-con-identidad.html', title: 'Zonas con identidad', tradeoff: 'Muy reconocible y táctil por color de zona; menos texto por producto', width: 1412, height: 1110 },
    { file: '04-zonas-y-dias.html', title: 'Lista por zonas + días', tradeoff: 'Mezcla elegida: densidad de la 01, identidad de zona y barra de añadir de la 03, días restantes visibles', width: 1412, height: 1110 },
  ],
}, null, 2) + '\n');
console.log('ok');
