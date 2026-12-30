/* ══════════════════════════════════════════════
   «ДОЛГАЯ НОЧЬ» (Йоль): удержи костёр до рассвета
   Подключается в хаб игр через window.SG_EXTRA (см. samhain-games.js)
   ══════════════════════════════════════════════ */
(function(){
'use strict';
window.SG_EXTRA = window.SG_EXTRA || [];
window.SG_EXTRA.push(function(A){

var rand = A.rand, lerp = A.lerp, clamp01 = A.clamp01, rrect = A.rrect, ell = A.ell, glow = A.glow, vibrate = A.vibrate;
var lsGet = A.lsGet, lsSet = A.lsSet, DPR = A.DPR, gameEl = A.gameEl, ctx = A.ctx, sizeCanvas = A.sizeCanvas, stage = A.stage, hint = A.hint;
var TAU = Math.PI * 2, DEFAULT_LV = 90;
function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function sm(t){ t = clamp01(t); return t * t * (3 - 2 * t); }
function dist(ax, ay, bx, by){ var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
function pick(list){ return list[Math.floor(Math.random() * list.length)]; }

/* ───────── ХАРАКТЕРИСТИКИ ВРАГОВ ───────── */
/* hp — сердечек, dmg — % костра за удар, spd — скорость (px/с на 430-px экране), pass — как проходит забор */
var MOBS = {
  spirit: {name:'Ледяной дух',    hp:1, dmg:14, spd:70,  size:26, pts:1,  pass:'fly',  desc:'Летит над забором. Одно касание. −14 костру.'},
  elf:    {name:'Домовой-эльф',   hp:2, dmg:20, spd:56,  size:34, pts:2,  pass:'stop', desc:'Ломает забор за 3 удара. −20 костру.'},
  big:    {name:'Большой эльф-дух', hp:3, dmg:26, spd:42, size:50, pts:3,  pass:'stop', desc:'Медленный, но бьёт больно. −26 костру.'},
  beetle: {name:'Ледяной жук',    hp:1, dmg:8,  spd:84,  size:20, pts:1,  pass:'stop', desc:'Мелкий и юркий. Лечит боссов. −8 костру.'},
  pup:    {name:'Ледяной щенок',  hp:2, dmg:18, spd:122, size:34, pts:2,  pass:'jump', desc:'Очень быстрый, перепрыгивает забор. −18 костру.'},
  monkey: {name:'Снежная обезьяна', hp:2, dmg:0, spd:52, size:40, pts:3,  pass:'stop', desc:'Кидает снежки в экран. Снежок стирается касанием.'},
  snow:   {name:'Снеговик-эльф',  hp:5, dmg:34, spd:30,  size:86, pts:25, pass:'stop', desc:'Босс. Лечится рядом с жуками. −34 костру.', boss:true},
  yeti:   {name:'Снежный человек', hp:9, dmg:36, spd:28, size:96, pts:40, pass:'stop', desc:'Босс. Забор — с одного удара, костёр — за три. −36 костру.', boss:true}
};

/* ───────── УРОВНИ (мир 1) ───────── */
var WORLD1 = [
  {id:'1-1', lanes:['L','R'],            fence:true, mobs:{spirit:3, elf:2},                                   speed:[1.00,1.16], logs:1, dens:1.0,  dur:70,  stoneDrop:0},
  {id:'1-2', lanes:['L','R'],            fence:true, mobs:{spirit:3, elf:2, big:1.4, beetle:1},                 speed:[1.14,1.32], logs:1, dens:1.1,  dur:85,  stoneDrop:1},
  {id:'1-3', lanes:['L','R','TR'],       fence:true, mobs:{spirit:3, elf:2, big:1.4, beetle:1, pup:1.4},       speed:[1.24,1.42], logs:2, dens:1.15, dur:100, stoneDrop:2},
  {id:'1-4', lanes:['L','R','TR'],       fence:true, mobs:{spirit:2, elf:2, big:1.3, beetle:1, pup:1.4, monkey:1.4}, speed:[1.34,1.56], logs:2, dens:1.2, dur:115, stoneDrop:2},
  {id:'1-5', lanes:['L','R','TR','TL'],  fence:true, mobs:{spirit:2, elf:2, big:1.3, beetle:1, pup:1.3, monkey:1}, speed:[1.44,1.7], logs:2, dens:1.25, dur:130, stoneDrop:1, boss:'yeti'}
];
var GIFT = {id:'🎁', lanes:['L','R','TR'], fence:true, mobs:{spirit:3, elf:2, big:1.3, beetle:0.8, pup:1.2}, speed:[1.0,1.5], logs:1, dens:1.1, dur:90, stoneDrop:1, boss:'snow', gift:true};
var PHASES = [
  {name:'СУМЕРКИ', at:0},
  {name:'ПОЛНОЧЬ', at:0.22},
  {name:'САМЫЙ ТЁМНЫЙ ЧАС', at:0.5},
  {name:'ПРЕДРАССВЕТЬЕ', at:0.78}
];
var MAX_MATERIAL = 6, LOG_HEAL = 7, FENCE_COST = 2, BEST_KEY = 'jv_night_best';
var MAX_IRON = 6, MAX_STONE = 4, IRON_COST = 2, STONE_COST = 2;
var IRON_DROP = 0.16, STONE_DROP_CHANCE = 0.04;   // осколки с домовых/больших эльфов; редкий камень с большого эльфа
var TIER_HITS = {wood:2, iron:4, stone:7};         // «прочность» яруса в суммарных очках урона до слома
var TIER_LABEL = {wood:'дерево', iron:'железо', stone:'камень'};

/* ───────── АРТ ───────── */
function heart(c, x, y, r, full){
  c.beginPath(); c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.6, y - r * 1.1, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); c.closePath();
  if(full){ c.fillStyle = '#ff5a5a'; c.fill(); c.strokeStyle = '#6e0f18'; }
  else { c.fillStyle = 'rgba(15,8,20,0.6)'; c.fill(); c.strokeStyle = 'rgba(255,120,120,0.55)'; }
  c.lineWidth = Math.max(0.8, r * 0.16); c.stroke();
}
function hearts(c, x, y, hp, max, s){
  var r = clamp(s * 0.075, 3.4, 6.2), gap = r * 2.5, x0 = x - (max - 1) * gap / 2;
  for(var i = 0; i < max; i++) heart(c, x0 + i * gap, y, r, i < hp);
}
function artSpirit(c, x, y, s, t){
  var w = s * 0.5, h = s * 0.62, bob = Math.sin(t * 5) * s * 0.05, wob = Math.sin(t * 7) * s * 0.06;
  glow(c, x, y + bob, s * 1.1, '140,220,255', 0.32);
  c.save(); c.translate(x, y + bob);
  var g = c.createRadialGradient(0, -h * 0.2, s * 0.05, 0, 0, s * 0.65);
  g.addColorStop(0, 'rgba(240,252,255,0.96)'); g.addColorStop(0.55, 'rgba(150,215,245,0.72)'); g.addColorStop(1, 'rgba(80,160,220,0.18)');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -h);
  c.bezierCurveTo(w * 1.05, -h * 0.9, w * 1.1, h * 0.1, w * 0.35, h * 0.55 + wob);
  c.quadraticCurveTo(w * 0.1, h * 0.85, 0, h * 0.62);
  c.quadraticCurveTo(-w * 0.1, h * 0.85, -w * 0.35, h * 0.55 - wob);
  c.bezierCurveTo(-w * 1.1, h * 0.1, -w * 1.05, -h * 0.9, 0, -h); c.fill();
  c.fillStyle = '#0b2a4a'; ell(c, -w * 0.32, -h * 0.15, s * 0.055, s * 0.075); c.fill(); ell(c, w * 0.32, -h * 0.15, s * 0.055, s * 0.075); c.fill();
  c.fillStyle = '#fff'; ell(c, -w * 0.3, -h * 0.19, s * 0.018, s * 0.022); c.fill(); ell(c, w * 0.34, -h * 0.19, s * 0.018, s * 0.022); c.fill();
  c.restore();
}
function artElf(c, x, y, s, t){
  var step = Math.sin(t * 9) * s * 0.035;
  glow(c, x, y, s * 0.9, '120,200,255', 0.14);
  c.save(); c.translate(x, y + step);
  var g = c.createLinearGradient(0, -s * 0.1, 0, s * 0.5); g.addColorStop(0, '#6bb3d8'); g.addColorStop(1, '#2a5f86');
  c.fillStyle = g; rrect(c, -s * 0.26, -s * 0.1, s * 0.52, s * 0.56, s * 0.18); c.fill();
  c.fillStyle = '#1d3b52'; ell(c, -s * 0.12, s * 0.48, s * 0.1, s * 0.05); c.fill(); ell(c, s * 0.12, s * 0.48, s * 0.1, s * 0.05); c.fill();
  c.fillStyle = '#f1dccb'; ell(c, 0, -s * 0.2, s * 0.2, s * 0.19); c.fill();
  c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(-s * 0.17, -s * 0.16); c.quadraticCurveTo(0, s * 0.3, s * 0.17, -s * 0.16); c.quadraticCurveTo(0, -s * 0.06, -s * 0.17, -s * 0.16); c.fill();
  c.fillStyle = '#3fb6b0'; c.beginPath(); c.moveTo(-s * 0.24, -s * 0.3);
  c.quadraticCurveTo(-s * 0.05, -s * 0.5, s * 0.1 + Math.sin(t * 4) * s * 0.03, -s * 0.74); c.quadraticCurveTo(s * 0.2, -s * 0.45, s * 0.24, -s * 0.3); c.closePath(); c.fill();
  c.fillStyle = '#e8f6ff'; ell(c, 0, -s * 0.3, s * 0.26, s * 0.05); c.fill();
  c.fillStyle = '#14202c'; ell(c, -s * 0.07, -s * 0.22, s * 0.025, s * 0.035); c.fill(); ell(c, s * 0.07, -s * 0.22, s * 0.025, s * 0.035); c.fill();
  c.restore();
}
function artBig(c, x, y, s, t){
  glow(c, x, y, s * 1.1, '150,225,255', 0.26);
  c.save(); c.translate(x, y + Math.sin(t * 3) * s * 0.03);
  var g = c.createLinearGradient(0, -s * 0.5, 0, s * 0.55); g.addColorStop(0, 'rgba(235,250,255,0.96)'); g.addColorStop(0.6, 'rgba(130,200,240,0.78)'); g.addColorStop(1, 'rgba(60,130,200,0.22)');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -s * 0.5);
  c.bezierCurveTo(s * 0.45, -s * 0.45, s * 0.5, s * 0.1, s * 0.3, s * 0.52); c.lineTo(s * 0.12, s * 0.4); c.lineTo(0, s * 0.56); c.lineTo(-s * 0.12, s * 0.4); c.lineTo(-s * 0.3, s * 0.52);
  c.bezierCurveTo(-s * 0.5, s * 0.1, -s * 0.45, -s * 0.45, 0, -s * 0.5); c.fill();
  c.strokeStyle = 'rgba(235,250,255,0.92)'; c.lineWidth = Math.max(1.5, s * 0.04); c.lineCap = 'round';
  [-1, 1].forEach(function(d){ c.beginPath(); c.moveTo(d * s * 0.12, -s * 0.48); c.lineTo(d * s * 0.28, -s * 0.72); c.moveTo(d * s * 0.2, -s * 0.6); c.lineTo(d * s * 0.4, -s * 0.62); c.moveTo(d * s * 0.28, -s * 0.72); c.lineTo(d * s * 0.3, -s * 0.9); c.stroke(); });
  c.fillStyle = '#0b2a4a'; ell(c, -s * 0.14, -s * 0.12, s * 0.06, s * 0.08); c.fill(); ell(c, s * 0.14, -s * 0.12, s * 0.06, s * 0.08); c.fill();
  c.fillStyle = '#bff'; ell(c, -s * 0.13, -s * 0.14, s * 0.02, s * 0.025); c.fill(); ell(c, s * 0.15, -s * 0.14, s * 0.02, s * 0.025); c.fill();
  c.restore();
}
function artBeetle(c, x, y, s, t){
  c.save(); c.translate(x, y);
  c.strokeStyle = '#9fd6ee'; c.lineWidth = Math.max(1, s * 0.07); c.lineCap = 'round';
  for(var i = -1; i <= 1; i++){ var w = Math.sin(t * 14 + i) * s * 0.08; c.beginPath(); c.moveTo(-s * 0.2, i * s * 0.14); c.lineTo(-s * 0.45, i * s * 0.22 + w); c.moveTo(s * 0.2, i * s * 0.14); c.lineTo(s * 0.45, i * s * 0.22 - w); c.stroke(); }
  var g = c.createLinearGradient(0, -s * 0.3, 0, s * 0.3); g.addColorStop(0, '#e6f9ff'); g.addColorStop(1, '#4a9ac8');
  c.fillStyle = g; ell(c, 0, 0, s * 0.3, s * 0.38); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s * 0.35); c.lineTo(0, s * 0.35); c.stroke();
  c.fillStyle = '#2a5f86'; ell(c, 0, -s * 0.38, s * 0.14, s * 0.1); c.fill();
  c.restore();
}
function artPup(c, x, y, s, t, dir){
  c.save(); c.translate(x, y); c.scale(dir < 0 ? -1 : 1, 1);
  var run = Math.sin(t * 16) * s * 0.1;
  c.fillStyle = '#a9c8de';
  [[-0.25, run], [-0.1, -run], [0.15, run], [0.3, -run]].forEach(function(l){ rrect(c, s * l[0] - s * 0.04, s * 0.1, s * 0.08, s * 0.28 + l[1] * 0.3, s * 0.03); c.fill(); });
  var g = c.createLinearGradient(0, -s * 0.25, 0, s * 0.2); g.addColorStop(0, '#eaf6ff'); g.addColorStop(1, '#8fb8d4');
  c.fillStyle = g; ell(c, 0, 0, s * 0.42, s * 0.24); c.fill();
  ell(c, s * 0.42, -s * 0.12, s * 0.2, s * 0.17); c.fill(); ell(c, s * 0.6, -s * 0.06, s * 0.12, s * 0.08); c.fill();
  c.beginPath(); c.moveTo(s * 0.34, -s * 0.25); c.lineTo(s * 0.38, -s * 0.45); c.lineTo(s * 0.5, -s * 0.27); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-s * 0.38, -s * 0.05); c.quadraticCurveTo(-s * 0.65, -s * 0.3, -s * 0.6, -s * 0.05 + Math.sin(t * 10) * s * 0.08); c.quadraticCurveTo(-s * 0.55, 0, -s * 0.38, s * 0.05); c.fill();
  glow(c, s * 0.46, -s * 0.16, s * 0.12, '120,230,255', 0.8);
  c.fillStyle = '#7fe8ff'; ell(c, s * 0.46, -s * 0.16, s * 0.04, s * 0.03); c.fill();
  c.restore();
}
function artMonkey(c, x, y, s, t, throwing){
  c.save(); c.translate(x, y);
  c.fillStyle = '#8a8f98'; ell(c, 0, s * 0.15, s * 0.28, s * 0.32); c.fill();
  c.fillStyle = '#b8bdc6'; ell(c, 0, s * 0.2, s * 0.18, s * 0.22); c.fill();
  c.fillStyle = '#8a8f98'; ell(c, 0, -s * 0.2, s * 0.24, s * 0.22); c.fill();
  c.fillStyle = '#e9a39a'; ell(c, 0, -s * 0.16, s * 0.16, s * 0.14); c.fill();
  c.fillStyle = '#161616'; ell(c, -s * 0.06, -s * 0.19, s * 0.025, s * 0.03); c.fill(); ell(c, s * 0.06, -s * 0.19, s * 0.025, s * 0.03); c.fill();
  c.fillStyle = '#7a2c2c'; rrect(c, -s * 0.27, -s * 0.46, s * 0.54, s * 0.2, s * 0.08); c.fill();
  c.fillStyle = '#e8f0f4'; rrect(c, -s * 0.3, -s * 0.34, s * 0.6, s * 0.08, s * 0.04); c.fill();
  c.fillStyle = '#7a2c2c'; rrect(c, -s * 0.33, -s * 0.34, s * 0.1, s * 0.22, s * 0.04); c.fill(); rrect(c, s * 0.23, -s * 0.34, s * 0.1, s * 0.22, s * 0.04); c.fill();
  var raise = throwing ? Math.sin(t * 12) * 0.12 : 0;
  c.strokeStyle = '#8a8f98'; c.lineWidth = s * 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * 0.2, s * 0.05); c.lineTo(s * 0.4, -s * 0.2 - raise * s); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 0.42, -s * 0.28 - raise * s, s * 0.11, 0, TAU); c.fill();
  c.restore();
}
function artSnowman(c, x, y, s, t, swing){
  c.save(); c.translate(x, y);
  glow(c, 0, 0, s * 0.9, '170,225,255', 0.18);
  var g = c.createRadialGradient(-s * 0.1, s * 0.1, s * 0.05, 0, s * 0.2, s * 0.45); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9d4e6');
  c.fillStyle = g; c.beginPath(); c.arc(0, s * 0.25, s * 0.34, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -s * 0.1, s * 0.26, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -s * 0.42, s * 0.2, 0, TAU); c.fill();
  c.fillStyle = '#222'; ell(c, 0, -s * 0.02, s * 0.03, s * 0.03); c.fill(); ell(c, 0, s * 0.1, s * 0.03, s * 0.03); c.fill(); ell(c, 0, s * 0.22, s * 0.03, s * 0.03); c.fill();
  c.fillStyle = '#111'; ell(c, -s * 0.075, -s * 0.45, s * 0.03, s * 0.035); c.fill(); ell(c, s * 0.075, -s * 0.45, s * 0.03, s * 0.035); c.fill();
  c.strokeStyle = '#111'; c.lineWidth = Math.max(1.2, s * 0.03); c.beginPath(); c.moveTo(-s * 0.13, -s * 0.54); c.lineTo(-s * 0.03, -s * 0.49); c.moveTo(s * 0.13, -s * 0.54); c.lineTo(s * 0.03, -s * 0.49); c.stroke();
  c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(0, -s * 0.41); c.lineTo(s * 0.22, -s * 0.37); c.lineTo(0, -s * 0.35); c.closePath(); c.fill();
  c.fillStyle = '#d62828'; c.beginPath(); c.moveTo(-s * 0.2, -s * 0.56); c.quadraticCurveTo(-s * 0.05, -s * 0.88, s * 0.2, -s * 0.94 + Math.sin(t * 5) * s * 0.02); c.quadraticCurveTo(s * 0.14, -s * 0.66, s * 0.2, -s * 0.56); c.closePath(); c.fill();
  c.fillStyle = '#fff'; ell(c, 0, -s * 0.56, s * 0.22, s * 0.05); c.fill();
  c.fillStyle = '#c9d2da'; c.beginPath(); c.arc(s * 0.2, -s * 0.94 + Math.sin(t * 5) * s * 0.02, s * 0.05, 0, TAU); c.fill();
  c.save(); c.translate(s * 0.3, -s * 0.05); c.rotate(-0.9 + swing); c.fillStyle = '#6b4423'; rrect(c, -s * 0.05, -s * 0.5, s * 0.1, s * 0.55, s * 0.04); c.fill();
  c.fillStyle = '#4a2e16'; rrect(c, -s * 0.12, -s * 0.64, s * 0.24, s * 0.26, s * 0.08); c.fill();
  c.fillStyle = '#c9d2da'; for(var i = -1; i <= 1; i++){ c.beginPath(); c.moveTo(s * 0.12, -s * 0.51 + i * s * 0.07); c.lineTo(s * 0.2, -s * 0.51 + i * s * 0.07 + s * 0.03); c.lineTo(s * 0.12, -s * 0.51 + i * s * 0.07 + s * 0.06); c.fill(); }
  c.restore(); c.restore();
}
function artYeti(c, x, y, s, t, swing){
  c.save(); c.translate(x, y);
  glow(c, 0, 0, s * 1, '190,230,255', 0.2);
  var g = c.createRadialGradient(0, -s * 0.1, s * 0.05, 0, s * 0.1, s * 0.6); g.addColorStop(0, '#fbfdff'); g.addColorStop(1, '#a9c3d6');
  c.fillStyle = g;
  ell(c, 0, s * 0.18, s * 0.34, s * 0.4); c.fill();
  c.strokeStyle = '#a9c3d6'; c.lineWidth = s * 0.16; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-s * 0.28, -s * 0.05); c.lineTo(-s * 0.4, s * 0.25 + Math.sin(t * 3) * s * 0.04); c.stroke();
  c.save(); c.translate(s * 0.28, -s * 0.05); c.rotate(swing * 0.8); c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 0.14, s * 0.3); c.stroke(); c.restore();
  c.fillStyle = g; ell(c, 0, -s * 0.28, s * 0.26, s * 0.24); c.fill();
  c.fillStyle = '#31506b'; ell(c, 0, -s * 0.25, s * 0.16, s * 0.14); c.fill();
  c.fillStyle = '#c8f4ff'; ell(c, -s * 0.06, -s * 0.28, s * 0.03, s * 0.025); c.fill(); ell(c, s * 0.06, -s * 0.28, s * 0.03, s * 0.025); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-s * 0.07, -s * 0.2); c.lineTo(-s * 0.04, -s * 0.12); c.lineTo(-s * 0.01, -s * 0.2); c.moveTo(s * 0.07, -s * 0.2); c.lineTo(s * 0.04, -s * 0.12); c.lineTo(s * 0.01, -s * 0.2); c.fill();
  c.strokeStyle = '#8fb0c8'; c.lineWidth = Math.max(1.2, s * 0.025);
  [-0.18, 0.18].forEach(function(d){ c.beginPath(); c.moveTo(d * s, -s * 0.42); c.lineTo(d * s * 1.5, -s * 0.62); c.stroke(); });
  c.restore();
}
function artFire(c, x, y, s, e, t){
  glow(c, x, y - s * 0.1, s * (1.5 + e * 1.1), '255,120,60', 0.14 + 0.28 * e);
  c.save(); c.translate(x, y + s * 0.26); c.fillStyle = '#4a2e16';
  [-0.35, 0.35].forEach(function(a){ c.save(); c.rotate(a); rrect(c, -s * 0.5, -s * 0.07, s, s * 0.14, s * 0.07); c.fill(); c.restore(); });
  c.fillStyle = '#e9f4fb'; ell(c, 0, s * 0.12, s * 0.55, s * 0.07); c.fill(); c.restore();
  var n = 5;
  for(var i = 0; i < n; i++){
    var k = (i / (n - 1)) * 2 - 1, fh = s * (0.5 + 0.6 * e) * (1 - Math.abs(k) * 0.45) * (0.85 + 0.15 * Math.sin(t * 9 + i * 1.7)), fx = x + k * s * 0.2 * (0.7 + e * 0.5);
    var gr = c.createLinearGradient(0, y + s * 0.2, 0, y + s * 0.2 - fh);
    gr.addColorStop(0, 'rgba(255,60,40,0.95)'); gr.addColorStop(0.5, 'rgba(255,140,60,0.9)'); gr.addColorStop(1, 'rgba(255,225,190,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(fx - s * 0.12, y + s * 0.2);
    c.quadraticCurveTo(fx - s * 0.1, y + s * 0.2 - fh * 0.55, fx + Math.sin(t * 6 + i) * s * 0.05, y + s * 0.2 - fh);
    c.quadraticCurveTo(fx + s * 0.1, y + s * 0.2 - fh * 0.55, fx + s * 0.12, y + s * 0.2); c.fill();
  }
  glow(c, x, y + s * 0.05, s * 0.35, '255,240,210', 0.18 + 0.4 * e);
}
function artLog(c, x, y, w, h){
  var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#a77846'); g.addColorStop(1, '#4d2f17');
  c.fillStyle = g; rrect(c, x, y, w, h, h * 0.4); c.fill();
  c.fillStyle = '#d2a56c'; ell(c, x + w * 0.9, y + h / 2, h * 0.32, h * 0.42); c.fill();
  c.strokeStyle = '#6b4423'; c.lineWidth = 1; ell(c, x + w * 0.9, y + h / 2, h * 0.17, h * 0.23); c.stroke();
  c.strokeStyle = 'rgba(30,15,5,0.5)'; c.beginPath(); c.moveTo(x + w * 0.15, y + h * 0.35); c.lineTo(x + w * 0.7, y + h * 0.35); c.moveTo(x + w * 0.2, y + h * 0.68); c.lineTo(x + w * 0.6, y + h * 0.68); c.stroke();
}
function artSpruce(c, x, base, h, w, col){
  c.fillStyle = col; var tiers = 5;
  for(var i = 0; i < tiers; i++){
    var ty = base - h + (h * 0.88) * (i / tiers), by = base - h + (h * 0.88) * ((i + 1.4) / tiers), hw = w * (0.3 + 0.7 * ((i + 1) / tiers)) / 2;
    c.beginPath(); c.moveTo(x, ty); c.lineTo(x + hw, by); c.lineTo(x - hw, by); c.closePath(); c.fill();
  }
  c.fillRect(x - w * 0.04, base - h * 0.14, w * 0.08, h * 0.14);
}
function drawBadge(c, type, x, y, s, t){
  if(type === 'spirit') artSpirit(c, x, y, s, t);
  else if(type === 'elf') artElf(c, x, y, s, t);
  else if(type === 'big') artBig(c, x, y, s, t);
  else if(type === 'beetle') artBeetle(c, x, y, s, t);
  else if(type === 'pup') artPup(c, x, y, s, t, 1);
  else if(type === 'monkey') artMonkey(c, x, y, s, t, true);
  else if(type === 'snow') artSnowman(c, x, y, s, t, 0);
  else if(type === 'yeti') artYeti(c, x, y, s, t, 0);
}
function sprite(type, size){
  var cv = document.createElement('canvas'), px = Math.round(size * DPR);
  cv.width = px; cv.height = px; var c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  var k = (type === 'snow' || type === 'yeti') ? 0.62 : (type === 'big' ? 0.95 : 1.15);
  drawBadge(c, type, size * 0.5, size * 0.56, size * k * 0.8, 1.2);
  return cv.toDataURL();
}

/* ───────── ИГРА ───────── */
var Night = {
  id:'night', title:'Долгая ночь', noPromo:false, winTitle:'Рассвет!',
  rules:'<div class="sg-goal">Продержись <b>90 секунд</b> до рассвета</div>' +
    '<div style="font-size:12px;line-height:1.6">Ледяные духи ползут к Йольскому костру. <b>Касанием</b> прогоняй их. <b>Поленья</b> сами подкидывают огня, как только их подберёшь, и копятся в запасе (счётчик у паузы). Наверху — отдельная панель стройки: два полена — один кол частокола.<br><b>Подарочный</b>: одна ночь, победа даёт промокод.<br><b>Прохождение</b>: уровни 1-1…1-5, каждый быстрее и хитрее.</div>',
  mode:'gift', ready:false,

  startButtons:function(){
    var self = this;
    return [
      {label:'🎁 Подарочный · 90 с', fn:function(){ self.mode = 'gift'; self.ready = false; A.startGame(); }},
      {label:'⚔ Прохождение', fn:function(){ self.mode = 'story'; self.ready = false; A.startGame(); }},
      {label:'? Как играть', ghost:true, fn:function(){ self.showHelp(true); }},
      {label:'К играм', ghost:true, fn:A.closeGame}
    ];
  },
  endButtons:function(win){
    var self = this;
    if(this.mode === 'story' && win) return [{label:'В главное меню', fn:A.closeGame}, {label:'↻ С начала', ghost:true, fn:function(){ self.mode = 'story'; self.ready = false; A.startGame(); }}];
    return [{label:'↻ Ещё раз', fn:function(){ self.ready = false; A.startGame(); }}, {label:'В главное меню', ghost:true, fn:A.closeGame}];
  },
  winText:function(){
    var b = this.best(), rec = this.points > b; if(rec) lsSet(BEST_KEY, String(this.points));
    return (this.mode === 'story' ? 'Мир 1 пройден: все пять ночей позади.<br>' : 'Ты дожил до рассвета.<br>') +
      'Заработано: <b>' + this.points + ' <span class="sg-jc">JC</span></b>' + (rec ? ' — новый рекорд!' : ' · рекорд ' + b + ' <span class="sg-jc">JC</span>');
  },
  loseText:function(){
    return 'Костёр погас' + (this.mode === 'story' ? ' на уровне <b>' + this.cfg.id + '</b>' : '') + '.<br>Заработано: <b>' + this.points + ' <span class="sg-jc">JC</span></b>';
  },
  best:function(){ return parseInt(lsGet(BEST_KEY) || '0', 10) || 0; },

  /* ── размеры и геометрия ── */
  setup:function(){
    gameEl.classList.add('sg-immersive'); gameEl.classList.add('sg-nohud');
    var r = stage.getBoundingClientRect(), W = Math.floor(r.width), H = Math.floor(r.height);
    if(W < 50 || H < 50){ W = window.innerWidth; H = window.innerHeight; }
    this.w = W; this.h = H; this.S = clamp(Math.min(W, H) / 430, 0.8, 1.6);
    sizeCanvas(W, H);
    var S = this.S;
    this.orbR = clamp(Math.min(W * 0.1, H * 0.065), 28, 56) * (W > 700 ? 1.1 : 1.15);
    var bbH = 38 * S, pillH = 34 * S, pauseD = Math.min(46 * S, this.orbR * 1.15), rowGap = 8 * S;
    var centerH = bbH + rowGap + Math.max(pillH, pauseD);
    this.hudH = Math.round(Math.max(this.orbR * 2 + 16 * S, centerH + 22 * S));
    this.fh = H - this.hudH;
    this.fx = W / 2; this.fy = this.fh * 0.6;
    var fx = this.fx, fy = this.fy;
    this.lanes = {
      L:{sx:-50, sy:fy + 16 * S, ax:fx - 52 * S, ay:fy + 18 * S},
      R:{sx:W + 50, sy:fy + 16 * S, ax:fx + 52 * S, ay:fy + 18 * S},
      TR:{sx:W + 50, sy:-40, ax:fx + 42 * S, ay:fy - 26 * S},
      TL:{sx:-50, sy:-40, ax:fx - 42 * S, ay:fy - 26 * S}
    };
    for(var k in this.lanes){
      var l = this.lanes[k], dx = l.ax - l.sx, dy = l.ay - l.sy; l.len = Math.sqrt(dx * dx + dy * dy); l.ux = dx / l.len; l.uy = dy / l.len; l.ang = Math.atan2(dy, dx);
      l.fp = 1 - Math.min(0.5, (112 / 2.5) * S / l.len);  // доля пути, на которой стоит забор (ближе к костру)
      l.fxp = l.sx + dx * l.fp; l.fyp = l.sy + dy * l.fp;
    }
    // статичный слой: лес
    var cv = document.createElement('canvas'); cv.width = Math.round(W * DPR); cv.height = Math.round(this.fh * DPR);
    var c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var gy = this.fy + 24 * S, rnd = A.seeded(11);
    for(var i = 0; i < 22; i++){
      var hx = rnd() * W, hh = (60 + rnd() * 90) * S * (0.7 + rnd() * 0.6), ww = hh * 0.5;
      artSpruce(c, hx, gy - 4 * S + rnd() * 14 * S, hh, ww, 'rgba(4,10,24,' + (0.78 + rnd() * 0.2) + ')');
    }
    this.trees = cv;
    this.stars = []; var sr = A.seeded(5); for(var j = 0; j < 90; j++) this.stars.push({x:sr() * W, y:sr() * this.fy * 0.8, r:0.5 + sr() * 1.3, tw:sr() * 6});
    if(!this.flakes){ this.flakes = []; for(var f = 0; f < 70; f++) this.flakes.push({x:Math.random(), y:Math.random(), r:0.6 + Math.random() * 1.8, v:0.03 + Math.random() * 0.06, ph:Math.random() * 6}); }
    hint.textContent = '';
    if(!this.ready) this.reset();
  },

  /* ── старт ── */
  reset:function(){
    this.ready = true; this.t = 0; this.time = 0; this.tAnim = 0;
    this.points = 0; this.noPromo = (this.mode === 'story');
    // в режиме «Прохождение» это один набег через все ночи: запас и готовая защита копятся и переходят с уровня на уровень
    this.levelIdx = 0; this.material = 0; this.iron = 0; this.stone = 0; this.tile = 0; this.fences = {};
    this.initLevel();
  },
  initLevel:function(){
    this.cfg = this.mode === 'gift' ? GIFT : WORLD1[this.levelIdx];
    this.lv = this.cfg.dur || DEFAULT_LV;
    this.time = 0; this.phase = -1; this.energy = 100; this.regenDebuff = 0;
    this.enemies = []; this.logs = []; this.drops = []; this.fx_ = []; this.pops = []; this.splats = []; this.placeFx = [];
    if(!this.fences) this.fences = {};
    for(var k in this.lanes) if(!this.fences[k]) this.fences[k] = {segs:[]};
    this.stoneThisNight = 0;
    this.spawnT = 1.4; this.logT = 3.2; this.lastLane = ''; this.shake = 0; this.flash = 0; this.bossDone = false; this.stormT = 0;
    this.banners = []; this.state = 'intro'; this.introT = 0; this.cleared = false;
    this.intro = this.mode === 'story' ? [{s:'УРОВЕНЬ ' + this.cfg.id, d:1.5}, {s:'ПРИГОТОВИЛИСЬ', d:1.1}, {s:'ПОЕХАЛИ!', d:0.9}] : [{s:'ПРИГОТОВИЛИСЬ', d:1.3}, {s:'ПОЕХАЛИ!', d:0.9}];
    this.introI = 0; this.introT = 0;
  },
  nextLevel:function(){ this.levelIdx++; this.initLevel(); },

  /* ── ход игры ── */
  speedK:function(){ var p = clamp01(this.time / this.lv); return lerp(this.cfg.speed[0], this.cfg.speed[1], p); },
  banner:function(text, sub, dur){ this.banners.push({s:text, sub:sub || '', life:dur || 2.4, max:dur || 2.4}); },
  addPop:function(x, y, s, col){ this.pops.push({x:x, y:y, s:s, c:col || '#fff', life:0.9}); },
  update:function(dt){
    this.tAnim += dt;
    var i, e;
    for(i = this.banners.length - 1; i >= 0; i--){ this.banners[i].life -= dt; if(this.banners[i].life <= 0) this.banners.splice(i, 1); }
    for(i = this.pops.length - 1; i >= 0; i--){ var pp = this.pops[i]; pp.life -= dt; pp.y -= dt * 28 * this.S; if(pp.life <= 0) this.pops.splice(i, 1); }
    A.stepParticles(this.fx_, dt, 260 * this.S);
    this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt * 2);
    for(i = this.flakes.length - 1; i >= 0; i--){ var f = this.flakes[i]; f.y += f.v * dt; f.ph += dt; if(f.y > 1){ f.y = 0; f.x = Math.random(); } }

    if(this.state === 'intro'){
      this.introT += dt; var cur = this.intro[this.introI];
      if(this.introT >= cur.d){ this.introT = 0; this.introI++; if(this.introI >= this.intro.length){ this.state = 'play'; } }
      return;
    }
    if(this.state === 'clear'){
      this.introT += dt;
      if(this.enemies.length) this.enemies.length = 0;
      if(this.introT > 2.6 && !this.cleared){
        this.cleared = true;
        if(this.mode === 'story' && this.levelIdx < WORLD1.length - 1){
          var self = this;
          A.stopLoop();
          A.showOv('Уровень ' + this.cfg.id + ' пройден', 'Заработано: <b>' + this.points + ' <span class="sg-jc">JC</span></b><br>Костёр горит на ' + Math.round(this.energy) + ' из 100.',
            [{label:'▶ Дальше: уровень ' + WORLD1[this.levelIdx + 1].id, fn:function(){ self.nextLevel(); A.resumeGame(); }}, {label:'В главное меню', ghost:true, fn:A.closeGame}]);
        } else A.endGame(true);
      }
      return;
    }

    // ── игра идёт ──
    this.time += dt;
    for(i = this.splats.length - 1; i >= 0; i--){ this.splats[i].life -= dt; if(this.splats[i].life <= 0) this.splats.splice(i, 1); }
    var prog = this.time / this.lv, ph = 0;
    for(i = 0; i < PHASES.length; i++) if(prog >= PHASES[i].at) ph = i;
    if(ph !== this.phase){
      this.phase = ph; this.banner(PHASES[ph].name, this.cfg.id === '🎁' ? '' : 'уровень ' + this.cfg.id, 2.6); if(ph > 0) this.waveBurst(ph);
      if(ph === 1 && this.cfg.id !== '1-1' && this.stoneThisNight < 2){
        this.stoneThisNight++; this.stone = Math.min(MAX_STONE, this.stone + 1);
        this.addPop(this.fx, this.fy - 80 * this.S, '+ рунный камень', '#bfe9ff'); vibrate([20, 20, 20]);
      }
    }
    var sk = this.speedK(), S = this.S, cfg = this.cfg;

    // спавн врагов
    this.spawnT -= dt;
    if(this.spawnT <= 0){
      this.spawnOne();
      this.spawnT = lerp(1.9, 0.82, prog) / cfg.dens * rand(0.8, 1.2) / (ph === 3 ? 1.1 : 1);
    }
    // босс
    if(cfg.boss && !this.bossDone && prog >= (cfg.gift ? 0.78 : 0.5)){ this.bossDone = true; this.spawnType(cfg.boss, pick(cfg.lanes.filter(function(l){ return l !== 'TR' && l !== 'TL'; }))); this.banner('БОСС', MOBS[cfg.boss].name, 2.6); vibrate(50); }
    // поленья
    this.logT -= dt;
    if(this.logT <= 0){
      var cnt = cfg.logs === 2 ? (Math.random() < 0.55 ? 2 : 1) : 1;
      for(i = 0; i < cnt; i++) this.logs.push({x:rand(0.12, 0.88) * this.w, y:this.fy + rand(40, Math.max(60, this.fh - this.fy - 20)) , life:6.5});
      this.logT = rand(5.5, 8) / (cfg.logs === 2 ? 1.2 : 1);
    }
    for(i = this.logs.length - 1; i >= 0; i--){ this.logs[i].life -= dt; if(this.logs[i].life <= 0) this.logs.splice(i, 1); }
    for(i = this.drops.length - 1; i >= 0; i--){ this.drops[i].life -= dt; if(this.drops[i].life <= 0) this.drops.splice(i, 1); }
    if(this.placeFx) for(i = this.placeFx.length - 1; i >= 0; i--){ this.placeFx[i].life -= dt; if(this.placeFx[i].life <= 0) this.placeFx.splice(i, 1); }

    // метель (руна Хагаз)
    if(this.stormT > 0){ this.stormT -= dt; if(this.stormT <= 0) this.regenDebuff = 12; }
    this.regenDebuff = Math.max(0, this.regenDebuff - dt);

    // враги
    var attacking = 0;
    for(i = this.enemies.length - 1; i >= 0; i--){
      e = this.enemies[i]; var M = MOBS[e.type], L = this.lanes[e.lane];
      e.age += dt; e.flash = Math.max(0, e.flash - dt * 4);
      var spd = M.spd * S * sk * e.sp;
      if(e.state === 'walk'){
        var stopP = 1, fence = this.fences[e.lane];
        if(M.pass === 'stop' && fence.segs.length > 0) stopP = L.fp - (M.boss ? 0.045 : 0.03);
        if(e.type === 'monkey') stopP = Math.min(stopP, 0.64);
        var np = e.p + spd * dt / L.len;
        if(np >= stopP){
          e.p = stopP;
          if(e.type === 'monkey') e.state = 'throw'; else if(stopP < 1) e.state = 'fence'; else e.state = 'attack';
          e.atk = 0.55;
        } else e.p = np;
      } else if(e.state === 'attack' || e.state === 'fence' || e.state === 'throw'){
        var fnc = this.fences[e.lane];
        if(e.state === 'fence' && fnc.segs.length <= 0){ e.state = 'walk'; continue; }
        e.atk -= dt;
        if(e.state === 'attack') attacking++;
        if(e.atk <= 0){
          if(e.state === 'attack'){
            this.energy -= M.dmg; this.shake = 0.18; this.flash = 0.5; this.addPop(this.fx + rand(-20, 20), this.fy - 40 * S, '-' + M.dmg, '#ff8a8a'); vibrate(15);
            A.burst(this.fx_, this.fx, this.fy, '255,140,70', 6, 120 * S);
            e.atk = M.boss ? 1.4 : 1.1; e.swing = 1;
            if(this.energy <= 0){ this.energy = 0; return A.endGame(false); }
          } else if(e.state === 'fence'){
            var seg0 = fnc.segs[0], segDmg = e.type === 'yeti' ? 99 : (M.boss ? 3 : 1);
            seg0.hp -= segDmg; e.atk = 0.9; e.swing = 1; this.shake = 0.1;
            A.burst(this.fx_, L.fxp, L.fyp, seg0.tier === 'stone' ? '200,210,220' : (seg0.tier === 'iron' ? '180,200,220' : '150,95,50'), 5, 90 * S);
            if(seg0.hp <= 0){ this.addPop(L.fxp, L.fyp - 30 * S, (seg0.tier === 'stone' ? 'камень разбит' : seg0.tier === 'iron' ? 'железо смято' : 'частокол сломан'), '#ffd0a0'); fnc.segs.shift(); }
          } else if(e.state === 'throw'){
            e.atk = 3.2; e.swing = 1; this.throwSnow(e);
          }
        }
        if(e.swing) e.swing = Math.max(0, e.swing - dt * 4);
      }
      // лечение боссов рядом с жуками
      if(M.boss){
        e.regenT -= dt;
        if(e.regenT <= 0){
          e.regenT = 2.6; var near = false, bx = this.posX(e), by = this.posY(e);
          for(var q = 0; q < this.enemies.length; q++){ var o = this.enemies[q]; if(o.type === 'beetle' && dist(bx, by, this.posX(o), this.posY(o)) < 95 * S){ near = true; break; } }
          if(near && e.hp < M.hp){ e.hp++; this.addPop(bx, by - 60 * S, '+♥', '#ff9a9a'); }
        }
      }
    }
    // восстановление костра
    if(!attacking) this.energy = Math.min(100, this.energy + dt * (this.regenDebuff > 0 ? 0.15 : 0.7));
    // рассвет
    if(this.time >= this.lv){ this.state = 'clear'; this.introT = 0; this.cleared = false; this.banner(this.mode === 'story' ? 'УРОВЕНЬ ' + this.cfg.id + ' ПРОЙДЕН' : 'РАССВЕТ!', '', 2.6); vibrate([40, 30, 40]); }
  },

  /* ── враги ── */
  posX:function(e){ var L = this.lanes[e.lane]; return L.sx + (L.ax - L.sx) * e.p - L.uy * e.off * (1 - e.p); },
  posY:function(e){ var L = this.lanes[e.lane]; return L.sy + (L.ay - L.sy) * e.p + L.ux * e.off * (1 - e.p); },
  spawnType:function(type, lane){
    var M = MOBS[type];
    this.enemies.push({type:type, lane:lane, p:0, hp:M.hp, max:M.hp, state:'walk', age:0, flash:0, atk:0, swing:0, regenT:2.6, off:rand(-10, 10) * this.S, sp:rand(0.92, 1.08)});
  },
  spawnOne:function(){
    var cfg = this.cfg, prog = this.time / this.lv, lanes = cfg.lanes;
    var avail = lanes.slice();
    if(cfg.gift && prog < 0.3) avail = avail.filter(function(l){ return l === 'L' || l === 'R'; });
    // уже к концу этой ночи даём предвкусить новую сторону, даже если по уровню её ещё нет
    var tease = (avail.length === 2 && prog > 0.68 && avail.indexOf('TR') < 0);
    var lane;
    if(tease && Math.random() < 0.3) lane = 'TR';
    else { lane = pick(avail); if(lane === this.lastLane && avail.length > 1 && Math.random() < 0.6) lane = pick(avail); }
    this.lastLane = lane;
    var bag = [], total = 0, ph = this.phase;
    for(var t in cfg.mobs){
      var w = cfg.mobs[t];
      if(cfg.gift){ if((t === 'big' || t === 'pup') && prog < 0.3) w = 0; if(t === 'beetle' && prog < 0.5) w = 0; }
      if(ph === 0 && (t === 'big' || t === 'pup' || t === 'monkey')) w *= 0.4;
      if(ph === 1 && t === 'pup') w *= 1.5; if(ph === 2 && t === 'big') w *= 1.6; if(ph === 3 && t === 'beetle') w *= 1.4;
      if(w > 0){ bag.push([t, w]); total += w; }
    }
    var r = Math.random() * total, type = bag[0][0];
    for(var i = 0; i < bag.length; i++){ r -= bag[i][1]; if(r <= 0){ type = bag[i][0]; break; } }
    this.spawnType(type, lane);
  },
  waveBurst:function(ph){
    var cfg = this.cfg, lanes = cfg.lanes, self = this, n = 3, type = 'spirit';
    if(ph === 1) type = cfg.mobs.pup ? 'pup' : 'elf';
    else if(ph === 2) type = cfg.mobs.big ? 'big' : 'elf';
    else if(ph === 3) type = cfg.mobs.beetle ? 'beetle' : 'spirit';
    for(var i = 0; i < n; i++) (function(i){ setTimeout(function(){ if(self.state === 'play') self.spawnType(type, lanes[i % lanes.length]); }, i * 380); })(i);
  },
  throwSnow:function(e){
    var x = rand(0.15, 0.85) * this.w, y = rand(0.12, 0.8) * this.fh, r = (46 + rand(0, 30)) * this.S;
    this.splats.push({x:x, y:y, r:r, life:3.4, max:3.4}); this.shake = 0.25; vibrate(20);
  },
  killEnemy:function(e){
    var M = MOBS[e.type], x = this.posX(e), y = this.posY(e), i = this.enemies.indexOf(e);
    if(i >= 0) this.enemies.splice(i, 1);
    this.points += M.pts; A.burst(this.fx_, x, y, e.type === 'snow' || e.type === 'yeti' ? '240,250,255' : '170,230,255', M.boss ? 26 : 10, (M.boss ? 190 : 130) * this.S);
    this.addPop(x, y - 20 * this.S, '+' + M.pts, '#bff'); vibrate(M.boss ? [30, 20, 30] : 8);
    // дроп на стройку
    if(M.boss && this.cfg.fence){
      if(this.cfg.id === '1-5'){ this.tile = (this.tile || 0) + 1; this.drops.push({x:x, y:y, life:7, kind:'tile'}); }
      else if(this.stoneThisNight < 2){ this.stoneThisNight++; this.drops.push({x:x, y:y, life:7, kind:'stone'}); }
    } else if((e.type === 'elf' || e.type === 'big') && Math.random() < IRON_DROP){
      this.drops.push({x:x, y:y, life:6, kind:'iron'});
    } else if(e.type === 'big' && this.stoneThisNight < 2 && Math.random() < STONE_DROP_CHANCE){
      this.stoneThisNight++; this.drops.push({x:x, y:y, life:6, kind:'stone'});
    }
  },

  /* ── касания ── */
  buildGeom:function(){
    if(!this.cfg.fence) return null;
    var HG = this.hudGeom(), S = this.S, lanes = this.cfg.lanes, n = lanes.length;
    var bw = Math.min(92 * S, (this.w - 28 * S) / n - 8 * S), bh = HG.bbH, gap = 8 * S;
    var total = n * bw + (n - 1) * gap, x0 = this.w / 2 - total / 2;
    var items = lanes.map(function(k, i){ return {k:k, x:x0 + i * (bw + gap) + bw / 2, y:HG.buildY, w:bw, h:bh}; });
    return {items:items, h:bh};
  },
  drawBuildBar:function(c, t){
    var G = this.buildGeom(); if(!G) return; var S = this.S, icons = {L:'\u2190',R:'\u2192',TR:'\u2197',TL:'\u2196'};
    var ACT_WORD = {build:'ПОЛЕНО', iron:'ЖЕЛЕЗО', stone:'КАМЕНЬ'};
    var ACT_COL = {build:'#ffd9a0', iron:'#cfe3f2', stone:'#bfe9ff'};
    for(var i = 0; i < G.items.length; i++){
      var it = G.items[i], act = this.nextAction(it.k), ready = act.type !== 'max' && act.have >= act.cost;
      c.fillStyle = 'rgba(8,18,36,0.86)'; rrect(c, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 10 * S); c.fill();
      c.strokeStyle = act.type === 'max' ? 'rgba(170,230,255,0.6)' : (ready ? 'rgba(255,205,145,' + (0.65 + 0.3 * Math.sin(t * 7)) + ')' : 'rgba(150,200,230,0.3)');
      c.lineWidth = ready ? 2.2 : 1.2; c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if(act.type === 'max'){
        c.font = Math.round(it.h * 0.3) + "px 'VT323', monospace"; c.fillStyle = 'rgba(210,230,245,0.7)'; c.fillText(icons[it.k], it.x, it.y - it.h * 0.24);
        c.font = Math.round(it.h * 0.38) + "px 'VT323', monospace"; c.fillStyle = '#bfe9ff'; c.fillText('ГОТОВО', it.x, it.y + it.h * 0.2);
      } else {
        c.font = Math.round(it.h * 0.28) + "px 'VT323', monospace"; c.fillStyle = 'rgba(210,230,245,0.7)'; c.fillText(icons[it.k] + '  ' + ACT_WORD[act.type], it.x, it.y - it.h * 0.24);
        c.font = Math.round(it.h * 0.42) + "px 'VT323', monospace"; c.fillStyle = ready ? ACT_COL[act.type] : '#9fb8c8'; c.fillText(act.have + ' / ' + act.cost, it.x, it.y + it.h * 0.2);
      }
    }
  },
  hudGeom:function(){
    var w = this.w, h = this.h, r = this.orbR, S = this.S;
    var bbH = 38 * S, pillH = 34 * S, pauseD = Math.min(46 * S, r * 1.15), rowGap = 8 * S;
    var centerH = bbH + rowGap + Math.max(pillH, pauseD);
    var midY = this.fh + this.hudH / 2, buildY = midY - centerH / 2 + bbH / 2, cy = midY + centerH / 2 - Math.max(pillH, pauseD) / 2;
    var pillW = Math.min(150 * S, w * 0.36), gap = 10 * S, totalRow = pillW + gap + pauseD, x0 = w / 2 - totalRow / 2;
    return {r:r, orbY:midY, fireX:r + 8 * S, timeX:w - r - 8 * S, buildY:buildY, bbH:bbH,
      pillX:x0 + pillW / 2, pillW:pillW, pillH:pillH, cy:cy,
      pauseX:x0 + pillW + gap + pauseD / 2, pauseD:pauseD, help:{x:w - 26 * S, y:26 * S, r:17 * S}};
  },
  tap:function(x, y){
    var G = this.hudGeom(), S = this.S, i, e;
    if(dist(x, y, G.pauseX, G.cy) < G.pauseD / 2 + 4 * S){ A.pauseGame(); return; }
    if(dist(x, y, G.help.x, G.help.y) < G.help.r + 8){ this.showHelp(false); return; }
    if(this.state !== 'play') return;
    // стройка: отдельная панель внизу экрана, между шарами — проверяем до ограничения игрового поля
    var BG = this.buildGeom();
    if(BG){
      for(var bi = 0; bi < BG.items.length; bi++){
        var bit = BG.items[bi];
        if(Math.abs(x - bit.x) < bit.w / 2 && Math.abs(y - bit.y) < bit.h / 2){ this.buildFence(bit.k); return; }
      }
    }
    if(y > this.fh) return;
    // снежки на экране — стираем
    for(i = this.splats.length - 1; i >= 0; i--){ var sp = this.splats[i]; if(dist(x, y, sp.x, sp.y) < sp.r){ this.splats.splice(i, 1); A.burst(this.fx_, x, y, '240,250,255', 8, 100 * S); return; } }
    // собрать полено: сразу лечит костёр и уходит в запас на стройку
    for(i = this.logs.length - 1; i >= 0; i--){
      var lg = this.logs[i];
      if(dist(x, y, lg.x, lg.y) < 36 * S){ this.logs.splice(i, 1); this.pickLog(lg.x, lg.y); return; }
    }
    // подобрать дроп (железо / рунный камень / черепица)
    for(i = this.drops.length - 1; i >= 0; i--){
      var dr = this.drops[i];
      if(dist(x, y, dr.x, dr.y) < 36 * S){
        this.drops.splice(i, 1);
        if(dr.kind === 'iron'){ this.iron = Math.min(MAX_IRON, this.iron + 1); this.addPop(dr.x, dr.y - 18 * S, '+ осколок', '#cfe3f2'); }
        else if(dr.kind === 'stone'){ this.stone = Math.min(MAX_STONE, this.stone + 1); this.addPop(dr.x, dr.y - 18 * S, '+ рунный камень', '#bfe9ff'); }
        else { this.tile = (this.tile || 0) + 1; this.addPop(dr.x, dr.y - 18 * S, '+ черепица', '#ffe9c6'); }
        vibrate(10); A.burst(this.fx_, dr.x, dr.y, '210,230,245', 8, 110 * S); return;
      }
    }
    // удар по врагу
    var best = null, bd = 1e9;
    for(i = 0; i < this.enemies.length; i++){
      e = this.enemies[i]; var M = MOBS[e.type], ex = this.posX(e), ey = this.posY(e), d = dist(x, y, ex, ey - M.size * this.S * 0.1);
      if(d < M.size * S * 0.62 + 16 * S && d < bd){ bd = d; best = e; }
    }
    if(best){
      best.hp--; best.flash = 1; var bx = this.posX(best), by = this.posY(best);
      A.burst(this.fx_, x, y, '190,235,255', 6, 120 * S);
      if(best.hp <= 0) this.killEnemy(best);
    } else {
      this.addPop(x, y, '·', 'rgba(190,230,255,.6)');
    }
  },
  pickLog:function(x, y){
    var heal = Math.min(LOG_HEAL, 100 - this.energy);
    this.energy = Math.min(100, this.energy + LOG_HEAL);
    if(this.material < MAX_MATERIAL) this.material++;
    this.addPop(x, y - 18 * this.S, heal > 0 ? '+' + heal : 'запас +1', '#ffb870'); vibrate(8);
    A.burst(this.fx_, x, y, '255,180,110', 8, 110 * this.S);
  },
  nextAction:function(k){
    var segs = this.fences[k].segs;
    if(segs.length < 3) return {type:'build', cost:FENCE_COST, have:this.material};
    for(var i = 0; i < segs.length; i++){
      if(segs[i].tier === 'wood') return {type:'iron', cost:IRON_COST, have:this.iron, idx:i};
      if(segs[i].tier === 'iron') return {type:'stone', cost:STONE_COST, have:this.stone, idx:i};
    }
    return {type:'max'};
  },
  buildFence:function(k){
    var act = this.nextAction(k), L = this.lanes[k];
    if(act.type === 'max'){ this.addPop(L.fxp, L.fyp - 30 * this.S, 'максимум', '#bfe9ff'); return; }
    if(act.have < act.cost) return;
    if(act.type === 'build'){ this.material -= FENCE_COST; this.fences[k].segs.push({tier:'wood', hp:TIER_HITS.wood, max:TIER_HITS.wood}); }
    else if(act.type === 'iron'){ this.iron -= IRON_COST; var s1 = this.fences[k].segs[act.idx]; s1.tier = 'iron'; s1.hp = TIER_HITS.iron; s1.max = TIER_HITS.iron; }
    else { this.stone -= STONE_COST; var s2 = this.fences[k].segs[act.idx]; s2.tier = 'stone'; s2.hp = TIER_HITS.stone; s2.max = TIER_HITS.stone; }
    A.burst(this.fx_, L.fxp, L.fyp, act.type === 'stone' ? '200,210,220' : (act.type === 'iron' ? '180,200,220' : '190,140,90'), 10, 100 * this.S); vibrate(12);
    this.placeFx = this.placeFx || []; this.placeFx.push({x:L.fxp, y:L.fyp, life:0.55, max:0.55, col:act.type === 'stone' ? '220,235,245' : (act.type === 'iron' ? '200,215,230' : '255,200,140')});
  },

  /* ── подсказка ── */
  showHelp:function(fromStart){
    var self = this, types = ['spirit', 'elf', 'big', 'beetle', 'pup', 'monkey', 'snow', 'yeti'];
    var rows = types.map(function(t){
      var M = MOBS[t], hp = ''; for(var i = 0; i < M.hp; i++) hp += '❤';
      return '<div style="display:flex;align-items:center;gap:8px;text-align:left"><img src="' + sprite(t, 46) + '" width="42" height="42" style="flex:none"><div style="font-size:11px;line-height:1.35"><b>' + M.name + '</b> <span style="color:#ff7a7a">' + hp + '</span><br>' + M.desc + '</div></div>';
    }).join('');
    var html = '<div style="font-size:11.5px;line-height:1.5;margin-bottom:8px"><b>Цель:</b> продержаться до рассвета (часы справа внизу). Костёр слева — его здоровье из 100; враг снимает очки прямо по числу урона (дух −14, домовой −20 и так далее); дойдёт до нуля — ночь проиграна.<br><b>Касание</b> по врагу — удар, сердечки над головой показывают, сколько ударов осталось.<br><b>Поленья</b> на снегу: коснись — костёр сразу подлечится, а полено уйдёт в общий запас.</div>' +
      '<div style="font-size:11.5px;line-height:1.6;margin-bottom:8px;padding:8px;border:1px solid rgba(150,200,230,.3);border-radius:8px"><b>Стройка</b> (кнопки внизу, между шарами): у забора своя шкала прочности — не проценты костра, а просто число ударов.<br>' +
      '• <b>Частокол</b> (дерево) — 2 полена за кол, держит <b>2</b> обычных удара.<br>' +
      '• <b>Железо</b> — 2 осколка за апгрейд уже стоящего кола, держит <b>4</b> удара. Осколки падают с домовых и больших эльфов.<br>' +
      '• <b>Камень</b> — 2 рунных камня за апгрейд, держит <b>7</b> ударов. Камень даёт полночь и победа над боссом (до двух за ночь).<br>' +
      'Босс бьёт по забору втрое сильнее обычного удара, йети и снеговик ломают любой ярус с одного удара. Апгрейд идёт по очереди: сначала все три кола из дерева, потом первый не максимальный качается в железо, потом в камень.</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;max-height:30vh;overflow:auto">' + rows + '</div>';
    A.stopLoop();
    A.showOv('Как играть', html, fromStart ? [{label:'Назад', fn:function(){ A.showOv(self.title, self.rules, self.startButtons()); }}]
      : [{label:'▶ Продолжить', fn:A.resumeGame}, {label:'В главное меню', ghost:true, fn:A.closeGame}]);
  },

  /* ── отрисовка ── */
  draw:function(){
    var c = ctx, w = this.w, h = this.h, S = this.S, t = this.tAnim;
    if(!w) return;
    if(!this.ready) this.reset();
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var prog = this.state === 'clear' ? 1 : clamp01(this.time / this.lv), dawn = sm((prog - 0.62) / 0.38), fh = this.fh, fx = this.fx, fy = this.fy;
    c.save();
    if(this.shake > 0){ var m = this.shake * 18 * S; c.translate(rand(-m, m), rand(-m, m)); }
    // небо
    var sg = c.createLinearGradient(0, 0, 0, fh);
    var topC = [lerp(5, 28, dawn), lerp(10, 54, dawn), lerp(30, 100, dawn)], botC = [lerp(14, 238, dawn), lerp(38, 150, dawn), lerp(70, 150, dawn)];
    sg.addColorStop(0, 'rgb(' + Math.round(topC[0]) + ',' + Math.round(topC[1]) + ',' + Math.round(topC[2]) + ')');
    sg.addColorStop(1, 'rgb(' + Math.round(botC[0]) + ',' + Math.round(botC[1]) + ',' + Math.round(botC[2]) + ')');
    c.fillStyle = sg; c.fillRect(-20, -20, w + 40, fh + 20);
    // звёзды
    c.fillStyle = '#fff';
    for(var i = 0; i < this.stars.length; i++){ var st = this.stars[i]; c.globalAlpha = (0.5 + 0.5 * Math.sin(t * 1.4 + st.tw)) * (1 - dawn) * 0.9; c.beginPath(); c.arc(st.x, st.y, st.r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // сияние
    var au = (1 - dawn) * 0.5;
    if(au > 0.02){
      for(var b = 0; b < 3; b++){
        var gg = c.createLinearGradient(0, fh * 0.05, 0, fh * 0.5); gg.addColorStop(0, 'rgba(80,255,200,0)'); gg.addColorStop(0.5, 'rgba(' + (b === 1 ? '120,170,255' : '90,240,205') + ',' + (au * 0.28) + ')'); gg.addColorStop(1, 'rgba(80,255,200,0)');
        c.fillStyle = gg; c.beginPath(); c.moveTo(0, fh * 0.22);
        for(var xx = 0; xx <= w; xx += 20) c.lineTo(xx, fh * (0.2 + b * 0.06) + Math.sin(xx * 0.012 + t * (0.5 + b * 0.2) + b * 2) * fh * 0.06);
        c.lineTo(w, fh * 0.55); c.lineTo(0, fh * 0.55); c.closePath(); c.fill();
      }
    }
    // рассветное зарево
    if(dawn > 0){ var rg = c.createRadialGradient(w * 0.5, fy + 24 * S, 0, w * 0.5, fy + 24 * S, w * 0.7); rg.addColorStop(0, 'rgba(255,170,130,' + 0.55 * dawn + ')'); rg.addColorStop(1, 'rgba(255,170,130,0)'); c.fillStyle = rg; c.fillRect(0, 0, w, fh); }
    // лес и земля
    c.drawImage(this.trees, 0, 0, w, fh);
    var gy = fy + 24 * S, gg2 = c.createLinearGradient(0, gy, 0, fh);
    gg2.addColorStop(0, 'rgb(' + Math.round(lerp(120, 236, dawn)) + ',' + Math.round(lerp(150, 218, dawn)) + ',' + Math.round(lerp(190, 224, dawn)) + ')'); gg2.addColorStop(1, 'rgb(' + Math.round(lerp(40, 190, dawn)) + ',' + Math.round(lerp(64, 200, dawn)) + ',' + Math.round(lerp(104, 222, dawn)) + ')');
    c.fillStyle = gg2; c.beginPath(); c.moveTo(0, gy + 6 * S);
    for(var gx = 0; gx <= w; gx += 24) c.lineTo(gx, gy + Math.sin(gx * 0.02 + 1) * 5 * S);
    c.lineTo(w, fh); c.lineTo(0, fh); c.closePath(); c.fill();
    var dark = c.createLinearGradient(0, gy, 0, fh); dark.addColorStop(0, 'rgba(3,10,30,' + (0.35 * (1 - dawn)) + ')'); dark.addColorStop(1, 'rgba(3,10,30,' + (0.62 * (1 - dawn)) + ')');
    c.fillStyle = dark; c.fillRect(0, gy - 6 * S, w, fh - gy + 6 * S);
    // отсвет костра на снегу
    var e100 = clamp01(this.energy / 100);
    glow(c, fx, fy + 40 * S, 190 * S * (0.6 + 0.6 * e100), '255,130,60', 0.2 + 0.25 * e100);

    // заборы и предметы по глубине
    var list = [], k;
    for(k in this.fences){ if(this.fences[k].segs.length > 0 && this.cfg.lanes.indexOf(k) >= 0) list.push({y:this.lanes[k].fyp, kind:'fence', k:k}); }
    for(i = 0; i < this.enemies.length; i++){ var en = this.enemies[i]; list.push({y:this.posY(en), kind:'mob', e:en}); }
    list.push({y:fy + 30 * S, kind:'fire'});
    list.sort(function(a, b){ return a.y - b.y; });
    for(i = 0; i < list.length; i++){
      var it = list[i];
      if(it.kind === 'fire') artFire(c, fx, fy, 84 * S, e100, t);
      else if(it.kind === 'fence') this.drawFence(c, it.k);
      else this.drawMob(c, it.e);
    }
    if(this.placeFx) for(i = 0; i < this.placeFx.length; i++){
      var pf = this.placeFx[i], pp = 1 - pf.life / pf.max, ring = 14 * S + pp * 56 * S;
      c.globalAlpha = (1 - pp) * 0.9; c.strokeStyle = 'rgba(' + pf.col + ',1)'; c.lineWidth = Math.max(1.5, 4 * S * (1 - pp));
      c.beginPath(); c.arc(pf.x, pf.y, ring, 0, TAU); c.stroke();
      c.globalAlpha = (1 - pp) * 0.5; c.fillStyle = 'rgba(' + pf.col + ',1)'; c.beginPath(); c.arc(pf.x, pf.y, ring * 0.3, 0, TAU); c.fill();
      c.globalAlpha = 1;
    }
    this.drawForeground(c, fh);
    this.drawBuildBar(c, t);
    // поленья на снегу
    for(i = 0; i < this.logs.length; i++){
      var lg = this.logs[i], blink = lg.life < 1.6 ? (Math.sin(t * 20) > 0 ? 1 : 0.35) : 1;
      c.globalAlpha = blink; glow(c, lg.x, lg.y, 30 * S, '255,190,120', 0.35 + 0.1 * Math.sin(t * 4 + i)); artLog(c, lg.x - 20 * S, lg.y - 8 * S, 40 * S, 16 * S); c.globalAlpha = 1;
    }
    // редкие дропы: осколок железа / рунный камень / черепица
    for(i = 0; i < this.drops.length; i++){
      var dr = this.drops[i], dcol = dr.kind === 'iron' ? '200,220,235' : (dr.kind === 'stone' ? '190,225,245' : '255,210,160');
      var dblink = dr.life < 1.8 ? (Math.sin(t * 20) > 0 ? 1 : 0.35) : 1;
      c.globalAlpha = dblink; glow(c, dr.x, dr.y, 38 * S, dcol, 0.6 + 0.2 * Math.sin(t * 5 + i));
      if(dr.kind === 'iron'){
        c.save(); c.translate(dr.x, dr.y); c.rotate(0.5);
        var g1 = c.createLinearGradient(-9 * S, 0, 9 * S, 0); g1.addColorStop(0, '#f0f6fa'); g1.addColorStop(1, '#8a97a0');
        c.fillStyle = g1; c.beginPath(); c.moveTo(-9 * S, 0); c.lineTo(-2 * S, -10 * S); c.lineTo(9 * S, 0); c.lineTo(2 * S, 10 * S); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-5 * S, -1 * S); c.lineTo(5 * S, 1 * S); c.stroke(); c.restore();
      } else if(dr.kind === 'stone'){
        c.save(); c.translate(dr.x, dr.y);
        var g2 = c.createRadialGradient(-3 * S, -4 * S, 1, 0, 0, 13 * S); g2.addColorStop(0, '#eaf8ff'); g2.addColorStop(1, '#6f94ab');
        c.fillStyle = g2; c.beginPath(); for(var a = 0; a < 6; a++){ var ang = a / 6 * TAU, rr = 10 * S * (a % 2 ? 0.8 : 1); (a ? c.lineTo : c.moveTo).call(c, Math.cos(ang) * rr, Math.sin(ang) * rr); } c.closePath(); c.fill();
        c.fillStyle = 'rgba(190,240,255,0.9)'; c.font = Math.round(11 * S) + "px 'VT323', monospace"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('\\u16a0', 0, 0); c.restore();
      } else {
        c.save(); c.translate(dr.x, dr.y);
        var g3 = c.createLinearGradient(0, -8 * S, 0, 8 * S); g3.addColorStop(0, '#ffb36a'); g3.addColorStop(1, '#a85a2a');
        c.fillStyle = g3; rrect(c, -12 * S, -7 * S, 24 * S, 14 * S, 3 * S); c.fill();
        c.strokeStyle = 'rgba(80,35,10,0.6)'; c.lineWidth = 1; for(var ti = -1; ti <= 1; ti++){ c.beginPath(); c.moveTo(ti * 7 * S, -7 * S); c.lineTo(ti * 7 * S, 7 * S); c.stroke(); } c.restore();
      }
      c.globalAlpha = 1;
    }
    // частицы
    for(i = 0; i < this.fx_.length; i++){ var pt = this.fx_[i]; c.globalAlpha = clamp01(pt.life * 2.2); c.fillStyle = 'rgb(' + pt.c + ')'; c.beginPath(); c.arc(pt.x, pt.y, 2.2 * S, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // снегопад
    c.fillStyle = '#fff';
    for(i = 0; i < this.flakes.length; i++){ var fl = this.flakes[i]; c.globalAlpha = 0.55; c.beginPath(); c.arc((fl.x + Math.sin(fl.ph) * 0.02) * w, fl.y * fh, fl.r * S, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // вспышка при ударе по костру
    if(this.flash > 0){ c.fillStyle = 'rgba(255,60,40,' + (this.flash * 0.16) + ')'; c.fillRect(0, 0, w, fh); }
    // снежки на экране
    for(i = 0; i < this.splats.length; i++){
      var sp = this.splats[i], a = Math.min(1, sp.life * 1.2) * 0.8;
      c.globalAlpha = a; var sg2 = c.createRadialGradient(sp.x, sp.y, sp.r * 0.1, sp.x, sp.y, sp.r); sg2.addColorStop(0, 'rgba(255,255,255,0.95)'); sg2.addColorStop(0.7, 'rgba(235,246,255,0.85)'); sg2.addColorStop(1, 'rgba(235,246,255,0)');
      c.fillStyle = sg2; c.beginPath(); c.arc(sp.x, sp.y, sp.r, 0, TAU); c.fill();
      for(var d = 0; d < 5; d++){ var da = d * 1.3 + sp.x; c.beginPath(); c.arc(sp.x + Math.cos(da) * sp.r * 0.8, sp.y + Math.sin(da) * sp.r * 0.8 + (1 - sp.life / sp.max) * sp.r * 0.5, sp.r * 0.18, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }
    // выжившие вспышки текста
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = Math.round(15 * S) + "px 'VT323', monospace";
    for(i = 0; i < this.pops.length; i++){ var pp = this.pops[i]; c.globalAlpha = clamp01(pp.life * 1.8); c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillText(pp.s, pp.x + 1, pp.y + 1); c.fillStyle = pp.c; c.fillText(pp.s, pp.x, pp.y); }
    c.globalAlpha = 1;
    c.restore();
    this.drawHud(c, t);
    this.drawBanners(c);
  },
  drawForeground:function(c, fh){
    var w = this.w, S = this.S;
    function mound(side){
      var sgn = side < 0 ? 1 : -1, bx = side < 0 ? 0 : w, w0 = w * (0.34 + 0.06 * S), h0 = fh * 0.26;
      var g = c.createLinearGradient(0, fh - h0, 0, fh); g.addColorStop(0, 'rgba(4,10,22,0)'); g.addColorStop(1, 'rgba(3,8,18,0.92)');
      c.fillStyle = g; c.beginPath(); c.moveTo(bx, fh);
      c.quadraticCurveTo(bx + sgn * w0 * 0.35, fh - h0 * 0.55, bx + sgn * w0, fh - h0 * 0.15);
      c.lineTo(bx + sgn * w0, fh); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(210,235,250,0.5)'; c.lineWidth = Math.max(1.2, 2 * S);
      c.beginPath(); c.moveTo(bx, fh - 1); c.quadraticCurveTo(bx + sgn * w0 * 0.35, fh - h0 * 0.55, bx + sgn * w0, fh - h0 * 0.15); c.stroke();
    }
    mound(-1); mound(1);
  },
  drawFence:function(c, k){
    // частокол: каждая секция — 2-3 заострённых кола поперёк прохода; ярус определяет цвет и отделку
    var L = this.lanes[k], segs = this.fences[k].segs, S = this.S, n = segs.length;
    var PAL = {
      wood:{a:'#caa072', b:'#5a3919', rope:'rgba(60,38,18,0.85)'},
      iron:{a:'#dde7ef', b:'#5c6b78', rope:'rgba(40,48,56,0.9)'},
      stone:{a:'#eef3f6', b:'#8a97a0', rope:'rgba(50,56,60,0.9)'}
    };
    c.save(); c.translate(L.fxp, L.fyp); c.rotate(L.ang);
    var seg = 32 * S, stW = 7 * S, stH = 26 * S, y0 = -(n * seg) / 2 + seg / 2;
    for(var i = 0; i < n; i++){
      var tier = segs[i].tier, pal = PAL[tier], cy = y0 + i * seg, worn = segs[i].hp < segs[i].max;
      c.save(); c.translate(0, cy);
      c.fillStyle = 'rgba(0,0,0,0.3)'; ell(c, 0, stH * 0.46, stW * 1.7, stW * 0.6); c.fill();
      c.strokeStyle = pal.rope; c.lineWidth = Math.max(1, 1.4 * S); c.beginPath(); c.moveTo(-stW * 1.5, -2 * S); c.lineTo(stW * 1.5, -2 * S); c.stroke();
      [-1, 0, 1].forEach(function(o){
        var x = o * stW * 0.95, h = stH * (o === 0 ? 1.12 : 0.96);
        var g = c.createLinearGradient(x - stW / 2, 0, x + stW / 2, 0); g.addColorStop(0, pal.a); g.addColorStop(1, pal.b);
        c.fillStyle = g; c.beginPath();
        if(tier === 'stone'){ c.moveTo(x - stW / 2, h / 2); c.lineTo(x - stW / 2, -h / 2); c.lineTo(x + stW / 2, -h / 2); c.lineTo(x + stW / 2, h / 2); }
        else { c.moveTo(x - stW / 2, h / 2); c.lineTo(x - stW / 2, -h / 2 + stW * 0.55); c.lineTo(x, -h / 2); c.lineTo(x + stW / 2, -h / 2 + stW * 0.55); c.lineTo(x + stW / 2, h / 2); }
        c.closePath(); c.fill(); c.strokeStyle = 'rgba(20,24,28,0.5)'; c.lineWidth = Math.max(0.7, 0.8 * S); c.stroke();
        if(tier === 'iron'){ c.fillStyle = 'rgba(40,48,56,0.85)'; [-0.3, 0.3].forEach(function(fy){ c.beginPath(); c.arc(x, fy * h, stW * 0.1, 0, TAU); c.fill(); }); }
        if(tier === 'stone'){ c.strokeStyle = 'rgba(100,112,120,0.6)'; c.lineWidth = Math.max(0.6, 0.6 * S); c.beginPath(); c.moveTo(x - stW / 2, 0); c.lineTo(x + stW / 2, 0); c.stroke(); }
      });
      if(worn){ c.globalAlpha = 0.4; c.fillStyle = '#1a0a00'; ell(c, 0, 0, stW * 1.2, stH * 0.5); c.globalAlpha = 1; }
      c.restore();
    }
    c.restore();
  },
  drawMob:function(c, e){
    var M = MOBS[e.type], S = this.S, x = this.posX(e), y = this.posY(e), s = M.size * S, t = this.tAnim + e.age, L = this.lanes[e.lane];
    var dir = L.ux >= 0 ? 1 : -1;
    if(M.pass === 'jump' && e.type === 'pup'){ var fp = L.fp; if(this.fences[e.lane].n > 0 && Math.abs(e.p - fp) < 0.07) y -= Math.sin(clamp01(1 - Math.abs(e.p - fp) / 0.07) * Math.PI) * 38 * S; }
    c.save();
    if(e.flash > 0) c.globalAlpha = 0.65 + 0.35 * Math.sin(t * 60);
    var yy = y - s * 0.2;
    c.fillStyle = 'rgba(0,0,0,0.28)'; ell(c, x, y + s * 0.18, s * 0.4, s * 0.1); c.fill();
    if(e.type === 'spirit') artSpirit(c, x, yy, s, t);
    else if(e.type === 'elf') artElf(c, x, yy, s, t);
    else if(e.type === 'big') artBig(c, x, yy, s, t);
    else if(e.type === 'beetle') artBeetle(c, x, y, s, t);
    else if(e.type === 'pup') artPup(c, x, y - s * 0.1, s, t, dir);
    else if(e.type === 'monkey') artMonkey(c, x, yy, s, t, e.state === 'throw');
    else if(e.type === 'snow') artSnowman(c, x, yy, s, t, (e.swing || 0) * 1.1);
    else if(e.type === 'yeti') artYeti(c, x, yy, s, t, (e.swing || 0) * 1.1);
    c.restore();
    hearts(c, x, yy - s * (M.boss ? 0.78 : 0.62), e.hp, e.max, s);
  },
  drawHud:function(c, t){
    var G = this.hudGeom(), w = this.w, h = this.h, S = this.S, r = G.r, i;
    // панель
    var pg = c.createLinearGradient(0, this.fh, 0, h); pg.addColorStop(0, 'rgba(4,10,24,0.82)'); pg.addColorStop(1, 'rgba(2,6,16,0.96)');
    c.fillStyle = pg; c.fillRect(0, this.fh, w, this.hudH);
    c.fillStyle = 'rgba(160,215,240,0.25)'; c.fillRect(0, this.fh, w, 1);
    // шар костра (слева)
    this.orb(c, G.fireX, G.orbY, r, clamp01(this.energy / 100), 'rgba(255,110,50,0.96)', 'rgba(255,200,120,0.92)', Math.round(this.energy) + '', 'КОСТЁР', t, this.energy < 30);
    // шар часов (справа): время до рассвета
    var left = Math.max(0, this.lv - this.time), mm = Math.floor(left / 60), ss = Math.floor(left % 60);
    this.orb(c, G.timeX, G.orbY, r, clamp01(left / this.lv), 'rgba(70,120,210,0.96)', 'rgba(150,215,245,0.9)', mm + ':' + (ss < 10 ? '0' : '') + ss, 'РАССВЕТ', t, false);
    // запас ресурсов: поленья / железо / камень
    c.fillStyle = 'rgba(10,22,44,0.9)'; rrect(c, G.pillX - G.pillW / 2, G.cy - G.pillH / 2, G.pillW, G.pillH, 11 * S); c.fill();
    c.strokeStyle = 'rgba(150,200,230,0.35)'; c.lineWidth = 1; c.stroke();
    var segs = [['Л', this.material, '#ffd9a0'], ['Ж', this.iron, '#cfe3f2'], ['◆', this.stone, '#bfe9ff']], segW = G.pillW / 3;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for(var si = 0; si < 3; si++){
      var scx = G.pillX - G.pillW / 2 + segW * si + segW / 2;
      c.font = Math.round(G.pillH * 0.4) + "px 'VT323', monospace"; c.fillStyle = 'rgba(210,230,245,0.7)'; c.fillText(segs[si][0], scx - segW * 0.2, G.cy);
      c.font = Math.round(G.pillH * 0.46) + "px 'VT323', monospace"; c.fillStyle = segs[si][1] > 0 ? segs[si][2] : 'rgba(140,165,185,0.6)'; c.fillText(segs[si][1], scx + segW * 0.2, G.cy);
      if(si < 2){ c.strokeStyle = 'rgba(150,200,230,0.2)'; c.beginPath(); c.moveTo(G.pillX - G.pillW / 2 + segW * (si + 1), G.cy - G.pillH * 0.32); c.lineTo(G.pillX - G.pillW / 2 + segW * (si + 1), G.cy + G.pillH * 0.32); c.stroke(); }
    }
    // пауза
    c.fillStyle = 'rgba(10,22,44,0.9)'; c.beginPath(); c.arc(G.pauseX, G.cy, G.pauseD / 2, 0, TAU); c.fill(); c.strokeStyle = 'rgba(190,225,245,0.7)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#d6efff'; rrect(c, G.pauseX - G.pauseD * 0.17, G.cy - G.pauseD * 0.2, G.pauseD * 0.12, G.pauseD * 0.4, 2); c.fill(); rrect(c, G.pauseX + G.pauseD * 0.05, G.cy - G.pauseD * 0.2, G.pauseD * 0.12, G.pauseD * 0.4, 2); c.fill();
    // подсказка «?»
    var H = G.help; c.fillStyle = 'rgba(10,22,44,0.75)'; c.beginPath(); c.arc(H.x, H.y, H.r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(190,225,245,0.8)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#e4f6ff'; c.font = "bold " + Math.round(H.r * 1.3) + "px 'Cinzel', serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', H.x, H.y + 1);
  },
  orb:function(c, cx, cy, r, frac, colA, colB, label, sub, t, warn){
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
    c.fillStyle = 'rgba(6,12,26,0.95)'; c.fillRect(cx - r, cy - r, r * 2, r * 2);
    var top = cy + r - 2 * r * frac, g = c.createLinearGradient(0, top, 0, cy + r); g.addColorStop(0, colB); g.addColorStop(1, colA);
    c.fillStyle = g; c.beginPath(); c.moveTo(cx - r, cy + r);
    for(var x = -r; x <= r; x += 3) c.lineTo(cx + x, top + Math.sin(x * 0.12 + t * 3) * r * 0.04);
    c.lineTo(cx + r, cy + r); c.closePath(); c.fill();
    var hg = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r); hg.addColorStop(0, 'rgba(255,255,255,0.32)'); hg.addColorStop(0.5, 'rgba(255,255,255,0)');
    c.fillStyle = hg; c.fillRect(cx - r, cy - r, r * 2, r * 2); c.restore();
    c.strokeStyle = warn ? 'rgba(255,90,90,' + (0.6 + 0.4 * Math.sin(t * 9)) + ')' : 'rgba(200,222,240,0.85)'; c.lineWidth = Math.max(2, r * 0.07); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = Math.round(r * 0.62) + "px 'VT323', monospace"; c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillText(label, cx + 1, cy - r * 0.08 + 1); c.fillStyle = '#fff'; c.fillText(label, cx, cy - r * 0.08);
    c.font = Math.round(r * 0.28) + "px 'VT323', monospace"; c.fillStyle = 'rgba(235,248,255,0.85)'; c.fillText(sub, cx, cy + r * 0.38);
  },
  drawBanners:function(c){
    var w = this.w, S = this.S, i, cx = w / 2;
    var cur = null;
    if(this.state === 'intro'){ var it = this.intro[this.introI]; if(it) cur = {s:it.s, sub:'', a:clamp01(Math.min(this.introT / 0.2, (it.d - this.introT) / 0.25)), sc:1 + (1 - clamp01(this.introT / 0.3)) * 0.25, y:this.fh * 0.4, big:1.25}; }
    if(cur){ this.bannerText(c, cx, cur.y, cur.s, cur.sub, cur.a, cur.sc, cur.big); }
    for(i = 0; i < this.banners.length; i++){
      var b = this.banners[i]; if(!b.s) continue;
      var a = clamp01(Math.min((b.max - b.life) / 0.25, b.life / 0.5));
      this.bannerText(c, cx, this.fh * 0.17, b.s, b.sub, a, 1 + (1 - clamp01((b.max - b.life) / 0.35)) * 0.2, 1);
    }
  },
  bannerText:function(c, x, y, text, sub, a, sc, big){
    var S = this.S, maxW = this.w * 0.9;
    var size = Math.round(Math.min(this.w * 0.1, 64 * S) * (big || 1) * (text.length > 14 ? 0.78 : 1));
    c.font = '900 ' + size + "px 'Cinzel', serif";
    var mw = c.measureText(text).width;
    if(mw > maxW) size = Math.max(12, Math.floor(size * maxW / mw));
    c.save(); c.translate(x, y); c.scale(sc, sc); c.globalAlpha = a; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 ' + size + "px 'Cinzel', serif"; c.lineJoin = 'round'; c.lineWidth = Math.max(4, size * 0.12); c.strokeStyle = 'rgba(3,10,30,0.9)'; c.strokeText(text, 0, 0);
    c.shadowColor = 'rgba(160,225,255,0.85)'; c.shadowBlur = size * 0.4; c.fillStyle = '#f2fbff'; c.fillText(text, 0, 0); c.shadowBlur = 0;
    if(sub){ c.font = Math.round(size * 0.36) + "px 'VT323', monospace"; c.fillStyle = '#bfe9ff'; c.strokeStyle = 'rgba(3,10,30,0.8)'; c.lineWidth = 3; c.strokeText(sub.toUpperCase(), 0, size * 0.78); c.fillText(sub.toUpperCase(), 0, size * 0.78); }
    c.restore();
  },
  key:function(e){ if(e.key === 'p' || e.key === 'з'){ A.pauseGame(); return true; } return false; },

  /* ── картинка для плитки хаба ── */
  preview:function(c, w){
    var g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#050b1e'); g.addColorStop(0.7, '#0f2a4a'); g.addColorStop(1, '#16314f');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
    var rnd = A.seeded(9); c.fillStyle = '#fff';
    for(var i = 0; i < 26; i++){ c.globalAlpha = 0.4 + rnd() * 0.6; c.beginPath(); c.arc(rnd() * w, rnd() * w * 0.55, 0.6 + rnd() * 1.1, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    var ag = c.createLinearGradient(0, w * 0.1, 0, w * 0.45); ag.addColorStop(0, 'rgba(80,255,200,0)'); ag.addColorStop(0.5, 'rgba(90,240,205,0.28)'); ag.addColorStop(1, 'rgba(80,255,200,0)');
    c.fillStyle = ag; c.beginPath(); c.moveTo(0, w * 0.3); for(var x = 0; x <= w; x += 10) c.lineTo(x, w * 0.28 + Math.sin(x * 0.04) * w * 0.05); c.lineTo(w, w * 0.5); c.lineTo(0, w * 0.5); c.fill();
    for(i = 0; i < 9; i++) artSpruce(c, rnd() * w, w * 0.66, (0.22 + rnd() * 0.22) * w, w * 0.14, 'rgba(3,8,20,0.9)');
    var sg = c.createLinearGradient(0, w * 0.64, 0, w); sg.addColorStop(0, '#9fbfd8'); sg.addColorStop(1, '#4a6c92'); c.fillStyle = sg; c.fillRect(0, w * 0.66, w, w * 0.34);
    glow(c, w * 0.5, w * 0.72, w * 0.4, '255,130,60', 0.35);
    artFire(c, w * 0.5, w * 0.66, w * 0.3, 0.9, 1.2);
    artSpirit(c, w * 0.17, w * 0.64, w * 0.2, 1);
    artElf(c, w * 0.84, w * 0.66, w * 0.22, 1);
    artBeetle(c, w * 0.7, w * 0.86, w * 0.1, 1);
  }
};
window.yolNight = Night;
return Night;
});
})();
