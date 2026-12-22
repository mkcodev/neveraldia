// Generates design/system.html from the approved tokens (design/system.md).
// Usage: node design/_system-gen.mjs design/system.html
import { writeFileSync } from 'node:fs';

const T = {
  light: {
    background: '#F5F8F6',
    surface: '#FFFFFF',
    surfaceMuted: '#E8EFEB',
    text: '#13201A',
    textSecondary: '#4B5A53',
    primary: '#0C6E52',
    onPrimary: '#FFFFFF',
    border: '#D5DFDA',
    tabBackground: '#FFFFFF',
    tabActive: '#CDEBDF',
    tabActiveText: '#0A4D3A',
    expired: ['#FCE6E3', '#9B1C14'],
    today: ['#FFEFC9', '#6E4500'],
    soon: ['#FFEFC9', '#6E4500'],
    ok: ['#DFF2E6', '#185C35'],
    none: ['#ECEEF1', '#454B55'],
    fridge: ['#2563C9', '#E3ECFB'],
    freezer: ['#0E7490', '#DDF1F6'],
    pantry: ['#9A5B0A', '#F8ECD9'],
  },
  dark: {
    background: '#0D1311',
    surface: '#151D1A',
    surfaceMuted: '#1F2925',
    text: '#E7F0EC',
    textSecondary: '#A1B2AA',
    primary: '#5FD3AC',
    onPrimary: '#06251B',
    border: '#26322D',
    tabBackground: '#121916',
    tabActive: '#1E4537',
    tabActiveText: '#BDF2DE',
    expired: ['#46201C', '#FFB8AE'],
    today: ['#3F2F0C', '#FFD27D'],
    soon: ['#3F2F0C', '#FFD27D'],
    ok: ['#163525', '#93DCB2'],
    none: ['#2A2E33', '#BFC5CC'],
    fridge: ['#8CB4FF', '#1B2A45'],
    freezer: ['#6FD0E6', '#123540'],
    pantry: ['#F0B766', '#3A2A12'],
  },
};
const BASE_KEYS = [
  'background',
  'surface',
  'surfaceMuted',
  'text',
  'textSecondary',
  'primary',
  'onPrimary',
  'border',
  'tabBackground',
  'tabActive',
  'tabActiveText',
];
const STATES = [
  ['expired', 'xoct', 'Caducado'],
  ['today', 'clock', 'Caduca hoy'],
  ['soon', 'clock', 'Caduca pronto'],
  ['ok', 'check', 'Bien'],
  ['none', 'minus', 'Sin caducidad'],
];
const ZONES = [
  ['fridge', 'fridge', 'Nevera'],
  ['freezer', 'snow', 'Congelador'],
  ['pantry', 'jar', 'Despensa'],
];

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  fridge:
    '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 9.5h12M9 5.5v2M9 12.5v3"/>',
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
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
};
const ic = (n, s = 20) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

const vars = (m) => {
  const t = T[m];
  return [
    ...BASE_KEYS.map((k) => `--${k}:${t[k]}`),
    ...STATES.map(([s]) => `--${s}-bg:${t[s][0]};--${s}-fg:${t[s][1]}`),
    ...ZONES.map(([z]) => `--${z}:${t[z][0]};--${z}-tint:${t[z][1]}`),
  ].join(';');
};

const swatch = (name, value, fg) =>
  `<div class="sw"><span class="chip" style="background:${value}${fg ? `;color:${fg}` : ''}">${fg ? 'Aa' : ''}</span><code>${name}</code><code class="v">${value}</code></div>`;
const daysBox = (s, num, cap) =>
  `<div class="days" style="background:var(--${s}-bg);color:var(--${s}-fg)"><b class="tnum">${num}</b>${cap ? `<small>${cap}</small>` : ''}</div>`;
const row = (s, num, cap, name, meta, q, icon) =>
  `<li class="row">${daysBox(s, num, cap)}<div class="grow"><div class="name">${name}</div><div class="meta ${s === 'ok' || s === 'none' ? 'quiet' : ''}" style="color:${s === 'ok' || s === 'none' ? 'var(--textSecondary)' : `var(--${s}-fg)`}">${ic(icon, 15)}${meta}</div></div><span class="qty tnum">${q}</span></li>`;

const column = (m) => {
  const t = T[m];
  return `<section class="col ${m}" style="${vars(m)}" aria-label="Tema ${m === 'light' ? 'claro' : 'oscuro'}">
<h2>${m === 'light' ? 'Claro' : 'Oscuro'}</h2>
<h3>Base</h3><div class="grid">${BASE_KEYS.map((k) => swatch(k, t[k])).join('')}</div>
<h3>Estados de caducidad</h3><div class="grid">${STATES.map(([s]) => swatch(`${s}.bg / fg`, t[s][0], t[s][1])).join('')}</div>
<h3>Zonas</h3><div class="zones">${ZONES.map(([z, i, l]) => `<div class="zone" style="background:var(--${z}-tint)"><span class="ztile" style="background:var(--${z})">${ic(i, 22)}</span><div><b>${l}</b><code>${t[z][0]} / ${t[z][1]}</code></div></div>`).join('')}</div>
<h3>Componentes</h3>
<div class="seg" role="tablist"><button role="tab" aria-selected="false">${ic('check', 16)}Todo</button><button role="tab" aria-selected="true" class="on">${ic('fridge', 16)}<span style="display:contents">Nevera</span></button><button role="tab" aria-selected="false">${ic('snow', 16)}Congel.</button><button role="tab" aria-selected="false">${ic('jar', 16)}Despensa</button></div>
<div class="zsum" style="background:var(--fridge-tint)"><span class="ztile big" style="background:var(--fridge)">${ic('fridge', 26)}</span><div><div class="t-title">6 productos</div><div class="t-callout sec">2 caducan esta semana · 1 caducado</div></div></div>
<div class="alert">${ic('clock', 22)}<div class="grow"><b>5 productos caducan esta semana</b><div>1 ya ha caducado · revisar ahora</div></div>${ic('chev', 20)}</div>
<div class="zh"><span class="zb" style="background:var(--fridge-tint);color:var(--fridge)">${ic('fridge', 15)}</span>Nevera<span class="cnt">6</span></div>
<ul class="list">
${row('expired', '1', 'día pas.', 'Pechuga de pollo', 'Caducado · desde el 20 dic', '600 g', 'xoct')}
${row('today', 'Hoy', '', 'Yogur natural', 'Caduca hoy', '4 ud', 'clock')}
${row('soon', '3', 'días', 'Espinacas frescas', 'Caduca pronto · el 24 dic', '200 g', 'clock')}
${row('ok', '12', 'días', 'Huevos camperos', 'Bien · el 2 ene', '10 ud', 'check')}
${row('none', '—', '', 'Aceite de oliva', 'Sin caducidad', '1 l', 'minus')}
</ul>
<div class="card"><div class="days tall" style="background:var(--soon-bg);color:var(--soon-fg)"><b class="tnum">1</b><small>día</small></div><div class="grow"><div class="cardtop"><b>Leche semidesnatada</b><span class="tnum">1,5 l</span></div><div class="t-meta sec"><i class="dot" style="background:var(--fridge)"></i>Nevera · Caduca mañana</div><div class="acts"><button>${ic('check', 18)}Comido</button><button>${ic('snow', 18)}Congelar</button><button>${ic('trash', 18)}Tirado</button></div></div></div>
<div class="bar"><button class="pri">${ic('scan', 20)}Escanear</button><button>${ic('pen', 18)}A mano</button><button>${ic('chat', 18)}Escribir</button></div>
<div class="chips"><button class="pchip on">${ic('check', 16)}Vegetariana</button><button class="pchip">Rápida</button></div>
<nav class="tabbar">${[
    ['Inventario', 'fridge'],
    ['Caducan', 'clock'],
    ['Lista', 'cart'],
    ['Recetas', 'utensils'],
    ['Ajustes', 'gear'],
  ]
    .map(
      ([l, i], n) =>
        `<a class="tab${n === 0 ? ' on' : ''}"><span class="tic">${ic(i, 22)}</span>${l}</a>`,
    )
    .join('')}</nav>
<div class="empty">${ic('fridge', 40)}<div class="t-title">Tu nevera está vacía</div><div class="t-callout sec">Escanea o añade tu primer producto.</div><button class="btn">${ic('scan', 18)}Escanear</button></div>
</section>`;
};

const TYPE = [
  ['display', 30, 36, 800, 'Inventario'],
  ['title', 22, 28, 700, '6 productos'],
  ['dayNumber', 18, 20, 800, '12'],
  ['body', 16, 22, 600, 'Pechuga de pollo'],
  ['section', 15, 20, 700, 'Esta semana'],
  ['callout', 14, 19, 600, '1 ya ha caducado · revisar ahora'],
  ['meta', 13, 18, 600, 'Caduca pronto · el 24 dic'],
  ['overline', 13, 18, 700, 'NEVERA'],
  ['tabLabel', 12, 16, 500, 'Recetas'],
  ['caption', 11, 13, 700, 'días'],
];
const RADIUS = [
  ['xs', 7],
  ['sm', 12],
  ['md', 14],
  ['lg', 16],
  ['xl', 18],
  ['xxl', 20],
  ['pill', 999],
];
const SPACE = [
  ['half', 2],
  ['one', 4],
  ['two', 8],
  ['twoHalf', 12],
  ['three', 16],
  ['threeHalf', 20],
  ['four', 24],
  ['five', 32],
  ['six', 64],
];

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Neveraldia · Sistema de diseño</title><style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;background:#E7E8EC;color:#1B1D22;width:1440px}
main{padding:40px 48px}
header h1{font-size:26px}header p{font-size:15px;color:#454852;margin-top:6px;max-width:1000px;line-height:1.45}
.shared{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:24px;margin:28px 0;background:#fff;border-radius:16px;padding:24px}
.shared h3{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#454852;margin-bottom:12px}
.ty{display:flex;align-items:baseline;gap:12px;padding:4px 0;border-bottom:1px solid #eee}.ty code{width:150px;flex:none;font-size:12px;color:#454852}
.rad{display:flex;flex-wrap:wrap;gap:12px}.rad div{width:72px;height:56px;background:#E8EFEB;border:1px solid #0C6E52;display:grid;place-items:center;font-size:11px}
.sp{display:flex;align-items:center;gap:10px;font-size:12px;margin:3px 0}.sp i{display:block;height:12px;background:#0C6E52;border-radius:2px}.sp code{width:110px}
.sh{display:flex;gap:16px;margin-top:20px}.sh div{width:130px;height:60px;background:#fff;border-radius:14px;display:grid;place-items:center;font-size:12px;border:1px solid #eee}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.col{background:var(--background);color:var(--text);border-radius:20px;padding:24px;display:flex;flex-direction:column;gap:14px}
.col h2{font-size:22px}.col h3{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--textSecondary);margin-top:8px}
button,a{font:inherit;color:inherit;background:none;border:0}
code{font-family:ui-monospace,Menlo,monospace;font-size:11px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.sw{display:flex;flex-direction:column;gap:3px;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:8px}
.sw .chip{height:36px;border-radius:8px;border:1px solid var(--border);display:grid;place-items:center;font-weight:700}.sw .v{color:var(--textSecondary)}
.zones{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.zone{display:flex;gap:10px;align-items:center;padding:10px;border-radius:14px}.zone code{display:block;color:var(--text)}
.ztile{width:40px;height:40px;border-radius:14px;display:grid;place-items:center;color:var(--background);flex:none}.ztile.big{width:48px;height:48px}
.seg{display:flex;gap:2px;background:var(--surfaceMuted);border-radius:16px;padding:4px}
.seg button{flex:1;min-height:44px;border-radius:12px;font-size:13px;font-weight:650;color:var(--textSecondary);display:flex;align-items:center;justify-content:center;gap:6px}
.seg button.on{background:var(--surface);color:var(--text);box-shadow:0 1px 3px rgba(0,0,0,.12)}.seg button.on svg{color:var(--fridge)}
.zsum{display:flex;gap:14px;align-items:center;padding:16px;border-radius:18px}
.t-title{font-size:22px;line-height:28px;font-weight:700}.t-callout{font-size:14px;line-height:19px}.t-meta{font-size:13px;font-weight:600}.sec{color:var(--textSecondary)}
.alert{display:flex;gap:12px;align-items:center;min-height:56px;padding:10px 14px;border-radius:14px;background:var(--soon-bg);color:var(--soon-fg);font-size:14px;line-height:1.35}
.grow{flex:1;min-width:0}
.zh{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--textSecondary);padding:8px 4px 0}
.zb{width:24px;height:24px;border-radius:7px;display:grid;place-items:center}.cnt{margin-left:auto;font-weight:600}
.list{list-style:none;background:var(--surface);border:1px solid var(--border);border-radius:16px}
.row{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 14px 10px 10px}.row+.row{border-top:1px solid var(--border)}
.days{width:52px;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none}
.days b{font-size:18px;line-height:20px;font-weight:800}.days small{font-size:11px;font-weight:700;margin-top:3px}
.days.tall{width:60px;height:auto;min-height:64px;align-self:stretch}
.name{font-size:16px;font-weight:600}.meta{display:flex;gap:5px;align-items:center;font-size:13px;font-weight:600;margin-top:2px}.meta.quiet{font-weight:500}
.qty{font-size:15px;font-weight:650}.tnum{font-variant-numeric:tabular-nums}
.card{display:flex;gap:12px;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px}
.cardtop{display:flex;justify-content:space-between;font-size:16px;font-weight:650}
.dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.acts{display:flex;gap:8px;margin-top:10px}.acts button{flex:1;min-height:44px;border-radius:12px;background:var(--surfaceMuted);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px}
.bar{display:flex;gap:8px;padding:8px;border-radius:20px;background:var(--surface);border:1px solid var(--border);box-shadow:0 8px 24px rgba(0,0,0,.16)}
.bar button{flex:1;min-height:48px;border-radius:14px;background:var(--surfaceMuted);font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px}
.bar .pri{flex:1.3;background:var(--primary);color:var(--onPrimary)}
.chips{display:flex;gap:8px}.pchip{min-height:44px;padding:0 16px;border-radius:999px;background:var(--surfaceMuted);font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px}
.pchip.on{background:var(--tabActive);color:var(--tabActiveText)}
.tabbar{display:flex;background:var(--tabBackground);border-top:1px solid var(--border);padding:6px 4px 10px;border-radius:0 0 14px 14px}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12px;color:var(--textSecondary);min-height:52px;justify-content:center}
.tic{width:56px;height:30px;border-radius:15px;display:grid;place-items:center}.tab.on{color:var(--text);font-weight:700}.tab.on .tic{background:var(--tabActive);color:var(--tabActiveText)}
.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:32px;background:var(--surface);border:1px solid var(--border);border-radius:16px;color:var(--text)}.empty>svg{color:var(--textSecondary)}
.btn{min-height:48px;padding:0 20px;border-radius:14px;background:var(--primary);color:var(--onPrimary);font-size:14px;font-weight:700;display:flex;align-items:center;gap:6px;margin-top:8px}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style></head><body><main>
<header><h1>Neveraldia · Sistema de diseño</h1><p>Tokens y componentes aprobados (issue #29), derivados del artboard 04 «Zonas y días». Fuente: <code>design/system.md</code>. Todos los pares texto/fondo cumplen AA; el estado nunca depende solo del color (número u «Hoy» + icono + texto).</p></header>
<section class="shared" aria-label="Tokens compartidos">
<div><h3>Tipografía (system-ui / Roboto)</h3>${TYPE.map(([n, s, l, w, ex]) => `<div class="ty"><code>${n} ${s}/${l} ${w}</code><span style="font-size:${s}px;line-height:${l}px;font-weight:${w}${n === 'overline' ? ';letter-spacing:.06em' : ''}${n === 'display' ? ';letter-spacing:-.02em' : ''}">${ex}</span></div>`).join('')}</div>
<div><h3>Espaciado</h3>${SPACE.map(([n, v]) => `<div class="sp"><code>${n} ${v}</code><i style="width:${v * 3}px"></i></div>`).join('')}</div>
<div><h3>Radios</h3><div class="rad">${RADIUS.map(([n, v]) => `<div style="border-radius:${Math.min(v, 28)}px">${n} ${v}</div>`).join('')}</div>
<h3 style="margin-top:20px">Sombras y movimiento</h3><div class="sh"><div style="box-shadow:0 1px 3px rgba(0,0,0,.12)">segment</div><div style="box-shadow:0 8px 24px rgba(0,0,0,.16)">floating</div></div>
<p style="font-size:12px;color:#454852;margin-top:12px;line-height:1.4">Sin animaciones de layout. Pulsado: opacidad 0.7. Movimiento reducido: sin transiciones. Toque mínimo 44 px · fila 64 · barra de añadir 64.</p></div>
</section>
<div class="cols">${column('light')}${column('dark')}</div>
</main></body></html>`;

writeFileSync(process.argv[2] ?? 'design/system.html', html);
