/* ══ Тема «Йоль»: ледяная пилюля, доступна 14.12–18.01 ══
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
  return (m === 12 && day >= 14) || (m === 1 && day <= 18);
}
function lsGet(){ try{ return localStorage.getItem(KEY); }catch(e){ return null; } }
function lsSet(v){ try{ localStorage.setItem(KEY, v); }catch(e){} }

var SEASON = inSeason();
if(!SEASON){ if(lsGet() === 'ice') lsSet('green'); return; }
document.documentElement.classList.add('yl-season');

/* координаты бликов на картинах (в пикселях исходника): x, y, радиус */
var IMG = {
  d:{ w:1672, h:941, src:'assets/img/yol/bg-desktop',
      lights:[[807,527,31],[869,500,31],[950,471,31],[712,560,26],[952,796,26],[1014,791,26],[841,792,21],[1076,802,23],[1027,726,26],[718,781,18],[832,885,18],[707,313,23],[633,136,23],[1062,209,23],[1072,344,23],[937,209,31]] },
  m:{ w:941, h:1672, src:'assets/img/yol/bg-mobile',
      lights:[[419,936,48],[529,888,48],[673,837,48],[250,995,40],[677,1415,40],[787,1405,40],[479,1408,32],[897,1425,36],[811,1290,40],[261,1388,24],[463,1572,24],[241,557,36],[111,241,36],[872,371,36],[890,612,36],[650,371,48]] }
};

var scene, stage, flakes, aur, cur = null, raf = 0, auTimer = 0;

function build(){
  if(scene) return;
  scene = document.createElement('div'); scene.id = 'yl-scene'; scene.setAttribute('aria-hidden', 'true');
  stage = document.createElement('div'); stage.id = 'yl-stage';
  scene.appendChild(stage);
  aur = document.createElement('div'); aur.id = 'yl-aurora'; aur.innerHTML = '<canvas></canvas>'; auCv = aur.firstChild; auCtx = auCv.getContext('2d'); auSize();
  scene.appendChild(aur);
  var fogA = document.createElement('div'); fogA.className = 'yl-fog';
  var fogB = document.createElement('div'); fogB.className = 'yl-fog b';
  var shade = document.createElement('div'); shade.id = 'yl-shade';
  flakes = document.createElement('canvas'); flakes.id = 'yl-snow';
  scene.appendChild(fogA); scene.appendChild(fogB); scene.appendChild(shade); scene.appendChild(flakes);
  document.body.insertBefore(scene, document.body.firstChild);
  var lw = 0, lh = 0, rt = 0;
  addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(function(){ var w = sw(), h = sh(); if(Math.abs(w - lw) < 2 && Math.abs(h - lh) < 2) return; lw = w; lh = h; layout(); if(!auRun) auSize(); }, 120); });
}

function sw(){ return (scene && scene.clientWidth) || innerWidth; }
function sh(){ return (scene && scene.clientHeight) || innerHeight; }
function layout(){
  if(!scene) return;
  var vw = sw(), vh = sh();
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
  stage.style.top = want === 'm' ? '0' : '50%';
  stage.style.transform = want === 'm' ? 'translateX(-50%)' : 'translate(-50%,-50%)';
  stage.style.width = Math.ceil(cfg.w * k) + 'px';
  stage.style.height = Math.ceil(cfg.h * k) + 'px';
  sizeSnow();
}


/* ── сияние: раз в полминуты по небу плывёт волна северного сияния — тихая, полупрозрачная, как дым ── */
var auCv, auCtx, auRun = false, auT0 = 0, auDur = 16000, auRev = false, auHue = 0;
function auSize(){ if(!auCv) return; var k = 6; auCv.width = Math.max(60, Math.ceil(sw() / k)); auCv.height = Math.max(40, Math.ceil(sh() * .74 / k)); }
function mix(a, b, t){ return Math.round(a + (b - a) * t); }
function auFrame(ts){
  if(!auRun) return;
  var p = Math.max(0, (ts - auT0) / auDur);
  var W = auCv.width, H = auCv.height;
  if(p >= 1){ auRun = false; auCtx.clearRect(0, 0, W, H); aur.style.opacity = 0; auPlan(); return; }
  requestAnimationFrame(auFrame);
  var t = Math.max(0, (ts - auT0) / 1000);
  auCtx.clearRect(0, 0, W, H);
  var fade = Math.pow(Math.sin(Math.PI * p), .85);
  var pos = (auRev ? 1 - p : p) * 1.5 - .25;
  for(var x = 0; x < W; x++){
    var u = x / W, d = (u - pos) / .34, env = Math.exp(-d * d);
    if(env < .02) continue;
    var fold = Math.sin(u * 9 + t * .55) * .5 + Math.sin(u * 21 - t * .9) * .3 + Math.sin(u * 37 + t * 1.6) * .2;
    var base = H * (.64 + .12 * fold);
    var ray = .55 + .45 * Math.sin(u * 130 + Math.sin(u * 17 + t * .8) * 3 + t * 1.1);
    var rh = H * (.36 + .22 * (.5 + .5 * Math.sin(u * 6 + t * .4))) * (.55 + .45 * ray);
    var al = .30 * env * fade * (.55 + .45 * ray) * (.8 + .2 * Math.sin(t * 2.2 + u * 40));
    var hm = .5 + .5 * Math.sin(u * 5 + t * .35 + auHue);
    var g = auCtx.createLinearGradient(0, base + H * .08, 0, base - rh);
    g.addColorStop(0, 'rgba(' + mix(70, 120, hm) + ',' + mix(255, 225, hm) + ',' + mix(190, 255, hm) + ',0)');
    g.addColorStop(.16, 'rgba(' + mix(70, 120, hm) + ',' + mix(255, 225, hm) + ',' + mix(190, 255, hm) + ',' + al.toFixed(3) + ')');
    g.addColorStop(.55, 'rgba(' + mix(60, 100, hm) + ',' + mix(210, 170, hm) + ',' + mix(230, 255, hm) + ',' + (al * .6).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(150,110,255,0)');
    auCtx.fillStyle = g; auCtx.fillRect(x, base - rh, 1.4, rh + H * .1);
  }
}
function auSweep(){
  if(!aur || auRun) return;
  auSize(); auRev = Math.random() < .5; auHue = Math.random() * 6.28; auDur = 14000 + Math.random() * 5000;
  aur.style.opacity = 1; auRun = true; auT0 = performance.now(); requestAnimationFrame(auFrame);
}
function auPlan(){ clearTimeout(auTimer); auTimer = setTimeout(function(){ if(document.hidden) auPlan(); else auSweep(); }, 24000 + Math.random() * 26000); }
function auStart(){ if(matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; clearTimeout(auTimer); auTimer = setTimeout(auSweep, 5000); }
function auStop(){ clearTimeout(auTimer); auRun = false; if(aur){ aur.style.opacity = 0; if(auCtx) auCtx.clearRect(0, 0, auCv.width, auCv.height); } }
window.yolAurora = auSweep;

/* ── снегопад ── */
var S = [], ctx, dpr = 1, lastT = 0;
function sizeSnow(){
  if(!flakes) return;
  dpr = Math.min(2, devicePixelRatio || 1);
  flakes.width = sw() * dpr; flakes.height = sh() * dpr;
  ctx = flakes.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var n = sw() < 700 ? 38 : 80;
  while(S.length < n) S.push(newFlake(true));
  S.length = n;
}
function newFlake(anywhere){
  var big = Math.random() < .16;
  return { x:Math.random() * sw(), y:anywhere ? Math.random() * sh() : -10,
    r:big ? 2.2 + Math.random() * 1.8 : .7 + Math.random() * 1.5,
    vy:(big ? 34 : 16) + Math.random() * 30, sway:10 + Math.random() * 26, ph:Math.random() * 6.28, fr:.3 + Math.random() * .8,
    a:(big ? .5 : .55) + Math.random() * .4, blur:big };
}
function tick(t){
  raf = requestAnimationFrame(tick);
  if(document.hidden || !ctx){ lastT = t; return; }
  var dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
  ctx.clearRect(0, 0, sw(), sh());
  for(var i = 0; i < S.length; i++){
    var f = S[i];
    f.y += f.vy * dt; f.ph += f.fr * dt;
    if(f.y > sh() + 10){ S[i] = newFlake(false); continue; }
    var x = f.x + Math.sin(f.ph) * f.sway;
    ctx.globalAlpha = f.a;
    if(f.blur){ var g = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.r * 2); g.addColorStop(0, 'rgba(235,250,255,.95)'); g.addColorStop(1, 'rgba(235,250,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, f.y, f.r * 2, 0, 6.2832); ctx.fill(); }
    else { ctx.fillStyle = '#eefaff'; ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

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
    auStart();
    if(!raf && !(matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) raf = requestAnimationFrame(tick);
  } else {
    root.classList.remove('yol'); setRecolor(false); auStop();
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
