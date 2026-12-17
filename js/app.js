{
'use strict';
const ART = { '김햇살': ['kimhs', '피지컬 AI 교육'], '김성문': ['kimsm', '바이브 코딩과 수업 설계'], '이민재': ['leemj', '콘텐츠 인플레이션'], '조재범': ['chojb', '교권과 미래 교육'], '윤지선': ['yunjs', '우리가 지켜야 할 교실'], '이준권': ['leejk', '조용한 귀환'] };
const artImg = n => ART[n] ? '<img src="assets/authors/' + ART[n][0] + '.webp" alt="" loading="lazy">' : '<span class="mono">' + String(n || '?').slice(0, 1) + '</span>';
const BASE = window.YT_SCRIPTS || [], S = [], M = window.YT_MEDIA || { photos: [], videos: [], guide: [] };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'http://1219yt.dumokquoka.com/';
const HOSTED = /dumokquoka\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
const dl = p => (HOSTED ? '' : SITE) + p;           // 아티팩트에서는 원본을 배포 사이트에서 받는다
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
/* 서버: 저자 자료·최신 대본 (Cloudflare) */
const API = window.YT_API || 'https://yt1219-api.gottkf12087.workers.dev';
const CODE_KEY = 'yt1219.code';
const stamp = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
async function api(path, opt = {}) {
  const h = Object.assign({}, opt.headers || {}); const code = store.get(CODE_KEY, ''); if (code) h['X-Code'] = code;
  const r = await fetch(API + path, Object.assign({}, opt, { headers: h }));
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { localStorage.removeItem(CODE_KEY); throw Object.assign(new Error(j.error || '업로드 코드가 필요해요'), { code: 401 }); }
  if (!r.ok) throw new Error(j.error || '서버에 닿지 못했어요');
  return j;
}
/* 업로드 코드: 한 번 맞히면 이 브라우저가 기억한다 */
function needCode() {
  if (store.get(CODE_KEY, '')) return Promise.resolve(true);
  return new Promise(res => {
    const dlg = $('#codeDlg'), inp = $('#codeIn'), msg = $('#codeMsg');
    msg.textContent = ''; inp.value = ''; dlg.hidden = false; setTimeout(() => inp.focus(), 30);
    const done = ok => { dlg.hidden = true; $('#codeForm').onsubmit = null; $('#codeX').onclick = null; res(ok); };
    $('#codeX').onclick = () => done(false);
    $('#codeForm').onsubmit = async e => {
      e.preventDefault(); const v = inp.value.trim(); if (!v) return;
      try { const r = await fetch(API + '/check', { method: 'POST', headers: { 'X-Code': v } }); if (!r.ok) throw 0; store.set(CODE_KEY, v); toast('확인됐어요. 이제 올릴 수 있어요'); done(true); }
      catch (e2) { msg.textContent = '코드가 맞지 않아요. 두목쿼카 선생님께 받은 코드를 넣어 주세요.'; inp.select(); }
    };
  });
}
async function withCode(fn) {
  if (!(await needCode())) return null;
  try { return await fn(); }
  catch (e) { if (e.code === 401 && (await needCode())) return fn(); throw e; }
}

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg || '복사했어요'); }
  catch (e) { toast('복사가 막혔어요. 길게 눌러 직접 복사해 주세요'); }
}
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const secOf = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };

/* ---------- 라우팅 ---------- */
let mineTab = 'photo', pOpen = false;
const VIEWS = ['home', 'prompter', 'mine'];
const OLD = { guide: 'cue', cue: 'cue', photos: 'photo', videos: 'video', script: 'script' };   // 예전 주소는 저자별 자료함의 해당 칸으로
function route() {
  let v = location.hash.replace('#', '');
  if (OLD[v]) { mineTab = OLD[v]; if (typeof renderMineAuthors === 'function' && mineReady) renderMineAuthors(); history.replaceState(null, '', '#mine'); v = 'mine'; }
  let pick = null;
  if (v.startsWith('prompter/')) { pick = decodeURIComponent(v.slice(9)); v = 'prompter'; }
  if (!VIEWS.includes(v)) v = 'home';
  if (v === 'prompter' && typeof renderSetup === 'function' && P) { const i = pick == null ? -1 : S.findIndex(a => a.name === pick); pOpen = i >= 0; if (pOpen && P.author !== i) { P.author = i; if (!S[i].cues) P.mode = 'full'; saveP(); } renderSetup(); }
  if (!$('#lb').hidden) closeLb();
  $$('.view').forEach(n => n.classList.toggle('on', n.dataset.v === v));
  $$('#tabs a').forEach(a => { const on = a.dataset.v === v; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- 홈 ---------- */
(function home() {
  const now = new Date(), d = new Date(2026, 11, 19);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((d - t0) / 86400000);
  $('#dday').innerHTML = diff > 0 ? '촬영까지 <b>D-' + diff + '</b>' : diff === 0 ? '<b>오늘 촬영날이에요</b>' : '촬영을 마쳤어요. 편집 키트는 계속 열어 둡니다';
})();

/* ---------- 프롬프터 ---------- */
/* 올린 대본: 이름이 같은 출연자는 새 대본으로 바꾸고, 새 출연자는 뒤에 붙인다. 이 브라우저에 남는다. */
const UP_KEY = 'yt1219.scripts';
const same = (a, b) => a.qs.length === b.qs.length && a.qs.every((q, i) => plain(q.a).replace(/\s/g, '') === plain(b.qs[i].a).replace(/\s/g, ''));
function autoCues(a) {
  return a.qs.map(q => {
    const bold = (q.a || '').match(/\*\*(.+?)\*\*/g);
    if (bold && bold.length >= 3) return bold.map(b => b.slice(2, -2));
    return plain(q.a).split(/(?<=[.?!다요죠까])\s+/).filter(x => x.trim()).map(x => x.length > 46 ? x.slice(0, 44).trim() + '…' : x);
  });
}
function applyScripts() {
  const up = store.get(UP_KEY, null), list = BASE.map(a => Object.assign({}, a));
  if (up && up.authors) up.authors.forEach(u => {
    const i = list.findIndex(a => a.name === u.name), old = list[i];
    const a = Object.assign({}, u, { up: { file: u.file || up.file, at: stamp(u.at || up.at) } });
    a.cues = old && old.cues && same(old, u) ? old.cues : autoCues(u);
    if (old) list[i] = a; else list.push(a);
  });
  S.splice(0, S.length, ...list);
  return up;
}
const plain = t => String(t || '').replace(/\*\*/g, '');
if ((store.get(UP_KEY, null) || {}).v !== 2) localStorage.removeItem(UP_KEY);  // 예전 브라우저 저장본은 서버본으로 바꾼다
applyScripts();
/* 서버의 최신 대본을 받아 온다. 촬영 중(무대가 열려 있을 때)에는 바꾸지 않는다 */
async function syncScripts(quiet) {
  if (!$('#stage').hidden) return;
  try {
    const srv = await api('/scripts'), cur = store.get(UP_KEY, null);
    const next = srv.authors && srv.authors.length ? { v: 2, file: srv.file, at: srv.at, authors: srv.authors } : null;
    if (JSON.stringify(next && next.at) === JSON.stringify(cur && cur.at)) return;
    const name = (S[P.author] || {}).name;
    next ? store.set(UP_KEY, next) : localStorage.removeItem(UP_KEY);
    applyScripts(); P.author = Math.max(0, S.findIndex(a => a.name === name)); if (!S[P.author].cues) P.mode = 'full';
    renderSetup(); renderMineAuthors();
    if (!quiet) toast('원고가 새로 바뀌었어요');
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncScripts(); });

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

function renderSetup() {
  $('#pPick').hidden = pOpen; $('#pMain').hidden = !pOpen;
  $('#pLead').textContent = pOpen ? '시작을 누르면 3초 뒤 글이 흐릅니다. 스페이스로 멈추고, 좌우 화살표로 질문을 넘겨요.' : '오늘 카메라 앞에 설 저자를 골라 주세요. 카드를 누르면 그 선생님 프롬프터가 열려요.';
  $('#pCards').innerHTML = S.map((a, i) => { const k = ART[a.name];
    return '<a class="pcard" href="#prompter/' + encodeURIComponent(a.name) + '"><span class="art">' + artImg(a.name) + '</span>' +
      '<span class="pc-b">' + (k ? '<span class="kw">' + esc(k[1]) + '</span>' : '') + '<b>' + esc(a.name) + ' <small>선생님</small></b><span class="tt">' + esc(a.title || '') + '</span>' +
      '<span class="st">질문 ' + a.qs.length + '개</span></span><span class="pc-go">프롬프터 열기 →</span></a>'; }).join('');
  const a = S[P.author];
  $('#pWho').innerHTML = '<span class="art sm">' + artImg(a.name) + '</span><span><b>' + esc(a.name) + ' 선생님</b><small>' + esc(a.title || '') + '</small></span>';
  const o0 = origOf(a.name)[0];
  $('#pOrig').hidden = !o0; if (o0) { $('#pOrig').href = rawUrl(o0); $('#pOrig').title = o0.name; }
  $('#pNav').innerHTML = S.map((x, i) => '<a href="#prompter/' + encodeURIComponent(x.name) + '" class="pn' + (i === P.author ? ' on' : '') + '" title="' + esc(x.name) + '">' + esc(x.name) + '</a>').join('');
  const up = store.get(UP_KEY, null);
  $('#scriptSrc').innerHTML = up ? '<i class="live"></i>모든 기기 공통 최신본 · 출연자 <b>' + up.authors.length + '명</b> · 마지막 ' + esc(up.file) + ' (' + stamp(up.at) + ')' : '지금 대본: <b>기본</b> (저자 6인 통합본 + 김햇살 댄싱봇 최신본)';
  $('#scriptReset').hidden = !up;
  $$('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === P.mode));
  $('#modeSeg [data-m=cue]').disabled = !a.cues;
  $('#modeSeg [data-m=cue]').title = a.cues ? '' : '키워드 카드가 없는 대본이에요';
  $('#sizeR').value = P.size; $('#sizeV').textContent = P.size + 'px';
  $('#speedR').value = P.speed; $('#speedV').textContent = P.speed === 0 ? '수동' : P.speed;
  $('#optHost').checked = P.host; $('#optGuide').checked = P.guide; $('#optMirror').checked = P.mirror; $('#optTimer').checked = P.timer;
  $('#segList').innerHTML = segments(a).map((s, i) =>
    '<li class="sg" data-s="' + i + '" tabindex="0" role="button" aria-label="' + esc(s.tag) + '부터 시작">' +
      '<span class="tag">' + esc(s.tag) + '</span><span class="q">' + esc(s.hostOnly ? '진행자: ' + s.host : s.host) + '</span><span class="t">' + esc(s.time) + '</span>' +
      (s.ans ? '<span class="a">' + esc(plain(s.ans)) + '</span>' : '') +
      '<span class="go">여기부터 시작 →</span></li>').join('');
}
async function loadScript(file) {
  if (!file) return;
  const d = $('#scriptDrop'); d.classList.add('busy');
  try {
    const authors = await YTHwpx.read(file);
    const saved = await withCode(async () => {
      // 서버의 지금 대본에, 이름이 같은 출연자만 새 대본으로 바꿔 쌓는다
      const srv = await api('/scripts'), at = Date.now();
      const fresh = authors.map(a => Object.assign(a, { file: file.name, at }));
      const merged = (srv.authors || []).filter(p => !fresh.some(a => a.name === p.name)).concat(fresh);
      const r = await api('/scripts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: file.name, authors: merged }) });
      // 올린 원고 원본도 그대로 보관한다 (저자별로 받아 갈 수 있게)
      try { await sendFile(file, { author: authors.length > 1 ? '_원고' : authors[0].name, use: '#scriptfile', name: file.name, type: file.type, kind: 'photo', note: authors.map(a => a.name).join(',') }); } catch (e) { toast('원본 파일은 보관하지 못했어요'); }
      return r;
    });
    await refreshMine();
    if (!saved) return;
    store.set(UP_KEY, { v: 2, file: saved.file, at: saved.at, authors: saved.authors });
    applyScripts();
    const first = S.findIndex(a => a.name === authors[0].name);
    P.author = first < 0 ? 0 : first; if (!S[P.author].cues) P.mode = 'full'; saveP();
    renderSetup(); renderMineAuthors && renderMineAuthors(); location.hash = '#prompter/' + encodeURIComponent(S[P.author].name);
    toast(authors.map(a => a.name).join('·') + ' 대본을 올렸어요. 모든 기기에 바로 반영돼요');
  } catch (e) { toast(e.message || '대본을 읽지 못했어요'); }
  finally { d.classList.remove('busy'); $('#scriptFile').value = ''; }
}
$('#scriptFile').addEventListener('change', e => loadScript(e.target.files[0]));
function dropZone(el, onFiles) {
  ['dragenter', 'dragover'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.remove('over'); }));
  el.addEventListener('drop', e => onFiles([...e.dataTransfer.files]));
}
dropZone($('#scriptDrop'), f => loadScript(f[0]));
$('#scriptReset').addEventListener('click', async () => {
  const b = $('#scriptReset');
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '한 번 더 누르면 모든 기기가 기본 대본으로 돌아가요'; setTimeout(() => { b.dataset.sure = ''; b.textContent = '기본 대본으로 되돌리기'; }, 3500); return; }
  b.dataset.sure = ''; b.textContent = '기본 대본으로 되돌리기';
  try {
    const ok = await withCode(() => api('/scripts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: '', authors: [] }) }));
    if (!ok) return;
    const name = S[P.author] && S[P.author].name;
    localStorage.removeItem(UP_KEY); applyScripts();
    P.author = Math.max(0, S.findIndex(a => a.name === name)); saveP(); renderSetup(); renderMineAuthors();
    toast('기본 대본으로 되돌렸어요');
  } catch (e) { toast(e.message); }
});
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
// 영상 카드: 올리면 미리 재생
document.addEventListener('pointerover', e => { const v = e.target.closest('.mi video'); if (v) { const p = v.play(); if (p) p.catch(() => {}); } });
document.addEventListener('pointerout', e => { const v = e.target.closest('.mi video'); if (v && !v.contains(e.relatedTarget)) v.pause(); });
document.addEventListener('click', e => { const c = e.target.closest('.mi'); if (c && !e.target.closest('.use')) openLb(c.dataset.id); });

/* ---------- 큐시트 ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) { e.stopPropagation(); copy(b.dataset.copy, '자막을 복사했어요'); } }, true);

/* ---------- 저자 자료함 (서버 공유: 누구나 보고 받기, 올리기는 업로드 코드) ---------- */
const USES = ['', '오프닝', 'Q1', 'Q2', 'Q3', 'Q4', 'Q5', '마무리'];
const useLabel = u => u ? (u[0] === 'Q' ? '질문 ' + u.slice(1) : u) : '어디든';
let mine = [], mineAuthor = null, mineLoaded = false, mineReady = false;
const KIT = '김햇살';                                   // 편집 키트(흐림 처리한 사진·영상·큐시트)의 주인
const origOf = n => mine.filter(m => m.use === '#scriptfile' && (m.author === n || String(m.note || '').split(',').includes(n))).sort((a, b) => b.at - a.at);
const rawUrl = m => API + '/f/' + m.id + '?dl=1&name=' + encodeURIComponent(m.name);
const isCueData = m => m.use === '#cue', isCueFile = m => m.use === '#cuefile', isMedia = m => !String(m.use || '').startsWith('#');
const mediaOf = n => mine.filter(m => m.author === n && isMedia(m));
const kitOf = (n, kind) => n === KIT ? (kind === 'video' ? M.videos : M.photos) : [];
const fileKind = f => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name) ? 'video' : 'photo';
const kb = b => b > 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB';
const fUrl = (m, dl) => API + '/f/' + m.id + (dl ? '?dl=1&name=' + encodeURIComponent(zipName(m)) : '');
const tUrl = m => API + '/t/' + m.id;

function thumbOf(blob, kind) {
  return new Promise(res => {
    const url = URL.createObjectURL(blob);
    const done = (el, w, h, dur) => {
      try {
        const k = Math.min(1, 640 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        c.toBlob(b => { URL.revokeObjectURL(url); res({ thumb: b, w, h, dur }); }, 'image/jpeg', .82);
      } catch (e) { URL.revokeObjectURL(url); res({}); }
    };
    const fail = () => { URL.revokeObjectURL(url); res({}); };
    if (kind === 'video') {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
      v.onseeked = () => done(v, v.videoWidth, v.videoHeight, v.duration);
      v.onerror = fail; setTimeout(fail, 20000); v.src = url;
    } else { const im = new Image(); im.onload = () => done(im, im.naturalWidth, im.naturalHeight); im.onerror = fail; im.src = url; }
  });
}
/* 진행률이 보이는 전송 */
function xhr(method, path, body, headers, onProg) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open(method, API + path);
    const code = store.get(CODE_KEY, ''); if (code) x.setRequestHeader('X-Code', code);
    Object.entries(headers || {}).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = e => onProg && e.lengthComputable && onProg(e.loaded);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} x.status < 300 ? res(j) : rej(Object.assign(new Error(j.error || '올리지 못했어요'), { code: x.status })); };
    x.onerror = () => rej(new Error('네트워크가 끊겼어요')); x.send(body);
  });
}
const PART = 48 * 1024 * 1024;
async function sendFile(f, meta, onProg) {
  const H = { 'X-Meta': encodeURIComponent(JSON.stringify(meta)) };
  if (f.size <= 90 * 1024 * 1024) return xhr('POST', '/upload', f, H, onProg);
  const { id } = await api('/mpu/create', { method: 'POST', headers: H });
  const parts = [];
  for (let i = 0, n = 1; i < f.size; i += PART, n++) {
    const base = i; parts.push(await xhr('PUT', '/mpu/' + id + '/' + n, f.slice(i, i + PART), {}, l => onProg(base + l)));
  }
  return api('/mpu/' + id + '/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parts }) });
}
async function addMine(files) {
  if (!mineAuthor) return;
  const list = files.filter(f => /^(image|video)\//.test(f.type) || /\.(heic|heif|mp4|mov|m4v|webm|jpe?g|png|webp)$/i.test(f.name));
  if (!list.length) { toast('사진이나 영상 파일만 올릴 수 있어요'); return; }
  if (!(await needCode())) return;
  const q = $('#mineQueue'), author = mineAuthor, total = list.reduce((s, f) => s + f.size, 0);
  let doneBytes = 0, ok = 0;
  q.hidden = false;
  const draw = (name, cur) => { const pct = Math.min(100, Math.round((doneBytes + cur) / total * 100));
    q.innerHTML = '<div class="qrow"><b>' + esc(author) + ' 선생님 자료 올리는 중 · ' + (ok + 1) + '/' + list.length + '</b><span>' + esc(name) + ' · ' + pct + '%</span></div><div class="qbar"><i style="width:' + pct + '%"></i></div>'; };
  for (const f of list) {
    draw(f.name, 0);
    try {
      const kind = fileKind(f), t = await thumbOf(f, kind);
      const meta = { author, use: '', name: f.name, type: f.type, kind, w: t.w || 0, h: t.h || 0, dur: t.dur || 0 };
      let r;
      try { r = await sendFile(f, meta, l => draw(f.name, l)); }
      catch (e) { if (e.code === 401 && (await needCode())) r = await sendFile(f, meta, l => draw(f.name, l)); else throw e; }
      if (t.thumb) await xhr('PUT', '/t/' + r.id, t.thumb, { 'Content-Type': 'image/jpeg' });
      ok++;
    } catch (e) { toast(f.name + ': ' + e.message); }
    doneBytes += f.size;
  }
  q.hidden = true; $('#mineFile').value = '';
  await refreshMine(); if (list.length && list.every(f => fileKind(f) === 'video')) mineTab = 'video'; else if (list.length && list.every(f => fileKind(f) !== 'video')) mineTab = 'photo';
  renderMineAuthors(); toast(ok + '개를 ' + author + ' 선생님 자료함에 올렸어요');
}
async function refreshMine() {
  try { mine = (await api('/list')).items || []; mineLoaded = true; $('#mineErr').hidden = true; }
  catch (e) { $('#mineErr').hidden = false; }
  renderMineAuthors(); if (pOpen) renderSetup();
}
function renderMineAuthors() {
  const names = [...new Set(S.map(a => a.name).concat(mine.map(m => m.author)))].filter(n => n && n[0] !== '_');
  if (!mineAuthor || !names.includes(mineAuthor)) mineAuthor = (S[P.author] || {}).name || names[0];
  const cnt = n => { const md = mediaOf(n); const p = kitOf(n, 'photo').length + md.filter(m => m.kind !== 'video').length, v = kitOf(n, 'video').length + md.filter(m => m.kind === 'video').length;
    return { p, v, cue: n === KIT || mine.some(m => m.author === n && (isCueData(m) || isCueFile(m))) }; };
  const info = n => { const a = S.find(x => x.name === n) || {}, c = cnt(n), cueSaved = mine.some(m => m.author === n && isCueData(m)), cueFiles = mine.filter(m => m.author === n && isCueFile(m)).length;
    const last = Math.max(0, ...mine.filter(m => m.author === n).map(m => m.at), a.up ? (a.at || 0) : 0);
    return { a, c, script: a.qs ? '질문 ' + a.qs.length : '', scriptNew: !!a.qs, cue: n === KIT || cueSaved || cueFiles, cueTxt: cueFiles ? '파일 ' + cueFiles + (cueSaved ? ' · 고침' : '') : cueSaved ? '고친 큐시트' : n === KIT ? '편집 키트' : '기본 틀', last }; };
  const cell = (on, label, val, t) => '<span class="dc' + (on ? ' on' : '') + '" data-go="' + t + '"><i></i><em>' + label + '</em><b>' + val + '</b></span>';
  $('#mineAuthors').innerHTML = names.map(n => { const f = info(n), k = ART[n];
    return '<button type="button" class="dcard" data-n="' + esc(n) + '" aria-pressed="' + (n === mineAuthor) + '">' +
      '<span class="dtop"><span class="art">' + artImg(n) + '</span><span class="dname"><b>' + esc(n) + '</b><small>' + esc(k ? k[1] : (f.a.title || '')) + '</small></span></span>' +
      '<span class="dcells">' + cell(f.scriptNew, '원고', f.script || '없음', 'script') + cell(f.c.p, '사진', f.c.p, 'photo') + cell(f.c.v, '영상', f.c.v, 'video') + cell(f.cue && f.cueTxt !== '기본 틀', '큐시트', f.cueTxt, 'cue') + '</span>' +
      '<span class="dlast">' + (f.last ? '마지막 업데이트 ' + stamp(f.last) : '아직 올린 자료 없음') + '</span></button>'; }).join('');
  const tot = names.reduce((t, n) => { const c = cnt(n); return [t[0] + c.p, t[1] + c.v]; }, [0, 0]);
  $('#nPhotos').textContent = tot[0]; $('#nVideos').textContent = tot[1];
  const all = names.map(info), filled = all.filter(f => f.scriptNew && (f.c.p || f.c.v) && f.cue && f.cueTxt !== '기본 틀').length;
  $('#mineSum').innerHTML = [['저자', names.length + '명'], ['원고', all.filter(f => f.scriptNew).length + ' / ' + names.length], ['사진', tot[0] + '장'], ['영상', tot[1] + '개'], ['큐시트', all.filter(f => f.cue && f.cueTxt !== '기본 틀').length + ' / ' + names.length], ['모두 채운 저자', filled + '명']]
    .map(([l, v], i) => '<div class="ds' + (i === 5 ? ' hi' : '') + '"><span>' + l + '</span><b>' + v + '</b></div>').join('');
  const a = S.find(x => x.name === mineAuthor) || {}, c = cnt(mineAuthor), own = mediaOf(mineAuthor);
  $('#mineHead').innerHTML = '<span class="art md">' + artImg(mineAuthor) + '</span><div><span class="kick">' + esc(ART[mineAuthor] ? ART[mineAuthor][1] : '저자') + '</span><h3>' + esc(mineAuthor) + ' 선생님</h3><p>' + esc(a.title || '') + '</p></div>' +
    '<div class="stat"><b>' + c.p + '</b><span>사진</span></div><div class="stat"><b>' + c.v + '</b><span>영상</span></div>';
  $('#mineTabs').innerHTML = [['script', '원고'], ['photo', '사진 ' + c.p], ['video', '영상 ' + c.v], ['cue', '편집 큐시트']].map(([k, l]) => '<button type="button" class="chip" data-t="' + k + '" aria-pressed="' + (k === mineTab) + '">' + l + '</button>').join('');
  $('#paneScript').hidden = mineTab !== 'script';
  if (mineTab === 'script') { $('#paneMedia').hidden = true; $('#paneCue').hidden = true; renderScriptPane(a); return; }
  $('#paneMedia').hidden = mineTab === 'cue'; $('#paneCue').hidden = mineTab !== 'cue';
  if (mineTab === 'cue') renderCue(); else renderMedia(own);
}
function renderScriptPane(a) {
  if (!a || !a.qs) { $('#scriptInfo').textContent = '아직 원고가 없어요. 프롬프터에서 최신 원고(.hwpx)를 올려 주세요.'; $('#scriptList').innerHTML = ''; return; }
  $('#scriptInfo').textContent = '';
  const o = origOf(a.name);
  $('#scriptFiles').innerHTML = o.length ? '<h4>올린 원고 원본</h4>' + o.map((m, i) => '<div class="cfile"><span class="ext">' + esc((m.name.split('.').pop() || '').toUpperCase().slice(0, 4)) + '</span><span class="cn"><b>' + esc(m.name) + '</b><small>' + (i ? '이전 파일 · ' : '최신 · ') + kb(m.size) + ' · ' + stamp(m.at) + '</small></span><a class="dl" href="' + rawUrl(m) + '" download>원본 받기</a></div>').join('') : '';
  $('#scriptOpen').href = '#prompter/' + encodeURIComponent(a.name);
  $('#scriptList').innerHTML = segments(a).map(x => '<li><span class="tag">' + esc(x.tag) + '<small>' + esc(x.time) + '</small></span><div><p class="hq">' + esc(x.hostOnly ? '진행자: ' + x.host : x.host) + '</p>' + (x.ans ? '<p class="ha">' + fmt(x.ans) + '</p>' : '') + '</div></li>').join('');
}
function renderMedia(own) {
  const kind = mineTab, kit = kitOf(mineAuthor, kind), word = kind === 'video' ? '영상' : '사진';
  $('#mineDropT').textContent = mineAuthor + ' 선생님 ' + word + ' 올리기';
  $('#mineZip').disabled = !own.length; $('#mineZip').hidden = !own.length && !!kit.length;
  $('#kitZip').hidden = !(kit.length && kind === 'photo'); $('#kitZip').href = dl('downloads/photos.zip');
  const up = own.filter(m => (m.kind === 'video') === (kind === 'video')).sort((x, y) => (USES.indexOf(x.use) || 99) - (USES.indexOf(y.use) || 99) || x.at - y.at);
  $('#mineEmpty').hidden = !!(up.length || kit.length) || !mineLoaded;
  $('#mineEmptyT').innerHTML = '아직 ' + esc(mineAuthor) + ' 선생님이 올린 ' + word + '이 없어요.<br>교실 ' + word + ', 학생 산출물처럼 답변을 받쳐 줄 장면을 위에서 올려 주세요.';
  $('#mineGrid').innerHTML = up.map(m =>
    '<div class="mi" data-id="u:' + m.id + '" role="button" tabindex="0">' +
      '<div class="th">' + (m.thumb ? '<img src="' + tUrl(m) + '" alt="" loading="lazy">' : '<span class="ph">' + esc((m.name.split('.').pop() || '').toUpperCase()) + ' · 미리보기 없음</span>') +
      '<span class="badge">올린 ' + word + (m.use ? ' · ' + esc(useLabel(m.use)) : '') + '</span>' + (m.dur ? '<span class="dur">' + mmss(m.dur) + '</span>' : '') + '</div>' +
      '<div class="cap"><b>' + esc(m.name) + '</b><span>' + kb(m.size) + (m.w ? ' · ' + m.w + '×' + m.h : '') + ' · ' + stamp(m.at) + '</span>' +
      '<div class="use"><select data-use="' + m.id + '" aria-label="쓸 곳">' + USES.map(u => '<option value="' + u + '"' + (u === m.use ? ' selected' : '') + '>' + (u ? useLabel(u) + '에 쓰기' : '쓸 곳 고르기') + '</option>').join('') + '</select>' +
      '<a class="dl" href="' + fUrl(m, 1) + '" download title="받기" aria-label="받기">받기</a><button type="button" class="del" data-del="' + m.id + '">지우기</button></div></div></div>').join('') +
    kit.map(m => card(m)).join('');
}

/* ---------- 저자별 편집 큐시트: 기본 틀(대본에서) + 고친 내용(서버 #cue) + 올린 파일(#cuefile) ---------- */
const cueCache = {};
let cueSeg = 0, cueEdit = -1;
const segUse = tag => tag === '오프닝' ? '오프닝' : tag === '마무리' ? '마무리' : (/질문\s*(\d)/.exec(tag) || [])[1] ? 'Q' + /질문\s*(\d)/.exec(tag)[1] : '';
function baseCue(n) {
  if (n === KIT && M.guide && M.guide.length) return M.guide.map(g => ({ tag: g.tag, time: g.time, title: g.title, tip: g.tip, subs: g.subs || [], items: g.items || [] }));
  const a = S.find(x => x.name === n); if (!a) return [];
  const bold = t => (String(t || '').match(/\*\*(.+?)\*\*/g) || []).map(b => b.slice(2, -2)).slice(0, 3);
  const rows = [{ tag: '오프닝', time: '00:00~00:20', title: a.title || n + ' 선생님 인터뷰', tip: '', subs: [{ t: '『2027 대한민국 미래 교육 트렌드』 ' + n + ' 저자 인터뷰', n: '타이틀' }].concat(a.caption ? [{ t: a.caption, n: '자막 제안' }] : []) }];
  a.qs.forEach((q, i) => rows.push({ tag: '질문 ' + (i + 1), time: q.time || '', title: plain(q.q), tip: '', subs: bold(q.a).map(t => ({ t, n: '키워드' })) }));
  rows.push({ tag: '마무리', time: '04:50~05:00', title: '마무리 인사', tip: '', subs: [{ t: '『2027 대한민국 미래 교육 트렌드』 (뜨인돌)', n: '책 제목' }] });
  return rows;
}
const savedCue = n => mine.filter(m => m.author === n && isCueData(m)).sort((a, b) => b.at - a.at);
async function cueRows(n) {
  const s = savedCue(n)[0];
  if (!s) return { rows: baseCue(n), saved: null };
  if (!cueCache[s.id]) { try { cueCache[s.id] = await (await fetch(fUrl(s))).json(); } catch (e) { return { rows: baseCue(n), saved: null }; } }
  return { rows: cueCache[s.id].rows || baseCue(n), saved: s };
}
async function renderCue() {
  const n = mineAuthor;
  $('#cueDropT').textContent = n + ' 선생님 큐시트 파일 올리기';
  const files = mine.filter(m => m.author === n && isCueFile(m)).sort((a, b) => b.at - a.at);
  $('#cueFiles').innerHTML = files.length ? '<h4>올린 큐시트 파일</h4>' + files.map(m => '<div class="cfile"><span class="ext">' + esc((m.name.split('.').pop() || '').toUpperCase().slice(0, 4)) + '</span><span class="cn"><b>' + esc(m.name) + '</b><small>' + kb(m.size) + ' · ' + stamp(m.at) + '</small></span><a class="dl" href="' + fUrl(m, 1).replace(/name=[^&]*/, 'name=' + encodeURIComponent(m.name)) + '" download>받기</a><button type="button" class="del" data-cdel="' + m.id + '">지우기</button></div>').join('') : '';
  const { rows, saved } = await cueRows(n);
  if (n !== mineAuthor || mineTab !== 'cue') return;
  $('#cueReset').hidden = !saved;
  if (cueSeg >= rows.length) cueSeg = 0;
  $('#cueTabs').innerHTML = rows.map((r, i) => '<button type="button" class="chip" data-g="' + i + '" aria-pressed="' + (i === cueSeg) + '">' + esc(r.tag) + '</button>').join('') +
    (saved ? '<span class="cstamp">마지막 고침 ' + stamp(saved.at) + '</span>' : '');
  const r = rows[cueSeg]; if (!r) { $('#cueList').innerHTML = ''; return; }
  const use = segUse(r.tag);
  const media = (r.items || []).filter(id => byId[id]).map(id => card(byId[id], true))
    .concat(mediaOf(n).filter(m => use && m.use === use).map(m => '<div class="mi" data-id="u:' + m.id + '" role="button" tabindex="0"><div class="th">' + (m.thumb ? '<img src="' + tUrl(m) + '" alt="" loading="lazy">' : '<span class="ph">미리보기 없음</span>') + '<span class="badge">올린 자료</span>' + (m.dur ? '<span class="dur">' + mmss(m.dur) + '</span>' : '') + '</div><div class="cap"><b>' + esc(m.name) + '</b></div></div>'));
  const right = '<div class="gr">' + (media.length ? media.join('') : '<p class="gnone">이 구간에 붙일 자료가 아직 없어요. 사진·영상 칸에서 카드의 ‘쓸 곳’을 <b>' + esc(useLabel(use) || r.tag) + '</b>로 고르면 여기에 모여요.</p>') + '</div>';
  if (cueEdit === cueSeg) {
    $('#cueList').innerHTML = '<article class="gi"><form class="gl gedit" id="cueForm"><span class="tm">' + esc(r.tag) + ' 고치기</span>' +
      '<label>시간<input name="time" value="' + esc(r.time) + '"></label><label>장면 제목<input name="title" value="' + esc(r.title) + '"></label>' +
      '<label>편집 팁<textarea name="tip" rows="3">' + esc(r.tip) + '</textarea></label>' +
      '<label>자막 (한 줄에 하나 · 메모는 | 뒤에)<textarea name="subs" rows="5">' + esc((r.subs || []).map(x => x.t + (x.n ? ' | ' + x.n : '')).join('\n')) + '</textarea></label>' +
      '<div class="drow"><button type="button" class="btn btn-line btn-small" id="cueCancel">그만두기</button><button class="btn btn-cy btn-small">저장 · 모든 기기에 반영</button></div></form>' + right + '</article>';
    return;
  }
  $('#cueList').innerHTML = '<article class="gi"><div class="gl"><span class="tm">' + esc(r.tag) + (r.time ? ' · ' + esc(r.time) : '') + '</span><h3>' + esc(r.title) + '</h3>' + (r.tip ? '<p>' + esc(r.tip) + '</p>' : '<p class="muted2">편집 팁이 아직 없어요.</p>') +
    '<div class="subs">' + (r.subs || []).map(x => '<div class="sub"><span>' + esc(x.t) + (x.n ? '<small>' + esc(x.n) + '</small>' : '') + '</span><button type="button" data-copy="' + esc(x.t) + '">자막 복사</button></div>').join('') + '</div>' +
    '<button type="button" class="lnk gfix" id="cueFix">이 구간 고치기</button></div>' + right + '</article>';
}
$('#cueTabs').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { cueSeg = +b.dataset.g; cueEdit = -1; renderCue(); } });
$('#cueList').addEventListener('click', e => {
  if (e.target.id === 'cueFix') { cueEdit = cueSeg; renderCue(); }
  if (e.target.id === 'cueCancel') { cueEdit = -1; renderCue(); }
});
async function putCue(n, rows) {
  const old = savedCue(n), blob = new Blob([JSON.stringify({ author: n, rows })], { type: 'application/json' });
  const r = await withCode(() => sendFile(blob, { author: n, use: '#cue', name: 'cue.json', type: 'application/json', kind: 'photo' }));
  if (!r) return false;
  cueCache[r.id] = { author: n, rows };
  for (const o of old) { try { await api('/f/' + o.id, { method: 'DELETE' }); } catch (e) {} }
  await refreshMine(); return true;
}
$('#cueList').addEventListener('submit', async e => {
  e.preventDefault(); const f = new FormData(e.target), n = mineAuthor;
  const { rows } = await cueRows(n), next = rows.map(r => Object.assign({}, r));
  next[cueSeg] = Object.assign(next[cueSeg], { time: f.get('time').trim(), title: f.get('title').trim(), tip: f.get('tip').trim(),
    subs: f.get('subs').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [t, m] = l.split('|'); return { t: t.trim(), n: (m || '').trim() }; }) });
  const btn = e.target.querySelector('.btn-cy'); btn.disabled = true; btn.textContent = '저장하는 중…';
  try { if (await putCue(n, next)) { cueEdit = -1; toast(n + ' 선생님 큐시트를 저장했어요'); renderMineAuthors(); } else { btn.disabled = false; btn.textContent = '저장 · 모든 기기에 반영'; } }
  catch (er) { toast(er.message); btn.disabled = false; btn.textContent = '저장 · 모든 기기에 반영'; }
});
$('#cueReset').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '정말 되돌릴까요?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = '큐시트 처음 내용으로'; }, 3000); return; }
  b.dataset.sure = ''; b.textContent = '큐시트 처음 내용으로';
  const old = savedCue(mineAuthor); if (!old.length) return;
  try { const ok = await withCode(async () => { for (const o of old) await api('/f/' + o.id, { method: 'DELETE' }); return true; }); if (ok) { await refreshMine(); toast('처음 큐시트로 되돌렸어요'); } } catch (er) { toast(er.message); }
});
async function addCueFiles(files) {
  if (!files.length || !mineAuthor) return;
  if (!(await needCode())) return;
  const q = $('#cueQueue'), author = mineAuthor; let ok = 0; q.hidden = false;
  for (const f of files) {
    q.innerHTML = '<div class="qrow"><b>' + esc(author) + ' 선생님 큐시트 올리는 중 · ' + (ok + 1) + '/' + files.length + '</b><span>' + esc(f.name) + '</span></div>';
    try { await withCode(() => sendFile(f, { author, use: '#cuefile', name: f.name, type: f.type, kind: 'photo' }, () => {})); ok++; } catch (e) { toast(f.name + ': ' + e.message); }
  }
  q.hidden = true; $('#cueFile').value = ''; await refreshMine(); toast('큐시트 파일 ' + ok + '개를 올렸어요');
}
$('#cueFile').addEventListener('change', e => addCueFiles([...e.target.files]));
dropZone($('#cueDrop'), addCueFiles);
$('#cueFiles').addEventListener('click', async e => {
  const d = e.target.closest('[data-cdel]'); if (!d) return;
  if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = '정말 지울까요?'; setTimeout(() => { d.dataset.sure = ''; d.textContent = '지우기'; }, 3000); return; }
  try { const r = await withCode(() => api('/f/' + d.dataset.cdel, { method: 'DELETE' })); if (r) { await refreshMine(); toast('지웠어요'); } } catch (er) { toast(er.message); }
});
$('#scriptUp').addEventListener('click', () => $('#scriptFile').click());
$('#cuePrompter').addEventListener('click', () => { const i = S.findIndex(a => a.name === mineAuthor); if (i >= 0) { P.author = i; saveP(); renderSetup(); } });
$('#mineAuthors').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; const g = e.target.closest('[data-go]'); mineAuthor = b.dataset.n; if (g) mineTab = g.dataset.go; cueSeg = 0; cueEdit = -1; renderMineAuthors(); $('.mpanel').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
$('#mineTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { mineTab = b.dataset.t; cueEdit = -1; renderMineAuthors(); } });
mineReady = true;
$('#mineFile').addEventListener('change', e => addMine([...e.target.files]));
dropZone($('#mineDrop'), addMine);
$('#mineGrid').addEventListener('change', async e => {
  const s = e.target.closest('[data-use]'); if (!s) return; const m = mine.find(x => x.id === s.dataset.use), prev = m.use;
  try { const r = await withCode(() => api('/m/' + m.id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ use: s.value }) }));
    if (!r) { s.value = prev; return; } m.use = r.use; renderMineAuthors(); toast(useLabel(m.use) + '에 쓸 자료로 표시했어요'); }
  catch (er) { s.value = prev; toast(er.message); }
});
$('#mineGrid').addEventListener('click', async e => {
  const d = e.target.closest('[data-del]');
  if (d) {
    e.stopPropagation();
    if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = '정말 지울까요?'; setTimeout(() => { d.dataset.sure = ''; d.textContent = '지우기'; }, 3000); return; }
    try { const r = await withCode(() => api('/f/' + d.dataset.del, { method: 'DELETE' })); if (r) { await refreshMine(); toast('지웠어요'); } } catch (er) { toast(er.message); }
    return;
  }
  if (e.target.closest('.use')) e.stopPropagation();
}, true);
$('#mineGrid').addEventListener('keydown', e => { const c = e.target.closest('.mi'); if (c && (e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); openLb(c.dataset.id); } });
function zipName(m) {
  const own = mediaOf(m.author).sort((a, b) => a.at - b.at), i = own.indexOf(m);
  const ext = (m.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
  const base = m.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  return [m.author, m.use || '기타', (m.kind === 'video' ? 'V' : 'P') + String(i + 1).padStart(2, '0'), base].join('_') + ext;
}
/* 압축 없이 묶는 zip (사진·영상은 이미 압축돼 있어 이게 가장 빠르다) */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function makeZip(entries) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const { name, blob } of entries) {
    const data = new Uint8Array(await blob.arrayBuffer()), nm = enc.encode(name), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    parts.push(h, nm, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(c, nm); off += 30 + nm.length + data.length;
  }
  const csize = central.reduce((s, p) => s + p.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(central, [e]), { type: 'application/zip' });
}
$('#mineZip').addEventListener('click', async () => {
  const own = mediaOf(mineAuthor).sort((a, b) => (USES.indexOf(a.use) || 99) - (USES.indexOf(b.use) || 99) || a.at - b.at);
  if (!own.length) return;
  const b = $('#mineZip'); b.disabled = true;
  try {
    const list = [];
    for (const [i, m] of own.entries()) { b.textContent = '받는 중 ' + (i + 1) + '/' + own.length; list.push({ name: zipName(m), blob: await (await fetch(fUrl(m))).blob() }); }
    list.push({ name: '_읽어주세요.txt', blob: new Blob(['﻿' + mineAuthor + ' 선생님 자료 ' + own.length + '개\r\n파일 이름: 저자_쓸곳(오프닝·Q1~Q5·마무리·기타)_번호_원래이름\r\n\r\n' + own.map((m, i) => list[i].name + '  ← ' + useLabel(m.use)).join('\r\n') + '\r\n\r\n1219 저자 인터뷰 촬영 키트 · ' + SITE + '\r\n'], { type: 'text/plain' }) });
    b.textContent = '묶는 중…';
    const z = await makeZip(list), a = document.createElement('a');
    a.href = URL.createObjectURL(z); a.download = '1219_' + mineAuthor + '_자료.zip'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    toast('ZIP을 만들었어요');
  } catch (e) { toast('ZIP을 만들지 못했어요'); }
  b.disabled = false; b.textContent = '올린 자료 ZIP으로 받기';
});
function openMineLb(id) {
  const m = mine.find(x => x.id === id); if (!m) return;
  lbCur = { name: zipName(m) };
  $('#lbMedia').innerHTML = m.kind === 'video' ? '<video src="' + fUrl(m) + '" ' + (m.thumb ? 'poster="' + tUrl(m) + '" ' : '') + 'controls autoplay playsinline></video>' : (m.thumb ? '<img src="' + fUrl(m) + '" alt="">' : '<p style="color:#fff;padding:40px">브라우저에서 미리 볼 수 없는 형식이에요. 받아서 열어 주세요.</p>');
  $('#lbT').textContent = m.author + ' · ' + m.name;
  $('#lbD').textContent = m.author + ' 선생님이 올린 자료예요. ' + useLabel(m.use) + '에 쓸 자료로 표시돼 있어요.';
  $('#lbMeta').innerHTML = [['저자', m.author], ['크기', m.w ? m.w + '×' + m.h + (m.dur ? ' · ' + mmss(m.dur) : '') : '-'], ['용량', kb(m.size)], ['쓸 곳', useLabel(m.use)], ['올린 때', stamp(m.at)]].map(([a, b]) => '<dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd>').join('');
  const a = $('#lbDl'); a.href = fUrl(m, 1); a.setAttribute('download', lbCur.name); a.removeAttribute('target'); a.textContent = '원본 받기';
  $('#lb').hidden = false; $('#lbX').focus();
}
$('#mineRetry').addEventListener('click', refreshMine);
window.addEventListener('hashchange', () => { if (location.hash === '#mine' || OLD[location.hash.slice(1)]) refreshMine(); });
refreshMine();

/* ---------- 크게 보기 ---------- */
let lbCur = null;
function openLb(id) {
  if (String(id).startsWith('u:')) return openMineLb(id.slice(2));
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
renderMineAuthors();
route();
syncScripts(true);
/* 들어올 때마다(새로고침 포함): 김성곤 교수님 인사 + 축하 효과 */
(function hello() {
  const h = $('#hello'), cv = $('#helloFx'), cx = cv.getContext('2d');
  const C = ['#00A2D3', '#7FDBF6', '#1f3460', '#c4142d', '#ffffff', '#060606'];
  let parts = [], raf = 0;
  const burst = (x, y, n, power) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = power * (.35 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * .5, r: 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, c: C[i % C.length], s: Math.random() < .3 ? 2 : Math.random() < .5 ? 1 : 0, life: 1 }); } };
  const tick = () => {
    const w = cv.width = innerWidth * devicePixelRatio, ht = cv.height = innerHeight * devicePixelRatio;
    cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); cx.clearRect(0, 0, w, ht);
    parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 30);
    parts.forEach(p => { p.vy += .16; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .006;
      cx.save(); cx.globalAlpha = Math.min(1, p.life * 2); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.s === 2) { cx.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? p.r * .38 : p.r; cx.lineTo(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr); } cx.fill(); }
      else if (p.s === 1) { cx.beginPath(); cx.arc(0, 0, p.r * .45, 0, 7); cx.fill(); }
      else cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      cx.restore(); });
    raf = parts.length && !h.hidden ? requestAnimationFrame(tick) : 0;
  };
  const go = () => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = $('#hello .hl-ph').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    burst(x, y, 90, 11); setTimeout(() => { burst(innerWidth * .12, innerHeight * .9, 45, 13); burst(innerWidth * .88, innerHeight * .9, 45, 13); }, 380);
    setTimeout(() => burst(x, y, 50, 8), 900);
    if (!raf) raf = requestAnimationFrame(tick); };
  const close = () => { h.hidden = true; parts = []; };
  $('#helloX').addEventListener('click', close);
  h.addEventListener('click', e => { if (e.target === h) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !h.hidden) close(); });
  $('#hello .hl-ph').addEventListener('click', go);
  setTimeout(() => { h.hidden = false; $('#helloX').focus(); setTimeout(go, 250); }, 300);
})();
}
