// GenRank API 프록시 (Netlify Function)
// 브라우저는 /api/genrank 를 부르고, 이 함수가 서버에서 GenRank API v2를 부릅니다.
// API 키는 Netlify 사이트 설정의 환경 변수 GENRANK_API_KEY 에만 있고, 페이지나 저장소에는 없습니다.
// 하루 호출 한도(100번)를 아끼려고 CDN에 6시간 캐시합니다. 캐시가 비었을 때만 5번 호출합니다.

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

export default async () => {
  const key = process.env.GENRANK_API_KEY;
  if (!key) return json({ error: 'GENRANK_API_KEY가 설정되지 않았습니다.' }, 500, 'no-store');
  try {
    const out = { source: 'GenRank.com', fetched_at: new Date().toISOString(), sectors: {} };
    for (const [id, cat] of Object.entries(SECTORS)) {
      const url = `${BASE}/categories/${encodeURIComponent(cat)}/history?language=ko&weeks=${WEEKS}&top=${TOP}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) throw new Error(`${cat}: HTTP ${res.status}`);
      const h = await res.json();
      out.sectors[id] = {
        category: cat,
        weeks: (h.weeks || []).map(w => w.week_start),
        entities: (h.entities || []).map(e => ({ id: e.id, slug: e.slug, name: e.name })),
        points: (h.points || []).map(p => ({ w: p.week_start, e: p.entity_id, s: p.score }))
      };
    }
    return json(out, 200, 'public, s-maxage=21600, stale-while-revalidate=86400');
  } catch (err) {
    return json({ error: String(err.message || err) }, 502, 'no-store');
  }
};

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
