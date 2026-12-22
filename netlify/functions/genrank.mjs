// GenRank API 프록시 (Netlify Function)
// 브라우저는 /api/genrank 를 부르고, 이 함수가 서버에서 GenRank API v2를 부릅니다.
// API 키는 Netlify 사이트 설정의 환경 변수 GENRANK_API_KEY 에만 있고, 페이지나 저장소에는 없습니다.
//
// 하루 호출 한도(100번) 대비:
// 1) 받은 값을 Netlify Blobs에 저장해 두고, 12시간 안에는 GenRank를 다시 부르지 않습니다. (한 번 새로 받을 때 5번 호출)
// 2) 하루 호출 수를 세어 80번이 넘으면 그날은 더 부르지 않고 저장해 둔 값을 줍니다.
// 3) GenRank가 429(한도 초과)나 다른 오류를 주면, 저장해 둔 마지막 값을 stale:true 로 돌려줍니다.
// 4) 저장해 둔 값도 없으면 503을 주고, 게임은 페이지에 넣어 둔 값으로 그대로 돌아갑니다.
// 그 위에 CDN 캐시(6시간)가 한 겹 더 있습니다.

const BASE = 'https://www.genrank.com/api/v2';
const SECTORS = {
  ramen: 'products-food-instant',
  coffee: 'products-food-coffee',
  dining: 'services-restaurant-brands',
  shoes: 'products-fashion-shoes',
  snacks: 'products-food-snacks'
};
const WEEKS = 9;
const TOP = 15;
const FRESH_MS = 12 * 3600 * 1000;
const DAILY_CAP = 80;
const CALLS_PER_REFRESH = Object.keys(SECTORS).length;

async function store() {
  try {
    const { getStore } = await import('@netlify/blobs');
    return getStore('genrank');
  } catch { return null; }
}

async function fetchAll(key) {
  const out = { source: 'GenRank.com', fetched_at: new Date().toISOString(), sectors: {} };
  for (const [id, cat] of Object.entries(SECTORS)) {
    const url = `${BASE}/categories/${encodeURIComponent(cat)}/history?language=ko&weeks=${WEEKS}&top=${TOP}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) { const e = new Error(`${cat}: HTTP ${res.status}`); e.status = res.status; throw e; }
    const h = await res.json();
    out.sectors[id] = {
      category: cat,
      weeks: (h.weeks || []).map(w => w.week_start),
      entities: (h.entities || []).map(e => ({ id: e.id, slug: e.slug, name: e.name })),
      points: (h.points || []).map(p => ({ w: p.week_start, e: p.entity_id, s: p.score }))
    };
  }
  return out;
}

export default async () => {
  const key = process.env.GENRANK_API_KEY;
  const st = await store();
  let saved = null;
  if (st) { try { saved = await st.get('latest', { type: 'json' }); } catch {} }
  const age = saved && saved.fetched_at ? Date.now() - Date.parse(saved.fetched_at) : Infinity;

  // 저장해 둔 값이 아직 새것이면 GenRank를 부르지 않음
  if (saved && age < FRESH_MS) return json({ ...saved, stale: false, from: 'saved' }, 200, LONG);

  const day = new Date().toISOString().slice(0, 10);
  let used = 0;
  if (st) { try { used = Number(await st.get(`calls-${day}`)) || 0; } catch {} }
  const overCap = used + CALLS_PER_REFRESH > DAILY_CAP;

  if (key && !overCap) {
    try {
      if (st) { try { await st.set(`calls-${day}`, String(used + CALLS_PER_REFRESH)); } catch {} }
      const out = await fetchAll(key);
      if (st) { try { await st.setJSON('latest', out); } catch {} }
      return json({ ...out, stale: false, from: 'api' }, 200, LONG);
    } catch (err) {
      if (saved) return json({ ...saved, stale: true, from: 'saved', reason: err.status === 429 ? 'rate_limited' : 'api_error' }, 200, SHORT);
      return json({ error: String(err.message || err), reason: err.status === 429 ? 'rate_limited' : 'api_error' }, 503, 'no-store');
    }
  }
  const reason = !key ? 'no_key' : 'daily_cap';
  if (saved) return json({ ...saved, stale: true, from: 'saved', reason }, 200, SHORT);
  return json({ error: reason === 'no_key' ? 'GENRANK_API_KEY가 설정되지 않았습니다.' : '오늘 호출 한도에 가까워 쉬고 있습니다.', reason }, 503, 'no-store');
};

const LONG = 'public, s-maxage=21600, stale-while-revalidate=86400';
const SHORT = 'public, s-maxage=3600, stale-while-revalidate=86400';

function json(body, status, cdn) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'netlify-cdn-cache-control': cdn
    }
  });
}

export const config = { path: '/api/genrank' };
