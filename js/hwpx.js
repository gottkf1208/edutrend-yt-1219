/* hwpx(한글) · txt 인터뷰 대본을 브라우저 안에서 읽어 출연자별로 나눈다. 서버로 보내지 않는다. */
(function () {
'use strict';

/* ---- zip 읽기 (hwpx는 zip) ---- */
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}
async function unzip(buf, want) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip 아님');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder(), files = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + xl + cl;
    if (!want(name)) continue;
    const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const raw = u8.subarray(ds, ds + csize);
    files[name] = dec.decode(method === 8 ? await inflate(raw) : raw);
  }
  return files;
}

/* ---- hwpx → 문단 줄 (굵은 글씨는 **…**) ---- */
const HP = 'http://www.hancom.co.kr/hwpml/2011/paragraph', HH = 'http://www.hancom.co.kr/hwpml/2011/head';
function boldIds(headerXml) {
  const ids = new Set(); if (!headerXml) return ids;
  const doc = new DOMParser().parseFromString(headerXml, 'application/xml');
  [...doc.getElementsByTagNameNS(HH, 'charPr')].forEach(c => { if (c.getElementsByTagNameNS(HH, 'bold').length) ids.add(c.getAttribute('id')); });
  return ids;
}
function sectionLines(xml, bold) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const lines = [];
  // 표 안 문단까지 문서 순서대로. 다른 문단 안에 든 문단(표 셀)은 그 문단 줄로 따로 뽑힌다.
  [...doc.getElementsByTagNameNS(HP, 'p')].forEach(p => {
    let txt = '';
    [...p.children].forEach(run => {
      if (run.localName !== 'run') return;
      let s = '';
      [...run.children].forEach(c => { if (c.localName === 't') s += c.textContent; });
      if (!s) return;
      txt += bold.has(run.getAttribute('charPrIDRef')) && s.trim() ? '**' + s + '**' : s;
    });
    txt = txt.replace(/\*\*\*\*/g, '');
    if (txt.trim()) lines.push(txt);
  });
  return lines;
}
async function hwpxLines(buf) {
  const files = await unzip(buf, n => /^Contents\/(section\d+|header)\.xml$/.test(n));
  const secs = Object.keys(files).filter(n => /section\d+/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  if (!secs.length) throw new Error('본문(section)을 찾지 못했어요');
  const bold = boldIds(files['Contents/header.xml']);
  return secs.flatMap(s => sectionLines(files[s], bold));
}

/* ---- 줄 → 출연자별 대본 ---- */
const strip = s => s.replace(/\*\*/g, '');
const after = s => s.replace(/^[^:：]*[:：]\s*/, '').trim();
function parse(lines) {
  const authors = []; let cur = null, mode = null, q = null;
  for (const raw of lines) {
    const l = raw.trim(), t = strip(l).trim();
    if (!t) continue;
    let m = /^(.+?)\s*저자\s*인터뷰$/.exec(t);
    if (m && !/계속$/.test(t)) { cur = { name: m[1].trim(), qs: [] }; authors.push(cur); mode = 'title'; continue; }
    if (!cur) continue;
    if (/계속$/.test(t) && /저자\s*인터뷰/.test(t)) continue;
    if (mode === 'title') { cur.title = t.replace(/\s*\([^)]*(수정|편집)[^)]*\)\s*$/, ''); mode = 'src'; continue; }
    if (mode === 'src' && /^원고\s*[:：]/.test(t)) { const v = after(t); const c = v.split(/\s*\/\s*사례\s*[:：]\s*/); cur.source = c[0]; if (c[1]) cur.case = c[1]; mode = null; continue; }
    if (/진행자\s*오프닝/.test(t)) { mode = 'open'; continue; }
    m = /^(?:(\d{1,2}:\d\d\s*[~∼-]\s*\d{1,2}:\d\d)\s*)?질문\s*(\d+)\s*$/.exec(t);
    if (m) { q = { time: m[1] ? m[1].replace(/\s/g, '').replace(/[∼-]/, '~') : '' }; cur.qs.push(q); mode = 'q'; continue; }
    if (/진행자\s*마무리/.test(t)) { mode = 'close'; continue; }
    if (/^선택\s*꼬리\s*질문$/.test(t)) { mode = 'tail'; continue; }
    if (/^자막\s*제안\s*[:：]/.test(t)) { cur.caption = after(t); mode = null; continue; }
    if (/^사례\s*[:：]/.test(t)) { cur.case = after(t); continue; }
    if (/^(근거\s*원고|https?:)/.test(t)) { mode = null; continue; }
    if (mode === 'open') { cur.opening = (cur.opening ? cur.opening + ' ' : '') + t; continue; }
    if (mode === 'q' && /^진행자\s*[:：]/.test(t)) { q.q = after(t); continue; }
    if (mode === 'q' && /^(답변\s*예시|답변)\s*[:：]/.test(t)) { q.a = l.replace(/^\s*(\*\*)?\s*(?:답변\s*예시|답변)\s*[:：]\s*(\*\*)?\s*/, (x, b1, b2) => (b1 && !b2 ? '**' : '')).trim(); mode = 'a'; continue; }
    if (mode === 'a') { q.a += ' ' + l; continue; }
    if (mode === 'close') { cur.closing = (cur.closing ? cur.closing + ' ' : '') + t; continue; }
    if (mode === 'tail') { cur.tail = t; mode = null; continue; }
  }
  // 굵은 글씨가 정의·핵심어에만 쓰였을 때만 살린다 (문단 전체가 굵으면 지운다)
  authors.forEach(a => a.qs.forEach(x => {
    if (!x.a) return;
    const b = (x.a.match(/\*\*(.+?)\*\*/g) || []).join('').length;
    if (b > x.a.length * 0.6) x.a = strip(x.a);
  }));
  return authors.filter(a => a.qs.length);
}

async function read(file) {
  const name = file.name || '대본';
  let lines;
  if (/\.hwpx$/i.test(name)) lines = await hwpxLines(await file.arrayBuffer());
  else if (/\.(txt|md)$/i.test(name)) lines = (await file.text()).split(/\r?\n/);
  else if (/\.hwp$/i.test(name)) throw new Error('.hwp는 읽을 수 없어요. 한글에서 ‘다른 이름으로 저장 → HWPX’로 바꿔 올려 주세요');
  else throw new Error('hwpx 또는 txt 파일을 올려 주세요');
  const authors = parse(lines);
  if (!authors.length) throw new Error('“OOO 저자 인터뷰” 제목과 “질문 1” 형식을 찾지 못했어요');
  return authors;
}
window.YTHwpx = { read, parse, hwpxLines };
})();
