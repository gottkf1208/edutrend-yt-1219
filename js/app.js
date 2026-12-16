{
'use strict';
const S = window.YT_SCRIPTS || [], M = window.YT_MEDIA || { photos: [], videos: [], guide: [] };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'http://1219yt.dumokquoka.com/';
const HOSTED = /dumokquoka\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
const dl = p => (HOSTED ? '' : SITE) + p;           // 아티팩트에서는 원본을 배포 사이트에서 받는다
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg || '복사했어요'); }
  catch (e) { toast('복사가 막혔어요. 길게 눌러 직접 복사해 주세요'); }
}
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const secOf = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };

/* ---------- 라우팅 ---------- */
const VIEWS = ['home', 'prompter', 'guide', 'photos', 'videos'];
function route() {
  let v = location.hash.replace('#', '');
  if (!VIEWS.includes(v)) v = 'home';
  $$('.view').forEach(n => n.classList.toggle('on', n.dataset.v === v));
  $$('#tabs a').forEach(a => { const on = a.dataset.v === v; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- 홈 ---------- */
(function home() {
  $('#nPhotos').textContent = M.photos.length;
  $('#nVideos').textContent = M.videos.length;
  const now = new Date(), d = new Date(2026, 11, 19);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((d - t0) / 86400000);
  $('#dday').innerHTML = diff > 0 ? '촬영까지 <b>D-' + diff + '</b>' : diff === 0 ? '<b>오늘 촬영날이에요</b>' : '촬영을 마쳤어요. 편집 키트는 계속 열어 둡니다';
})();

/* ---------- 프롬프터 ---------- */
const P = Object.assign({ author: 0, mode: 'full', size: 56, speed: 4, host: true, guide: true, mirror: false, timer: true },
  store.get('yt1219.prompter', {}));
if (!S[P.author]) P.author = 0;
const saveP = () => store.set('yt1219.prompter', P);

function segments(a) {
  const out = [];
  if (a.opening) out.push({ k: 'open', tag: '오프닝', time: '00:00~00:20', host: a.opening, hostOnly: true });
  a.qs.forEach((q, i) => out.push({ k: 'q' + (i + 1), tag: '질문 ' + (i + 1), time: q.time, host: q.q, ans: q.a, cue: a.cues && a.cues[i] }));
  if (a.closing) out.push({ k: 'close', tag: '마무리', time: '04:50~05:00', host: a.closing, hostOnly: true });
  if (a.tail) out.push({ k: 'tail', tag: '꼬리 질문', time: '시간 남을 때', host: a.tail, hostOnly: true, opt: true });
  out.forEach(s => { const m = /(\d\d:\d\d)~(\d\d:\d\d)/.exec(s.time); s.target = m ? secOf(m[2]) - secOf(m[1]) : 45; });
  return out;
}
const fmt = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const plain = t => String(t || '').replace(/\*\*/g, '');

function renderSetup() {
  $('#authorChips').innerHTML = S.map((a, i) =>
    '<button type="button" class="chip" data-i="' + i + '" aria-pressed="' + (i === P.author) + '">' + esc(a.name) + (a.latest ? ' <small>최신</small>' : '') + '</button>').join('');
  const a = S[P.author];
  $('#authorHint').textContent = a.latest ? '댄싱봇(레고 비트) 사례로 새로 쓴 최종 원고입니다.' : '저자 6인 통합 대본(12/14)의 답변 예시입니다.';
  $$('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === P.mode));
  $('#modeSeg [data-m=cue]').disabled = !a.cues;
  $('#modeSeg [data-m=cue]').title = a.cues ? '' : '키워드 카드는 김햇살 원고에만 있어요';
  $('#sizeR').value = P.size; $('#sizeV').textContent = P.size + 'px';
  $('#speedR').value = P.speed; $('#speedV').textContent = P.speed === 0 ? '수동' : P.speed;
  $('#optHost').checked = P.host; $('#optGuide').checked = P.guide; $('#optMirror').checked = P.mirror; $('#optTimer').checked = P.timer;
  $('#segList').innerHTML = segments(a).map((s, i) =>
    '<li class="sg" data-s="' + i + '" tabindex="0" role="button" aria-label="' + esc(s.tag) + '부터 시작">' +
      '<span class="tag">' + esc(s.tag) + '</span><span class="q">' + esc(s.hostOnly ? '진행자: ' + s.host : s.host) + '</span><span class="t">' + esc(s.time) + '</span>' +
      (s.ans ? '<span class="a">' + esc(plain(s.ans)) + '</span>' : '') +
      '<span class="go">여기부터 시작 →</span></li>').join('');
}
$('#authorChips').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; P.author = +b.dataset.i; if (!S[P.author].cues) P.mode = 'full'; saveP(); renderSetup(); });
$('#modeSeg').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.disabled) return; P.mode = b.dataset.m; saveP(); renderSetup(); });
$('#sizeR').addEventListener('input', e => { P.size = +e.target.value; $('#sizeV').textContent = P.size + 'px'; saveP(); });
$('#speedR').addEventListener('input', e => { P.speed = +e.target.value; $('#speedV').textContent = P.speed === 0 ? '수동' : P.speed; saveP(); });
[['optHost', 'host'], ['optGuide', 'guide'], ['optMirror', 'mirror'], ['optTimer', 'timer']].forEach(([id, k]) => $('#' + id).addEventListener('change', e => { P[k] = e.target.checked; saveP(); }));
$('#startBtn').addEventListener('click', () => openStage(0));
$('#segList').addEventListener('click', e => { const li = e.target.closest('[data-s]'); if (li) openStage(+li.dataset.s); });
$('#segList').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.s) { e.preventDefault(); openStage(+e.target.dataset.s); } });

const st = { segs: [], playing: false, pos: 0, last: 0, cur: -1, segStart: 0, segElapsed: 0, raf: 0, idleT: 0 };
const view = () => $('#sView');

function renderStage() {
  const a = S[P.author];
  st.segs = segments(a).filter(s => P.host || !s.hostOnly);
  $('#sText').style.fontSize = P.size + 'px';
  $('#sText').innerHTML = st.segs.map((s, i) => {
    let body = '';
    if (s.hostOnly) body = '<span class="host">진행자</span><span class="ans">' + esc(s.host) + '</span>';
    else {
      if (P.host) body += '<span class="host">' + esc('진행자: ' + s.host) + '</span>';
      body += P.mode === 'cue' && s.cue ? '<ul class="cue ans">' + s.cue.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '<span class="ans">' + fmt(s.ans) + '</span>';
    }
    return '<div class="blk" data-i="' + i + '"><span class="lbl">' + esc(s.tag) + ' · ' + esc(s.time) + '</span>' + body + '</div>';
  }).join('') + '<div class="blk"><span class="lbl">끝</span><span class="host">수고하셨습니다 : )</span></div>';
  $('#sSeg').innerHTML = st.segs.map((s, i) => '<button type="button" data-j="' + i + '">' + esc(s.tag.replace('질문 ', 'Q')) + '</button>').join('');
  const stage = $('#stage');
  stage.classList.toggle('mirror', P.mirror);
  stage.classList.toggle('noguide', !P.guide);
  $('[data-a=mirror]').classList.toggle('on', P.mirror);
  $('#sTimer').hidden = !P.timer;
  $('#sSpeed').textContent = P.speed;
}
function lineY() { return view().clientHeight * 0.42 + 26; }
function placeLine() { $('#sLine').style.top = (view().offsetTop + lineY()) + 'px'; }
window.addEventListener('resize', () => { if (!$('#stage').hidden) placeLine(); });
function jump(i, smooth) {
  const b = $('#sText .blk[data-i="' + i + '"]'); if (!b) return;
  st.pos = Math.max(0, b.offsetTop - lineY() + 6);
  view().scrollTo({ top: st.pos, behavior: smooth ? 'smooth' : 'auto' });
  setCur(i);
}
function setCur(i) {
  if (i === st.cur) return;
  st.cur = i; st.segElapsed = 0; st.segStart = performance.now();
  $$('#sText .blk').forEach(b => b.classList.toggle('cur', +b.dataset.i === i));
  $$('#sSeg button').forEach(b => b.classList.toggle('on', +b.dataset.j === i));
  const on = $('#sSeg button.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function detectCur() {
  const y = view().scrollTop + lineY();
  let c = 0;
  $$('#sText .blk[data-i]').forEach(b => { if (b.offsetTop <= y) c = +b.dataset.i; });
  setCur(c);
}
function tick(t) {
  const dt = Math.min(0.1, (t - st.last) / 1000); st.last = t;
  const v = view();
  if (st.playing && P.speed > 0) {
    st.pos += dt * P.speed * P.size * 0.16;
    const max = v.scrollHeight - v.clientHeight;
    if (st.pos >= max) { st.pos = max; setPlay(false); }
    v.scrollTop = st.pos;
  } else st.pos = v.scrollTop;
  if (st.playing) st.segElapsed += dt;
  detectCur();
  const seg = st.segs[st.cur];
  if (seg && P.timer) {
    const tEl = $('#sTimer'); tEl.textContent = mmss(st.segElapsed) + ' / ' + mmss(seg.target);
    tEl.classList.toggle('over', st.segElapsed > seg.target);
  }
  const max = v.scrollHeight - v.clientHeight;
  $('#sProg').style.width = (max > 0 ? v.scrollTop / max * 100 : 0) + '%';
  st.raf = requestAnimationFrame(tick);
}
function setPlay(on) {
  st.playing = on;
  const b = $('#sPlay'); b.textContent = on ? '멈춤' : '재생'; b.classList.toggle('on', on);
  poke();
}
function countdown(done) {
  const c = $('#sCount'); let n = 3; c.hidden = false; c.textContent = n;
  const iv = setInterval(() => { n--; if (n <= 0) { clearInterval(iv); c.hidden = true; done(); } else c.textContent = n; }, 800);
}
function openStage(segIndex) {
  renderStage();
  const stage = $('#stage'); stage.hidden = false; document.body.style.overflow = 'hidden';
  try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
  // 설정 화면의 순서(진행자 줄을 숨기면 오프닝이 빠짐)에 맞춰 시작점을 찾는다
  const all = segments(S[P.author]); const want = all[segIndex] ? all[segIndex].k : null;
  let idx = Math.max(0, st.segs.findIndex(s => s.k === want));
  requestAnimationFrame(() => {
    placeLine(); st.cur = -1; jump(idx); st.last = performance.now();
    cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(tick);
    if (P.speed > 0) countdown(() => setPlay(true)); else setPlay(false);
  });
}
function closeStage() {
  setPlay(false); cancelAnimationFrame(st.raf);
  $('#stage').hidden = true; document.body.style.overflow = '';
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
}
function nudgeSpeed(d) { P.speed = Math.max(0, Math.min(12, P.speed + d)); $('#sSpeed').textContent = P.speed; saveP(); renderSetup(); poke(); }
function nudgeSize(d) {
  const v = view(), ratio = v.scrollTop / Math.max(1, v.scrollHeight);
  P.size = Math.max(28, Math.min(120, P.size + d)); $('#sText').style.fontSize = P.size + 'px';
  v.scrollTop = st.pos = ratio * v.scrollHeight; saveP(); renderSetup(); poke();
}
function toggleMirror() { P.mirror = !P.mirror; $('#stage').classList.toggle('mirror', P.mirror); $('[data-a=mirror]').classList.toggle('on', P.mirror); saveP(); renderSetup(); }
function poke() { const s = $('#stage'); s.classList.remove('idle'); clearTimeout(st.idleT); if (st.playing) st.idleT = setTimeout(() => s.classList.add('idle'), 2500); }
$('#sbar').addEventListener('click', e => {
  const j = e.target.closest('[data-j]'); if (j) { jump(+j.dataset.j, true); return; }
  const a = e.target.closest('[data-a]'); if (!a) return;
  ({ slower: () => nudgeSpeed(-1), faster: () => nudgeSpeed(1), smaller: () => nudgeSize(-4), bigger: () => nudgeSize(4), mirror: toggleMirror, play: () => setPlay(!st.playing), exit: closeStage })[a.dataset.a]();
});
$('#sView').addEventListener('click', () => setPlay(!st.playing));
$('#sView').addEventListener('wheel', () => { st.pos = view().scrollTop; poke(); }, { passive: true });
$('#stage').addEventListener('mousemove', poke);
document.addEventListener('keydown', e => {
  if (!$('#lb').hidden && e.key === 'Escape') { closeLb(); return; }
  if ($('#stage').hidden) return;
  const k = e.key;
  if (k === ' ' || k === 'Spacebar') { e.preventDefault(); setPlay(!st.playing); }
  else if (k === 'ArrowUp') { e.preventDefault(); nudgeSpeed(1); }
  else if (k === 'ArrowDown') { e.preventDefault(); nudgeSpeed(-1); }
  else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); jump(Math.min(st.segs.length - 1, st.cur + 1), true); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); jump(Math.max(0, st.cur - 1), true); }
  else if (k === '+' || k === '=') nudgeSize(4);
  else if (k === '-' || k === '_') nudgeSize(-4);
  else if (k === 'm' || k === 'M' || k === 'ㅡ') toggleMirror();
  else if (k === 'r' || k === 'R' || k === 'ㄱ') jump(0, true);
  else if (k === 'Escape') closeStage();
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !$('#stage').hidden) poke(); });

/* ---------- 미디어 ---------- */
const byId = {}; M.photos.concat(M.videos).forEach(m => byId[m.id] = m);
function card(m, small) {
  const isV = m.type === 'video';
  return '<button type="button" class="mi" data-id="' + esc(m.id) + '">' +
    '<div class="th">' + (isV
      ? '<video src="' + esc(m.preview) + '" poster="' + esc(m.poster) + '" muted loop playsinline preload="none"></video><span class="dur">' + mmss(m.dur) + '</span>'
      : '<img src="' + esc(m.thumb) + '" alt="' + esc(m.title) + '" loading="lazy"' + (/\.png$/.test(m.name) ? ' style="object-fit:contain;padding:8px"' : '') + '>') +
      '<span class="badge">' + esc(m.code) + '</span></div>' +
    '<div class="cap"><b>' + esc(m.title) + '</b>' + (small ? '' : '<span>' + esc(m.desc) + '</span>' + (m.use ? '<i>' + esc(m.use) + '</i>' : '')) + '</div></button>';
}
function filterBar(el, list, key, render) {
  const groups = [...new Set(list.map(m => m.group))];
  let cur = 'all';
  const draw = () => {
    el.innerHTML = ['all'].concat(groups).map(g => '<button type="button" class="chip" data-g="' + esc(g) + '" aria-pressed="' + (g === cur) + '">' + (g === 'all' ? '전체 ' + list.length : esc(g) + ' ' + list.filter(m => m.group === g).length) + '</button>').join('');
    render(cur === 'all' ? list : list.filter(m => m.group === cur));
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { cur = b.dataset.g; draw(); } });
  draw();
}
filterBar($('#photoFilter'), M.photos, 'p', l => $('#photoGrid').innerHTML = l.map(m => card(m)).join(''));
filterBar($('#videoFilter'), M.videos, 'v', l => $('#videoGrid').innerHTML = l.map(m => card(m)).join(''));
$('#zipPhotos').href = dl('downloads/photos.zip');
if (!HOSTED) { $('#zipPhotos').removeAttribute('download'); $('#zipPhotos').target = '_blank'; $('#zipPhotos').rel = 'noopener'; }

// 영상 카드: 올리면 미리 재생
document.addEventListener('pointerover', e => { const v = e.target.closest('.mi video'); if (v) { const p = v.play(); if (p) p.catch(() => {}); } });
document.addEventListener('pointerout', e => { const v = e.target.closest('.mi video'); if (v && !v.contains(e.relatedTarget)) v.pause(); });
document.addEventListener('click', e => { const c = e.target.closest('.mi'); if (c) openLb(c.dataset.id); });

/* ---------- 큐시트 ---------- */
$('#guideList').innerHTML = (M.guide || []).map(g =>
  '<article class="gi"><div class="gl"><span class="tm">' + esc(g.tag) + ' · ' + esc(g.time) + '</span><h3>' + esc(g.title) + '</h3><p>' + esc(g.tip) + '</p>' +
    '<div class="subs">' + (g.subs || []).map(s => '<div class="sub"><span>' + esc(s.t) + (s.n ? '<small>' + esc(s.n) + '</small>' : '') + '</span><button type="button" data-copy="' + esc(s.t) + '">자막 복사</button></div>').join('') + '</div></div>' +
    '<div class="gr">' + g.items.filter(id => byId[id]).map(id => card(byId[id], true)).join('') + '</div></article>').join('');
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) { e.stopPropagation(); copy(b.dataset.copy, '자막을 복사했어요'); } }, true);

/* ---------- 크게 보기 ---------- */
let lbCur = null;
function openLb(id) {
  const m = byId[id]; if (!m) return; lbCur = m;
  const isV = m.type === 'video';
  const src = isV ? (HOSTED ? m.file : m.preview) : (HOSTED ? m.file : m.thumb);
  $('#lbMedia').innerHTML = isV ? '<video src="' + esc(src) + '" poster="' + esc(m.poster) + '" controls autoplay playsinline></video>' : '<img src="' + esc(src) + '" alt="' + esc(m.title) + '">';
  $('#lbT').textContent = m.code + ' · ' + m.title;
  $('#lbD').textContent = m.desc + (m.use ? ' ' + m.use : '');
  const meta = [['파일', m.name], ['크기', m.w + '×' + m.h + (isV ? ' · ' + mmss(m.dur) : '')], ['용량', (m.bytes / 1048576).toFixed(1) + 'MB'], ['분류', m.group]];
  $('#lbMeta').innerHTML = meta.map(([a, b]) => '<dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd>').join('');
  const a = $('#lbDl'); a.href = dl(m.file);
  if (HOSTED) { a.setAttribute('download', m.name); a.removeAttribute('target'); a.textContent = '원본 받기'; }
  else { a.removeAttribute('download'); a.target = '_blank'; a.rel = 'noopener'; a.textContent = '배포 사이트에서 원본 받기'; }
  $('#lb').hidden = false; $('#lbX').focus();
}
function closeLb() { $('#lb').hidden = true; $('#lbMedia').innerHTML = ''; }
$('#lbX').addEventListener('click', closeLb);
$('#lb').addEventListener('click', e => { if (e.target.id === 'lb') closeLb(); });
$('#lbCopy').addEventListener('click', () => lbCur && copy(lbCur.name, '파일 이름을 복사했어요'));

renderSetup();
route();
}
