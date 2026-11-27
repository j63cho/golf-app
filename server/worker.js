// 내 골프 — Claude 중간 서버 (Cloudflare Worker) · 판 2
// 키는 Cloudflare의 비밀 값 ANTHROPIC_API_KEY에, 입장 코드는 비밀 값 CODES에 둡니다.
// CODES 예: jae-7391,friend1-5528   (쉼표로 구분, 사람마다 하나)

const ORIGINS = ['https://j63cho.github.io'];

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
  {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Golf-Code',
      'Vary': 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return new Response('내 골프 Claude 서버가 켜져 있습니다.', { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });
    if (!ORIGINS.includes(origin)) return json({ error: '골프앱에서 온 요청이 아닙니다' }, 403, cors);

    const codes = String(env.CODES || '').split(',').map(s => s.trim()).filter(Boolean);
    let code = req.headers.get('X-Golf-Code') || ''; try { code = decodeURIComponent(code).trim(); } catch (e) {}
    if (!code || !codes.includes(code)) return json({ error: '입장 코드가 맞지 않습니다' }, 401, cors);

    const raw = await req.text();
    if (raw.length > 4000000) return json({ error: '보내는 내용이 너무 큽니다' }, 413, cors);
    let body;
    try { body = JSON.parse(raw); } catch (e) { return json({ error: '요청 모양이 잘못되었습니다' }, 400, cors); }
    if (!Array.isArray(body.messages)) return json({ error: 'messages가 없습니다' }, 400, cors);

    const payload = {
      model: body.quick ? 'claude-haiku-5-5' : 'claude-sonnet-5-5',
      max_tokens: Math.min(Number(body.max_tokens) || 800, 1500),
      messages: body.messages
    };
    if (typeof body.system === 'string') payload.system = body.system;

    const key = String(env.ANTHROPIC_API_KEY || '').trim();
    if (!key) return json({ error: 'Cloudflare에 ANTHROPIC_API_KEY가 없습니다' }, 500, cors);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    return new Response(await r.text(), { status: r.status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
  }
}

function json(o, status, h) {
  return new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
}
