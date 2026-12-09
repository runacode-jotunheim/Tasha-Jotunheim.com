/* ══ Тема «Йоль»: ледяная пилюля, доступна 14.12–05.01 ══
   Фон-арка Йотунхейма + мерцание ледяных бликов + холодный туман + падающий снег
   + снег на краях случайных окон. Подключается в конце <body> после основных скриптов. */
(function(){
'use strict';

var KEY = 'jv_theme';
var ACCENT = '#9fe6ee', ACCENT_DIM = '#5fb6c4';
var BASE = (function(){ var s = document.currentScript && document.currentScript.src; return s ? s.replace(/assets\/js\/yol-theme\.js.*$/, '') : '/'; })();

function inSeason(){
  try{
    if(/[?&]yol=1/.test(location.search)) localStorage.setItem('yl_preview', '1');
    if(/[?&]yol=0/.test(location.search)) localStorage.removeItem('yl_preview');
    if(localStorage.getItem('yl_preview') === '1') return true;
  }catch(e){}
  var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  return (m === 12 && day >= 14) || (m === 1 && day <= 5);
}
function lsGet(){ try{ return localStorage.getItem(KEY); }catch(e){ return null; } }
function lsSet(v){ try{ localStorage.setItem(KEY, v); }catch(e){} }

var SEASON = inSeason();
if(!SEASON){ if(lsGet() === 'ice') lsSet('green'); return; }
document.documentElement.classList.add('yl-season');

/* координаты бликов на картинах (в пикселях исходника): x, y, радиус */
var IMG = {
  d:{ w:1672, h:941, src:'assets/img/yol/bg-desktop',
      lights:[[470,348,60],[464,709,70],[523,95,45],[371,105,38],[600,215,40],[606,310,40],[309,204,38],[306,334,38],[599,484,34],[576,737,40],[368,730,42],[672,770,36],[522,613,48],[722,618,26]] },
  m:{ w:941, h:1672, src:'assets/img/yol/bg-mobile',
      lights:[[500,575,42],[495,1201,70],[481,1313,80],[582,1309,60],[361,1288,60],[258,1334,60],[592,1184,50],[670,178,50],[327,163,50],[533,112,60],[436,129,50],[231,203,50],[735,273,48],[713,368,50],[216,346,48],[732,528,48]] }
};

var scene, stage, flakes, cur = null, raf = 0;

function build(){
  if(scene) return;
  scene = document.createElement('div'); scene.id = 'yl-scene'; scene.setAttribute('aria-hidden', 'true');
  stage = document.createElement('div'); stage.id = 'yl-stage';
  scene.appendChild(stage);
  var fogA = document.createElement('div'); fogA.className = 'yl-fog';
  var fogB = document.createElement('div'); fogB.className = 'yl-fog b';
  var shade = document.createElement('div'); shade.id = 'yl-shade';
  flakes = document.createElement('canvas'); flakes.id = 'yl-snow';
  scene.appendChild(fogA); scene.appendChild(fogB); scene.appendChild(shade); scene.appendChild(flakes);
  document.body.insertBefore(scene, document.body.firstChild);
  addEventListener('resize', layout);
}

function layout(){
  if(!scene) return;
  var vw = innerWidth, vh = innerHeight;
  var want = (vw / vh < 0.9) ? 'm' : 'd';
  var cfg = IMG[want];
  if(cur !== want){
    cur = want;
    stage.innerHTML = '<picture><source type="image/webp" srcset="' + BASE + cfg.src + '.webp"><img alt="" src="' + BASE + cfg.src + '.jpg"></picture>';
    cfg.lights.forEach(function(L){
      var g = document.createElement('i'); g.className = 'yl-glow';
      g.style.left = (L[0] / cfg.w * 100) + '%'; g.style.top = (L[1] / cfg.h * 100) + '%';
      g.style.width = g.style.height = (L[2] * 2 / cfg.w * 100) + '%';
      g.style.setProperty('--d', (3 + Math.random() * 3.2).toFixed(2) + 's');
      g.style.setProperty('--dl', (-Math.random() * 5).toFixed(2) + 's');
      stage.appendChild(g);
    });
  }
  var k = Math.max(vw / cfg.w, vh / cfg.h);
  stage.style.width = Math.ceil(cfg.w * k) + 'px';
  stage.style.height = Math.ceil(cfg.h * k) + 'px';
  sizeSnow();
}

/* ── снегопад ── */
var S = [], ctx, dpr = 1, lastT = 0;
function sizeSnow(){
  if(!flakes) return;
  dpr = Math.min(2, devicePixelRatio || 1);
  flakes.width = innerWidth * dpr; flakes.height = innerHeight * dpr;
  ctx = flakes.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var n = innerWidth < 700 ? 38 : 80;
  while(S.length < n) S.push(newFlake(true));
  S.length = n;
}
function newFlake(anywhere){
  var big = Math.random() < .16;
  return { x:Math.random() * innerWidth, y:anywhere ? Math.random() * innerHeight : -10,
    r:big ? 2.2 + Math.random() * 1.8 : .7 + Math.random() * 1.5,
    vy:(big ? 34 : 16) + Math.random() * 30, sway:10 + Math.random() * 26, ph:Math.random() * 6.28, fr:.3 + Math.random() * .8,
    a:(big ? .5 : .55) + Math.random() * .4, blur:big };
}
function tick(t){
  raf = requestAnimationFrame(tick);
  if(document.hidden || !ctx){ lastT = t; return; }
  var dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for(var i = 0; i < S.length; i++){
    var f = S[i];
    f.y += f.vy * dt; f.ph += f.fr * dt;
    if(f.y > innerHeight + 10){ S[i] = newFlake(false); continue; }
    var x = f.x + Math.sin(f.ph) * f.sway;
    ctx.globalAlpha = f.a;
    if(f.blur){ var g = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.r * 2); g.addColorStop(0, 'rgba(235,250,255,.95)'); g.addColorStop(1, 'rgba(235,250,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, f.y, f.r * 2, 0, 6.2832); ctx.fill(); }
    else { ctx.fillStyle = '#eefaff'; ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

/* ── снег и сосульки на краях случайных окон (SVG, стабильно между перезагрузками) ── */
function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function smooth(P, close){            // Catmull-Rom → кубические Безье
  var d = 'M' + P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1), n = P.length;
  for(var i = 0; i < n - 1; i++){
    var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ',' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ',' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
  }
  return d + (close ? 'Z' : '');
}
function defsOnce(){
  if(document.getElementById('yl-defs')) return;
  var d = document.createElement('div'); d.id = 'yl-defs'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = '<svg width="0" height="0"><defs>'
    + '<linearGradient id="ylSnowG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eef7fc"/><stop offset="1" stop-color="#b9d6e6"/></linearGradient>'
    + '<linearGradient id="ylIceG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fcff" stop-opacity=".95"/><stop offset=".45" stop-color="#d4eef9" stop-opacity=".6"/><stop offset="1" stop-color="#bfe6f5" stop-opacity=".14"/></linearGradient>'
    + '<filter id="ylGrain" x="-2%" y="-10%" width="104%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>'
    + '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .62  0 0 0 0 .78  0 0 0 0 .9  0 0 0 .75 -.18" result="g"/><feComposite in="g" in2="SourceAlpha" operator="in" result="gc"/>'
    + '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gc"/></feMerge></filter>'
    + '<filter id="ylBlur" x="-5%" y="-30%" width="110%" height="170%"><feGaussianBlur stdDeviation="1.6"/></filter>'
    + '</defs></svg>';
  document.body.appendChild(d);
}
function ledgeSVG(W, R){
  var H = 30, base = 21, n = Math.max(6, Math.round(W / 9)), top = [], low = [], i, x, t, e;
  var h0 = 6 + R() * 6, f1 = 2 + R() * 3, f2 = 5 + R() * 5, p1 = R() * 6.28, p2 = R() * 6.28, bump = [R() * W, R() * W];
  for(i = 0; i <= n; i++){
    x = 3 + (W - 6) * i / n; t = (x - 3) / (W - 6);
    e = Math.pow(Math.sin(Math.PI * t), .55);
    var y = h0 * (.55 + .3 * Math.sin(t * f1 * 3.14 + p1) + .15 * Math.sin(t * f2 * 3.14 + p2));
    y += 4 * Math.exp(-Math.pow((x - bump[0]) / 26, 2)) + 3 * Math.exp(-Math.pow((x - bump[1]) / 18, 2));
    top.push([x, base - y * e - 1]);
  }
  for(i = n; i >= 0; i--){ x = 3 + (W - 6) * i / n; low.push([x, base + 1.5 + R() * 3.2]); }
  var all = top.concat(low), d = smooth(all, true), rim = smooth(top, false), spark = '';
  for(i = 0; i < 3; i++){ var sx = 12 + R() * (W - 24), k = Math.min(top.length - 1, Math.round(sx / W * n)); spark += '<circle class="yl-tw" cx="' + sx.toFixed(1) + '" cy="' + (top[k][1] + 2.5).toFixed(1) + '" r="' + (.8 + R() * .9).toFixed(1) + '" fill="#fff" style="animation-delay:' + (R() * 3).toFixed(1) + 's"/>'; }
  return '<svg class="yl-ledge" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">'
    + '<path d="' + d + '" transform="translate(0,2.2)" fill="rgba(0,18,30,.55)" filter="url(#ylBlur)"/>'
    + '<path d="' + d + '" fill="url(#ylSnowG)" filter="url(#ylGrain)"/>'
    + '<path d="' + rim + '" fill="none" stroke="#fff" stroke-width="1.1" opacity=".95"/>' + spark + '</svg>';
}
function iceSVG(W, R){
  var H = 46, cnt = Math.max(3, Math.round(W / (20 + R() * 12))), s = '', i, x, w, L, bend, wob = [];
  var crust = [[0, 3.5]]; for(i = 1; i < 12; i++) crust.push([W * i / 12, 4 + R() * 3.4]); crust.push([W, 3.5]);
  s += '<path d="M0,0 L' + W + ',0 L' + W + ',4 ' + smooth(crust.slice().reverse(), false).replace(/^M[^C]*/, '') + ' Z" fill="url(#ylIceG)" opacity=".8"/>';
  for(i = 0; i < cnt; i++){
    x = (i + .3 + R() * .5) * W / cnt; w = 3 + R() * 4.5; L = 9 + R() * 26; if(R() < .22) L += 10; bend = (R() - .5) * 2.4;
    var d = 'M' + (x - w) + ',3 C' + (x - w * .85) + ',' + (L * .42) + ' ' + (x - w * .32 + bend) + ',' + (L * .8) + ' ' + (x + bend * 1.4) + ',' + L
          + ' C' + (x + w * .32 + bend) + ',' + (L * .8) + ' ' + (x + w * .85) + ',' + (L * .42) + ' ' + (x + w) + ',3 Z';
    s += '<path d="' + d + '" fill="url(#ylIceG)" stroke="rgba(130,195,225,.55)" stroke-width=".7"/>';
    s += '<path d="M' + (x - w * .45) + ',5 C' + (x - w * .4) + ',' + (L * .4) + ' ' + (x - w * .12 + bend * .6) + ',' + (L * .7) + ' ' + (x + bend * .9) + ',' + (L * .9) + '" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".75"/>';
    s += '<path d="M' + (x + w * .3) + ',6 C' + (x + w * .28) + ',' + (L * .45) + ' ' + (x + w * .1 + bend * .5) + ',' + (L * .72) + ' ' + (x + bend) + ',' + (L * .86) + '" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.6" stroke-linecap="round"/>';
    if(R() < .4) s += '<circle cx="' + (x + bend * 1.5).toFixed(1) + '" cy="' + (L + 2.6).toFixed(1) + '" r="1.5" fill="rgba(225,247,255,.75)" stroke="rgba(150,205,230,.6)" stroke-width=".5"/><circle cx="' + (x + bend * 1.5 - .5).toFixed(1) + '" cy="' + (L + 2).toFixed(1) + '" r=".5" fill="#fff"/>';
  }
  return '<svg class="yl-ice" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + s + '</svg>';
}
function snowCaps(on){
  [].forEach.call(document.querySelectorAll('.yl-ledge,.yl-ice'), function(e){ e.remove(); });
  [].forEach.call(document.querySelectorAll('.yl-open'), function(e){ e.classList.remove('yl-open'); });
  if(!on) return;
  defsOnce();
  [].forEach.call(document.querySelectorAll('.glass'), function(el, i){
    var isCard = el.classList.contains('product-card'), cs = getComputedStyle(el);
    if(!isCard && cs.overflow !== 'visible') return;      // обрезаемые блоки не трогаем
    var h = ((i + 7) * 2654435761 >>> 0) % 100, W = Math.round(el.offsetWidth || 300);
    var ledge = h < 30, ice = (h >= 18 && h < 42);
    if(!ledge && !ice) return;
    if(cs.position === 'static') el.style.position = 'relative';
    if(isCard) el.classList.add('yl-open');
    var R = rng(i * 977 + 13), html = '';
    if(ledge) html += ledgeSVG(W, R);
    if(ice) html += iceSVG(W, R);
    el.insertAdjacentHTML('afterbegin', html);
  });
}
var rzT = 0; addEventListener('resize', function(){ clearTimeout(rzT); rzT = setTimeout(function(){ if(document.documentElement.classList.contains('yol')) snowCaps(true); }, 300); });

/* перекраска зелёного в лёд: копия стилей страницы с заменой цветов + inline-стили */
var RE = [[/rgba\(\s*0\s*,\s*255\s*,\s*65\s*,/g, 'rgba(159,230,238,'], [/#00ff41/gi, '#9fe6ee'], [/#00cc35/gi, '#5fb6c4'],
          [/#28ff6e/gi, '#c6f2f6'], [/rgba\(\s*40\s*,\s*255\s*,\s*110\s*,/g, 'rgba(198,242,246,'], [/rgba\(\s*0\s*,\s*30\s*,\s*8\s*,/g, 'rgba(2,14,20,'],
          [/#00661a/gi, '#1d5560'], [/#008f11/gi, '#2c7a88'], [/#c8ffda/gi, '#e8f6ff'], [/rgba\(\s*200\s*,\s*255\s*,\s*218\s*,/g, 'rgba(232,246,255,']];
function recolor(t){ for(var i = 0; i < RE.length; i++) t = t.replace(RE[i][0], RE[i][1]); return t; }
var recolorEl = null, inlineSaved = [];
function setRecolor(on){
  if(on && !recolorEl){
    var css = '';
    [].forEach.call(document.querySelectorAll('style'), function(st){ if(st.id !== 'yl-recolor' && /0\s*,\s*255\s*,\s*65|00ff41|00cc35|c8ffda|200\s*,\s*255\s*,\s*218/i.test(st.textContent)) css += recolor(st.textContent) + '\n'; });
    recolorEl = document.createElement('style'); recolorEl.id = 'yl-recolor'; recolorEl.textContent = css;
    document.head.appendChild(recolorEl);
    [].forEach.call(document.querySelectorAll('[style]'), function(el){
      var v = el.getAttribute('style'); if(!/0\s*,\s*255\s*,\s*65|00ff41|00cc35|c8ffda|200\s*,\s*255\s*,\s*218/i.test(v)) return;
      inlineSaved.push([el, v]); el.setAttribute('style', recolor(v));
    });
  } else if(!on && recolorEl){
    recolorEl.remove(); recolorEl = null;
    inlineSaved.forEach(function(p){ p[0].setAttribute('style', p[1]); }); inlineSaved = [];
  }
}

function apply(on){
  var root = document.documentElement;
  if(on){
    build(); layout();
    root.classList.add('yol'); setRecolor(true);
    root.style.setProperty('--green', ACCENT); root.style.setProperty('--green-dim', ACCENT_DIM);
    root.style.setProperty('--accent', ACCENT);
    root.style.setProperty('--accent-dim', ACCENT_DIM);
    snowCaps(true);
    if(!raf && !(matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) raf = requestAnimationFrame(tick);
  } else {
    root.classList.remove('yol'); setRecolor(false); snowCaps(false);
    root.style.removeProperty('--green'); root.style.removeProperty('--green-dim');
    if(raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  if(window.onYolTheme) window.onYolTheme(on);
}

/* ещё одна кнопка в пилюле */
function addPill(){
  var box = document.getElementById('pillChoices'); if(!box || box.querySelector('.ice')) return;
  var b = document.createElement('div'); b.className = 'pill-btn'; b.title = 'Йоль';
  b.addEventListener('click', function(e){
    e.stopPropagation(); lsSet('ice'); apply(true); box.classList.remove('open');
  });
  box.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('.pill-btn'); if(t && t !== b) apply(false);
  }, true);
  b.innerHTML = '<div class="pill-icon ice"></div>';
  box.insertBefore(b, box.firstChild);
}

var orig = window.setTheme;
window.setTheme = function(t){
  if(t === 'ice'){
    lsSet('ice'); apply(true);
    var c = document.getElementById('pillChoices'); if(c) c.classList.remove('open');
    return;
  }
  apply(false);
  if(orig) orig(t);
};

addPill();
/* Telegram (мини-приложение и его браузер) — своё хранилище: тему берём из startapp, иначе в сезон включаем Йоль по умолчанию */
(function(){
  var h = location.search + '&' + location.hash, sp = '';
  var m = h.match(/tgWebAppStartParam=([\w-]+)/); if(m) sp = m[1];
  if(!sp){ m = h.match(/tgWebAppData=([^&]+)/); if(m){ try{ var d = decodeURIComponent(m[1]); var s2 = d.match(/start_param=([\w-]+)/); if(s2) sp = s2[1]; }catch(e){} } }
  if(!sp){ try{ sp = (window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.start_param) || ''; }catch(e){} }
  var inTG = /tgWebApp/.test(h) || /Telegram/i.test(navigator.userAgent);
  try{ if(inTG) sessionStorage.setItem('yl_tg', '1'); else if(sessionStorage.getItem('yl_tg') === '1') inTG = true; }catch(e){}
  if(sp === 'ice') lsSet('ice');
  else if(sp === 'noyol'){ if(lsGet() === 'ice' || !lsGet()) lsSet('green'); }
  else if(inTG && !lsGet()) lsSet('ice');
})();
if(lsGet() === 'ice') apply(true);
})();
