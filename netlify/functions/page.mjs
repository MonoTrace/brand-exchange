// 서버 렌더링 페이지: /  와  /s/{업종}
// 첫 HTML에 업종별 GenRank 순위(브랜드 이름, 점수, GenRank 링크)와 제목·설명·공유 미리보기 정보를 넣습니다.
// 게임은 그 위에 자바스크립트로 그대로 뜹니다. 데이터는 /api/genrank (6시간 캐시)에서 받습니다.

const SECTORS = [
  { id: 'ramen',  name: '라면',  cat: 'products-food-instant' },
  { id: 'coffee', name: '커피',  cat: 'products-food-coffee' },
  { id: 'dining', name: '외식',  cat: 'services-restaurant-brands' },
  { id: 'shoes',  name: '운동화', cat: 'products-fashion-shoes' },
  { id: 'snacks', name: '과자',  cat: 'products-food-snacks' }
];
const GR = 'https://www.genrank.com/ko-kr';
const SITE_NAME = '브랜드 증권거래소';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wkKo = s => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

function rank(sd) {
  const weeks = sd.weeks || [];
  const last = weeks[weeks.length - 1], prev = weeks[weeks.length - 2];
  const at = (w) => { const m = {}; for (const p of sd.points) if (p.w === w) m[p.e] = p.s; return m; };
  const now = at(last), before = at(prev);
  return {
    week: last,
    rows: sd.entities.filter(e => now[e.id] != null)
      .map(e => ({ name: e.name, slug: e.slug, score: now[e.id], prev: before[e.id] }))
      .sort((a, b) => b.score - a.score).slice(0, 10)
  };
}

function sectorHtml(s, sd, headingTag) {
  const r = rank(sd);
  const li = r.rows.map((x, i) => {
    const ch = x.prev != null ? (x.score - x.prev) : null;
    const chs = ch == null ? '' : ` (지난주보다 ${ch >= 0 ? '+' : ''}${ch.toFixed(1)})`;
    return `<li>${i + 1}위 <a href="${GR}/e/${encodeURIComponent(x.slug)}">${esc(x.name)}</a> · GenRank 점수 ${x.score.toFixed(1)}점${chs}</li>`;
  }).join('');
  return `<section><${headingTag}><a href="/s/${s.id}">${s.name} 브랜드 주식</a></${headingTag}>
<p>${wkKo(r.week)} 주간 기준, AI 답변에서 많이 추천된 ${s.name} 브랜드 순위입니다. <a href="${GR}/c/${s.cat}">GenRank에서 ${s.name} 업종 순위 보기</a></p>
<ol>${li}</ol></section>`;
}

export default async (req) => {
  const url = new URL(req.url);
  const origin = url.origin;
  const m = url.pathname.match(/^\/s\/([a-z]+)\/?$/);
  const sec = m ? SECTORS.find(s => s.id === m[1]) : null;
  if (m && !sec) return new Response('Not found', { status: 404 });

  const [tplRes, dataRes] = await Promise.all([
    fetch(new URL('/app.html', origin)),
    fetch(new URL('/api/genrank', origin)).catch(() => null)
  ]);
  let html = await tplRes.text();
  let data = null;
  try { if (dataRes && dataRes.ok) data = await dataRes.json(); } catch {}

  const canonical = sec ? `${origin}/s/${sec.id}` : `${origin}/`;
  let title, desc, body;
  if (sec) {
    const sd = data && data.sectors && data.sectors[sec.id];
    const top = sd ? rank(sd).rows.slice(0, 3).map(x => x.name).join(', ') : '';
    title = `${sec.name} 브랜드 주식 순위 | ${SITE_NAME}`;
    desc = `AI가 많이 추천한 ${sec.name} 브랜드를 주식처럼 사고파는 게임.${top ? ` 이번 주 상위: ${top}.` : ''} 순위·점수 출처: GenRank.com`;
    body = `<h1>${sec.name} 브랜드 주식 · ${SITE_NAME}</h1>${sd ? sectorHtml(sec, sd, 'h2') : ''}`;
  } else {
    title = `${SITE_NAME} | AI가 추천하는 브랜드 순위로 하는 주식 게임`;
    desc = 'AI 답변에서 브랜드가 얼마나 추천되는지(GenRank 점수)를 주가로 삼는 웹 주식 게임. 라면, 커피, 외식, 운동화, 과자 다섯 업종. 순위·점수 출처: GenRank.com';
    body = `<h1>${SITE_NAME}</h1><p>AI가 추천하는 브랜드 순위를 주가로 삼는 주식 게임입니다. 월·수·금에 사고팔고, 일요일 순위 발표에서 결과를 확인합니다.</p>` +
      (data && data.sectors ? SECTORS.map(s => data.sectors[s.id] ? sectorHtml(s, data.sectors[s.id], 'h2') : '').join('') : '');
  }
  body += `<nav><p>업종별 페이지: ${SECTORS.map(s => `<a href="/s/${s.id}">${s.name}</a>`).join(' · ')}</p></nav><p>순위·점수 출처: <a href="${GR}">GenRank.com</a>. 기사와 리포트는 게임용으로 지어낸 것입니다.</p><p>게임을 불러오는 중입니다.</p>`;

  const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'VideoGame', name: SITE_NAME, url: canonical, description: desc, inLanguage: 'ko', genre: 'Simulation', applicationCategory: 'Game', operatingSystem: 'Web' })}</script>`;

  html = html.replace(/<title>[\s\S]*?<\/title>/, meta)
             .replace(/<meta name="description"[^>]*>\s*/, '')
             .replace(/<main id="app">[\s\S]*?<\/main>/, `<main id="app">${body}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'netlify-cdn-cache-control': data ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=300'
    }
  });
};

export const config = { path: ['/', '/s/:sector'] };
