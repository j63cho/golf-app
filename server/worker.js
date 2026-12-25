// 내 골프 — Claude 중간 서버 (Cloudflare Worker) · 판 5 (생각 자리 넉넉히 + 애플워치 샷 받기)
// Cloudflare 비밀 값(Secret) 세 가지 — 값은 코드에 절대 쓰지 않습니다.
//   ANTHROPIC_API_KEY : Claude API 키
//   CODES             : 입장 코드 (쉼표로 구분, 사람마다 하나)
//   BOOK_KEY          : 책 자물쇠 열쇠 (GitHub의 books 폴더는 잠긴 파일만 있음)
// 저장 칸(KV namespace) 한 가지 — 애플워치 샷을 잠깐 맡아 둠. 없어도 나머지는 그대로 됨.
//   SHOTS             : Workers KV 묶기(Binding) 이름

const ORIGINS = ['https://j63cho.github.io'];
const BOOKS = 'https://raw.githubusercontent.com/j63cho/golf-app/main/books/';

export default {
  async fetch(req, env) {
    try { return await handle(req, env); }
    catch (e) {
      const origin = req.headers.get('Origin') || '';
      return json({ error: '서버 안 오류: ' + (e && e.message || e) }, 500, { 'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'Vary': 'Origin' });
    }
  }
};

async function handle(req, env) {
  const origin = req.headers.get('Origin') || '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Golf-Code',
    'Vary': 'Origin'
  };
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const url = new URL(req.url);
  if (url.pathname === '/shot') return shot(req, env, url);   // 애플워치 단축어가 부르는 곳 (골프앱이 아니라 워치에서 옴)
  if (req.method !== 'POST') return new Response('내 골프 Claude 서버가 켜져 있습니다. (판 5)', { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
  if (!ORIGINS.includes(origin)) return json({ error: '골프앱에서 온 요청이 아닙니다' }, 403, cors);

  const codes = String(env.CODES || '').split(',').map(s => s.trim()).filter(Boolean);
  let code = req.headers.get('X-Golf-Code') || ''; try { code = decodeURIComponent(code).trim(); } catch (e) {}
  if (!code || !codes.includes(code)) return json({ error: '입장 코드가 맞지 않습니다' }, 401, cors);

  const raw = await req.text();
  if (raw.length > 4000000) return json({ error: '보내는 내용이 너무 큽니다' }, 413, cors);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ error: '요청 모양이 잘못되었습니다' }, 400, cors); }

  if (body.op === 'book') return book(String(body.name || ''), env, cors);
  if (body.op === 'wshots') {   // 골프앱이 워치 샷을 받아 감
    if (!env.SHOTS) return json({ error: '서버에 샷 저장 칸(KV 묶기 이름 SHOTS)이 없습니다' }, 501, cors);
    const all = JSON.parse((await env.SHOTS.get(await shotKey(code))) || '[]'), since = Number(body.since) || 0;
    return json({ shots: all.filter(s => s.t > since), n: all.length }, 200, cors);
  }

  if (!Array.isArray(body.messages)) return json({ error: 'messages가 없습니다' }, 400, cors);
  const payload = {
    model: body.quick ? 'claude-haiku-5-5' : 'claude-sonnet-5-5',
    // 새 모델은 답하기 전에 생각을 하고, 그 생각도 max_tokens에 들어감 → 글 몫에 생각 몫을 더함
    max_tokens: Math.min(Number(body.max_tokens) || 800, 3000) + (body.quick ? 0 : 5000),
    messages: body.messages
  };
  if (body.quick) payload.thinking = { type: 'disabled' };
  else payload.output_config = { effort: 'low' };
  if (typeof body.system === 'string') payload.system = body.system;

  const key = String(env.ANTHROPIC_API_KEY || '').trim();
  if (!key) return json({ error: 'Cloudflare에 ANTHROPIC_API_KEY가 없습니다' }, 500, cors);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return new Response(await r.text(), { status: r.status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
}

// 책: GitHub에서 잠긴 파일을 받아 BOOK_KEY로 열어 줌
async function book(name, env, cors) {
  if (!/^[a-z0-9-]+\.bin$/.test(name)) return json({ error: '책 파일 이름이 잘못되었습니다' }, 400, cors);
  const k64 = String(env.BOOK_KEY || '').trim();
  if (!k64) return json({ error: 'Cloudflare에 BOOK_KEY가 없습니다' }, 500, cors);
  const g = await fetch(BOOKS + name, { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!g.ok) return json({ error: '책 파일을 찾지 못했습니다 (' + g.status + ')' }, 404, cors);
  const buf = new Uint8Array(await g.arrayBuffer());
  let plain;
  try {
    const kb = Uint8Array.from(atob(k64), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', kb, 'AES-GCM', false, ['decrypt']);
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12));
  } catch (e) { return json({ error: 'BOOK_KEY가 맞지 않습니다' }, 500, cors); }
  const img = /-(\d+|cover)\.bin$/.test(name);
  return new Response(plain, { headers: { ...cors, 'Content-Type': img ? 'image/webp' : 'application/json; charset=utf-8' } });
}

function json(o, status, h) {
  return new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
}

// 애플워치 샷: /shot?code=입장코드&lat=..&lon=..(&club=..) — 단축어가 부름. 입장 코드가 맞아야 받음.
async function shotKey(code) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return 'w:' + [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function shot(req, env, url) {
  const txt = (s, st) => new Response(s, { status: st || 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  let b = {};
  if (req.method === 'POST') { try { b = JSON.parse(await req.text()); } catch (e) { b = {}; } }
  const q = k => (b[k] != null ? String(b[k]) : (url.searchParams.get(k) || ''));
  const codes = String(env.CODES || '').split(',').map(s => s.trim()).filter(Boolean);
  const code = (req.headers.get('X-Golf-Code') || q('code')).trim();
  if (!code || !codes.includes(code)) return txt('입장 코드가 맞지 않습니다', 401);
  if (!env.SHOTS) return txt('서버에 샷 저장 칸(SHOTS)이 없습니다', 501);
  const lat = parseFloat(q('lat')), lon = parseFloat(q('lon'));
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || (lat === 0 && lon === 0)) return txt('위치가 없습니다', 400);
  const key = await shotKey(code), all = JSON.parse((await env.SHOTS.get(key)) || '[]'), now = Date.now();
  const last = all[all.length - 1];
  if (last && now - last.t < 8000) return txt('방금 기록했습니다 (' + all.length + ')');   // 두 번 눌림 막기
  all.push({ lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6, t: now, club: q('club').slice(0, 12) || undefined });
  await env.SHOTS.put(key, JSON.stringify(all.slice(-300)), { expirationTtl: 60 * 60 * 24 * 14 });   // 2주 뒤 저절로 지움
  return txt('샷 기록 ' + all.length);
}
