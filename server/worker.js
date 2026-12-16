// 1219 저자 인터뷰 촬영 키트 · 저자 자료함 서버 (Cloudflare Worker + R2 바인딩 B, 비밀값 UPLOAD_CODE)
// 파일: files/<id>/<이름>  썸네일: thumbs/<id>.jpg  정보: meta/<id>.json
const ORIGINS = [/^https?:\/\/1219yt\.dumokquoka\.com$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/, /\.claudeusercontent\.com$/, /^https:\/\/claude\.ai$/];
const MAX_SIMPLE = 95 * 1024 * 1024;

function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.some(r => r.test(o)) ? o : 'https://1219yt.dumokquoka.com',
    'Access-Control-Allow-Methods': 'GET,HEAD,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Code,X-Meta,Range',
    'Access-Control-Expose-Headers': 'Content-Length,Content-Range,Accept-Ranges',
    'Access-Control-Max-Age': '86400', Vary: 'Origin'
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req) } });
const err = (req, msg, status = 400) => json(req, { error: msg }, status);
const clean = s => String(s || '').replace(/[\u0000-\u001f\\/:*?"<>|]/g, '_').trim().slice(0, 80);
const newId = () => Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);

async function readMeta(env, id) { const o = await env.B.get('meta/' + id + '.json'); return o ? o.json() : null; }
async function writeMeta(env, m) { await env.B.put('meta/' + m.id + '.json', JSON.stringify(m), { httpMetadata: { contentType: 'application/json' } }); }
function metaFrom(h) {
  let m = {}; try { m = JSON.parse(decodeURIComponent(h || '')); } catch (e) {}
  const kind = m.kind === 'video' ? 'video' : 'photo';
  return { author: clean(m.author), use: clean(m.use), name: clean(m.name) || 'file', type: String(m.type || '').slice(0, 60), kind,
    w: +m.w || 0, h: +m.h || 0, dur: +m.dur || 0, note: String(m.note || '').slice(0, 300) };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, method = req.method;
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const authed = () => env.UPLOAD_CODE && req.headers.get('X-Code') === env.UPLOAD_CODE;

    if (p === '/' || p === '/health') return json(req, { ok: true, service: '1219 author files' });

    if (p === '/check' && method === 'POST') return authed() ? json(req, { ok: true }) : err(req, '업로드 코드가 맞지 않아요', 401);

    // 목록
    if (p === '/list' && method === 'GET') {
      const out = []; let cursor;
      do {
        const l = await env.B.list({ prefix: 'meta/', cursor, limit: 1000 });
        out.push(...l.objects.map(o => o.key)); cursor = l.truncated ? l.cursor : null;
      } while (cursor);
      const items = (await Promise.all(out.map(k => env.B.get(k).then(o => o && o.json()).catch(() => null)))).filter(m => m && m.done);
      items.sort((a, b) => a.at - b.at);
      return json(req, { items });
    }

    // 파일·썸네일 내려받기 (Range 지원)
    let m = /^\/(f|t)\/([a-z0-9]+)$/.exec(p);
    if (m && (method === 'GET' || method === 'HEAD')) {
      const meta = await readMeta(env, m[2]); if (!meta) return err(req, '없는 파일이에요', 404);
      const key = m[1] === 't' ? 'thumbs/' + meta.id + '.jpg' : meta.key;
      const obj = await env.B.get(key, { range: req.headers, onlyIf: req.headers });
      if (!obj) return err(req, '없는 파일이에요', 404);
      const h = new Headers(cors(req)); obj.writeHttpMetadata(h);
      h.set('ETag', obj.httpEtag); h.set('Accept-Ranges', 'bytes');
      h.set('Cache-Control', m[1] === 't' ? 'public, max-age=86400' : 'public, max-age=3600');
      if (m[1] === 'f' && url.searchParams.get('dl')) h.set('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(url.searchParams.get('name') || meta.name));
      if (!('body' in obj)) return new Response(null, { status: 304, headers: h });
      let status = 200;
      if (obj.range && req.headers.get('Range')) {
        const off = obj.range.offset || 0, len = obj.range.length != null ? obj.range.length : obj.size - off;
        h.set('Content-Range', 'bytes ' + off + '-' + (off + len - 1) + '/' + obj.size); h.set('Content-Length', len); status = 206;
      } else h.set('Content-Length', obj.size);
      return new Response(method === 'HEAD' ? null : obj.body, { status, headers: h });
    }

    // 프롬프터 대본 (모든 기기가 같은 최신본을 본다)
    if (p === '/scripts' && method === 'GET') {
      const o = await env.B.get('scripts/current.json');
      return json(req, o ? await o.json() : { authors: [] });
    }

    if (!authed()) return err(req, '업로드 코드가 필요해요', 401);

    if (p === '/scripts' && method === 'PUT') {
      const b = await req.json().catch(() => null);
      if (!b || !Array.isArray(b.authors)) return err(req, '대본 형식이 아니에요');
      const body = JSON.stringify({ authors: b.authors.slice(0, 60), file: String(b.file || '').slice(0, 120), at: Date.now() });
      if (body.length > 2e6) return err(req, '대본이 너무 커요', 413);
      const old = await env.B.get('scripts/current.json');
      if (old) await env.B.put('scripts/history/' + Date.now() + '.json', await old.text());
      await env.B.put('scripts/current.json', body, { httpMetadata: { contentType: 'application/json' } });
      return json(req, JSON.parse(body));
    }

    // 한 번에 올리기 (95MB 이하)
    if (p === '/upload' && method === 'POST') {
      const info = metaFrom(req.headers.get('X-Meta'));
      if (!info.author) return err(req, '저자를 골라 주세요');
      const len = +req.headers.get('Content-Length') || 0;
      if (len > MAX_SIMPLE) return err(req, '큰 파일은 나눠 올려야 해요', 413);
      const id = newId(), key = 'files/' + id + '/' + info.name;
      const o = await env.B.put(key, req.body, { httpMetadata: { contentType: info.type || 'application/octet-stream' } });
      const meta = { id, key, ...info, size: o.size, at: Date.now(), done: true };
      await writeMeta(env, meta);
      return json(req, meta);
    }
    // 나눠 올리기: 시작 → 조각 → 마무리
    if (p === '/mpu/create' && method === 'POST') {
      const info = metaFrom(req.headers.get('X-Meta'));
      if (!info.author) return err(req, '저자를 골라 주세요');
      const id = newId(), key = 'files/' + id + '/' + info.name;
      const up = await env.B.createMultipartUpload(key, { httpMetadata: { contentType: info.type || 'application/octet-stream' } });
      await writeMeta(env, { id, key, ...info, size: 0, at: Date.now(), done: false, uploadId: up.uploadId });
      return json(req, { id, uploadId: up.uploadId });
    }
    m = /^\/mpu\/([a-z0-9]+)\/(\d+)$/.exec(p);
    if (m && method === 'PUT') {
      const meta = await readMeta(env, m[1]); if (!meta || meta.done) return err(req, '올리기를 다시 시작해 주세요', 404);
      const up = env.B.resumeMultipartUpload(meta.key, meta.uploadId);
      const part = await up.uploadPart(+m[2], req.body);
      return json(req, part);
    }
    m = /^\/mpu\/([a-z0-9]+)\/complete$/.exec(p);
    if (m && method === 'POST') {
      const meta = await readMeta(env, m[1]); if (!meta) return err(req, '없는 올리기예요', 404);
      const { parts } = await req.json();
      const o = await env.B.resumeMultipartUpload(meta.key, meta.uploadId).complete(parts);
      Object.assign(meta, { size: o.size, done: true }); delete meta.uploadId;
      await writeMeta(env, meta);
      return json(req, meta);
    }
    // 썸네일
    m = /^\/t\/([a-z0-9]+)$/.exec(p);
    if (m && method === 'PUT') {
      const meta = await readMeta(env, m[1]); if (!meta) return err(req, '없는 파일이에요', 404);
      await env.B.put('thumbs/' + meta.id + '.jpg', req.body, { httpMetadata: { contentType: 'image/jpeg' } });
      meta.thumb = true; await writeMeta(env, meta);
      return json(req, meta);
    }
    // 정보 고치기 (쓸 곳·메모)
    m = /^\/m\/([a-z0-9]+)$/.exec(p);
    if (m && method === 'POST') {
      const meta = await readMeta(env, m[1]); if (!meta) return err(req, '없는 파일이에요', 404);
      const b = await req.json().catch(() => ({}));
      if ('use' in b) meta.use = clean(b.use);
      if ('note' in b) meta.note = String(b.note || '').slice(0, 300);
      if ('author' in b && clean(b.author)) meta.author = clean(b.author);
      await writeMeta(env, meta);
      return json(req, meta);
    }
    // 지우기
    m = /^\/f\/([a-z0-9]+)$/.exec(p);
    if (m && method === 'DELETE') {
      const meta = await readMeta(env, m[1]); if (!meta) return err(req, '없는 파일이에요', 404);
      if (meta.uploadId) { try { await env.B.resumeMultipartUpload(meta.key, meta.uploadId).abort(); } catch (e) {} }
      await env.B.delete([meta.key, 'thumbs/' + meta.id + '.jpg', 'meta/' + meta.id + '.json']);
      return json(req, { ok: true });
    }
    return err(req, '없는 주소예요', 404);
  }
};
