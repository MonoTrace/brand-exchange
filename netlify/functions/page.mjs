// 서버 렌더링 페이지: /,  /s/{업종},  /b/{종목}
// 첫 HTML에 8주 GenRank 점수에서 찾은 발견(가장 오른·떨어진 브랜드, 1위 교체, 업종 변동성), 업종별 GenRank 순위(브랜드 이름, 점수, GenRank 링크),
// 제목·설명·공유 미리보기 정보를 넣습니다.
// 게임은 그 위에 자바스크립트로 그대로 뜹니다. 데이터는 /api/genrank (6시간 캐시)에서 받습니다.

const SECTORS = [
  { id: 'ramen',  name: '라면',  cat: 'products-food-instant' },
  { id: 'coffee', name: '커피',  cat: 'products-food-coffee' },
  { id: 'dining', name: '외식',  cat: 'services-restaurant-brands' },
  { id: 'shoes',  name: '운동화', cat: 'products-fashion-shoes' },
  { id: 'snacks', name: '과자',  cat: 'products-food-snacks' }
];
import { GAME, GMAP, seriesFromApi, seriesFromHtml, findings, findingsHtml } from '../../shared/findings.mjs';

const GR = 'https://www.genrank.com/ko-kr';
const SITE_NAME = '브랜드 증권거래소';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jo = (t, a, b) => { const c = t.charCodeAt(t.length - 1); return t + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0 ? a : b); };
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

// 8주 GenRank 점수에서 계산한 발견. 브랜드 이름은 GenRank 브랜드 페이지로, 업종 이름은 GenRank 업종 순위로 이어집니다.
function findsHtml(ser, sec) {
  if (!ser) return '';
  const ln = {
    e: (id, n) => GMAP[id] ? `<a href="${GR}/e/${encodeURIComponent(GMAP[id][0])}">${esc(n)}</a>` : esc(n),
    c: (sid, n) => { const x = SECTORS.find(s => s.id === sid); return x ? `<a href="${GR}/c/${x.cat}">${esc(n)}</a>` : esc(n); }
  };
  const w = ser.weeks, all = findings(ser.secs, w);
  const range = `${wkKo(w[0])} ~ ${wkKo(w[w.length - 1])} 주간 GenRank 점수 ${w.length}주치(${w.length - 1}주 동안의 변화)로 계산했습니다. 순위는 게임 종목 6개 안의 순위이고, 게임 종목 하나에 GenRank 항목이 여러 개면 평균했습니다.`;
  if (sec) {
    const one = ser.secs.filter(s => s.id === sec.id);
    if (!one.length) return '';
    return `<section id="finds"><h2>${sec.name} 업종, 8주 데이터에서 찾은 것</h2><p>${range}</p><ul>${findingsHtml(findings(one, w), w, ln, { vol: all.vol })}</ul></section>`;
  }
  return `<section id="finds"><h2>8주 GenRank 데이터에서 찾은 것</h2><p>${range}</p><ul>${findingsHtml(all, w, ln)}</ul></section>`;
}

// 실제 점수로 본 거래 결과: 1주차 월요일에 100만 원으로 한 종목을 샀다면 일요일 발표 뒤 얼마가 되는지, 8주 내내 들고 있었다면 얼마인지.
function resultsHtml(ser, sid) {
  if (!ser) return '';
  const w = ser.weeks, L = w.length - 1, START = 1000000;
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const eul = t => { const c = t.charCodeAt(t.length - 1); return t + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0 ? '을' : '를'); };
  const res = (b, a, z) => { const p0 = Math.round(b.s[a] * 1000), p1 = Math.round(b.s[z] * 1000), q = Math.floor(START / p0); return { b, p0, p1, q, end: START - q * p0 + q * p1 }; };
  const secs = sid ? ser.secs.filter(s => s.id === sid) : ser.secs;
  const li = secs.map(sc => {
    const r = sc.brands.map(b => res(b, 0, 1)).sort((x, y) => y.end - x.end);
    const top = r[0], bot = r[r.length - 1];
    return `<li><b>${esc(sc.name)}</b> ${esc(eul(top.b.name))} 샀다면 ${won(top.end)} (${top.p0.toLocaleString('ko-KR')}원 → ${top.p1.toLocaleString('ko-KR')}원, ${top.q}주). ${esc(eul(bot.b.name))} 샀다면 ${won(bot.end)}.</li>`;
  }).join('');
  const all = secs.flatMap(sc => sc.brands).map(b => res(b, 0, L)).sort((x, y) => y.end - x.end);
  const hi = all[0], lo = all[all.length - 1];
  return `<section id="results"><h2>실제 점수로 본 거래 결과</h2>
<p>${wkKo(w[0])} 주 월요일에 100만 원으로 한 종목만 샀다고 하면, 다음 발표(${wkKo(w[1])} 주) 뒤 이렇게 됩니다. 주가는 GenRank 점수 × 1,000원입니다.</p>
<ul>${li}</ul>
<p>8주 내내 들고 있었다면 가장 많이 번 종목은 ${esc(hi.b.name)}(${won(hi.end)}), 가장 많이 잃은 종목은 ${esc(lo.b.name)}(${won(lo.end)})입니다. 게임에서는 헤드라인·AI 애널리스트 리포트·인사이더 정보를 보고 매주 종목을 바꿀 수 있습니다.</p></section>`;
}

// 8주 결과는 게임을 하기 전에 보면 답을 미리 아는 셈이라 접어 둡니다. 내용은 HTML에 그대로 있습니다.
const spoil = (inner, label = '8주 실제 결과와 데이터 발견 보기 (게임 결과를 미리 알게 됩니다)') => inner ? `<details class="spoil"><summary>${label}</summary>${inner}</details>` : '';

// 종목 페이지 /b/{종목}: 브랜드 하나의 GenRank 점수 흐름, 업종 안 순위, 주가, GenRank 링크.
function brandHtml(ser, bid) {
  const sc = ser && ser.secs.find(s => s.brands.some(b => b.id === bid));
  if (!sc) return '';
  const b = sc.brands.find(x => x.id === bid), w = ser.weeks, L = w.length - 1;
  const x = SECTORS.find(s => s.id === sc.id);
  const rk = k => sc.brands.slice().sort((a, c) => c.s[k] - a.s[k]).findIndex(y => y.id === bid) + 1;
  const slug = GMAP[bid] && GMAP[bid][0];
  const gl = slug ? `<a href="${GR}/e/${encodeURIComponent(slug)}">GenRank에서 ${esc(b.name)} 보기</a>` : '';
  const rows = w.map((d, k) => `<tr><td>${wkKo(d)} 주</td><td class="n">${b.s[k].toFixed(1)}점</td><td class="n">${Math.round(b.s[k] * 1000).toLocaleString('ko-KR')}원</td><td class="n">${rk(k)}위</td></tr>`).join('');
  const ch = b.s[L] / b.s[0] - 1;
  const peers = sc.brands.filter(y => y.id !== bid).map(y => `<a href="/b/${y.id}">${esc(y.name)}</a>`).join(' · ');
  return `<section class="brand"><p>${esc(jo(b.name, '은', '는'))} ${esc(sc.name)} 업종의 게임 종목입니다. 시즌 첫 주(${wkKo(w[0])} 주) 주가는 <b class="n">${Math.round(b.s[0] * 1000).toLocaleString('ko-KR')}원</b>, 업종 안 ${rk(0)}위로 시작합니다. 주가는 GenRank 점수 × 1,000원입니다. ${gl} · <a href="${GR}/c/${x.cat}">GenRank ${esc(sc.name)} 업종 순위</a></p>
<div class="cta start-cta"><button class="go big" data-a="start">${esc(b.name)} 사러 가기</button></div>
${spoil(`<h2>${esc(b.name)} 8주 GenRank 점수와 주가</h2><p>${wkKo(w[0])} 주 ${b.s[0].toFixed(1)}점에서 ${wkKo(w[L])} 주 ${b.s[L].toFixed(1)}점으로 ${ch >= 0 ? '+' : '-'}${Math.abs(ch * 100).toFixed(1)}% 움직였고, 업종 안 순위는 ${rk(0)}위에서 ${rk(L)}위가 됐습니다.</p><table><thead><tr><th>주</th><th>GenRank 점수</th><th>주가</th><th>업종 순위</th></tr></thead><tbody>${rows}</tbody></table>`, `${esc(b.name)} 8주 실제 점수 보기 (게임 결과를 미리 알게 됩니다)`)}
<p>같은 업종 종목: ${peers}</p></section>`;
}

// 게임 화면 미리보기: 자바스크립트가 뜨기 전 첫 HTML에도 시작 화면과 거래 화면(1주차 월요일 주가)이 보이게 서버에서 그립니다.
// 게임과 같은 클래스(.intro, .hero, .board, .rows, .row)를 써서 모양이 같고, 게임이 뜨면 그 자리를 게임 화면이 대신합니다.
const TARGET = 'AI가 어떤 브랜드를 추천하는지 궁금하다면, 매주 일요일 GenRank 새 점수가 나올 때 5분이면 한 판입니다. 다음 발표에서 점수가 오를 브랜드를 미리 사 두십시오.';
function introHtml() {
  return `<section class="intro"><div class="hero"><h1>AI가 추천하는 브랜드가<br>곧 오르는 주식입니다</h1><p>${TARGET}</p>
<div class="cta start-cta"><button class="go big" data-a="start">8주 시즌 시작하기</button></div>
</div>
<div class="duelw"><h2>AI 넷의 적중률 대결</h2><p>ChatGPT, Claude, Gemini, 네이버 클로바가 애널리스트로 나와 다음 일요일 GenRank 점수를 점칩니다. 넷은 성격이 다르고 업종마다 잘 맞히는 AI가 달라서, 누구 리포트(한 장 50,000원)를 살지 고르는 게 실력입니다. 시즌이 끝나면 업종별로 가장 잘 맞힌 AI가 공개됩니다.</p>
</div>
<table class="aitab"><thead><tr><th>AI</th><th>성격</th><th>강한 업종</th><th>특징</th></tr></thead><tbody><tr style="--ac:#19c39c"><td class="ai-n"><span><b>ChatGPT</b></span></td><td><em>대세파</em></td><td class="ai-s">라면</td><td class="ds">이미 잘나가는 1등 브랜드를 꾸준히 밉니다. 신생 브랜드가 뜨는 건 늦게 알아챕니다.</td></tr><tr style="--ac:#e08a62"><td class="ai-n"><span><b>Claude</b></span></td><td><em>신중파</em></td><td class="ai-s">업종을 가리지 않음</td><td class="ds">예측 폭이 작고 차분합니다. 크게 틀리진 않지만 큰 변동은 절반만 따라갑니다.</td></tr><tr style="--ac:#6fa0ff"><td class="ai-n"><span><b>Gemini</b></span></td><td><em>발굴파</em></td><td class="ai-s">운동화</td><td class="ds">신생 브랜드를 남보다 먼저 찾습니다. 대신 엉뚱한 브랜드를 띄우는 헛발질도 합니다.</td></tr><tr style="--ac:#2fd36b"><td class="ai-n"><span><b>네이버 클로바</b></span></td><td><em>입소문파</em></td><td class="ai-s">커피·외식</td><td class="ds">블로그 입소문에 빠르게 반응합니다. 동네 장사 업종에서 특히 날카롭습니다.</td></tr><tr class="ai-ins" style="--ac:#ffc844"><td class="ai-n"><span><b>인사이더</b></span></td><td><em>암시장 정보상</em></td><td class="ai-s">전 업종</td><td class="ds">다음 발표를 정확히 귀띔합니다. 대신 값이 내 총자산의 30%라 부자도 아프게 냅니다.</td></tr></tbody></table></section>`;
}
function boardHtml(ser, sid) {
  if (!ser) return '';
  const sc = ser.secs.find(s => s.id === sid) || ser.secs[0];
  const x = SECTORS.find(s => s.id === sc.id);
  const rows = sc.brands.slice().sort((a, b) => b.s[0] - a.s[0]).map((b, i) => {
    const slug = GMAP[b.id] && GMAP[b.id][0];
    const nm = slug ? `<a href="${GR}/e/${encodeURIComponent(slug)}">${esc(b.name)}</a>` : esc(b.name);
    return `<div class="row"><div class="nm"><span class="rk n">${i + 1}</span><div><b>${nm}</b><small>지난 발표 ${i + 1}위 · GenRank 점수 ${b.s[0].toFixed(1)}</small></div></div><div class="px"><b class="n">${Math.round(b.s[0] * 1000).toLocaleString('ko-KR')}</b><small>원</small></div><div class="hd"><small>보유 없음</small></div><div class="bt"><button class="buy" data-a="start">매수</button><button class="sell" disabled>매도</button></div></div>`;
  }).join('');
  return `<section class="board"><h2>${sc.name} 업종 거래 화면 · 1주차 월요일</h2><p class="snote">주가는 ${wkKo(ser.weeks[0])} 주 GenRank 점수 × 1,000원입니다. <a href="${GR}/c/${x ? x.cat : ''}">GenRank에서 ${sc.name} 업종 순위 보기</a></p><div class="rows"><div class="row th" aria-hidden="true"><span>종목</span><span>현재가</span><span>보유</span><span></span></div>${rows}</div></section>`;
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
  const mb = url.pathname.match(/^\/b\/([a-z]+)\/?$/);
  const gb = mb ? GAME.flatMap(g => g.brands.map(([id, name]) => ({ id, name, sec: g.id, secName: g.name }))).find(x => x.id === mb[1]) : null;
  if (mb && !gb) return new Response('Not found', { status: 404 });

  const [tplRes, dataRes] = await Promise.all([
    fetch(new URL('/app.html', origin)),
    fetch(new URL('/api/genrank', origin)).catch(() => null)
  ]);
  let html = await tplRes.text();
  let data = null;
  try { if (dataRes && dataRes.ok) data = await dataRes.json(); } catch {}

  const apiSer = seriesFromApi(data);
  const ser = apiSer || seriesFromHtml(html);
  // 데이터 상태 안내: 오류·빈 응답·마지막 저장 값일 때 첫 HTML에도 알립니다.
  const fetchedKo = data && data.fetched_at ? new Date(data.fetched_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const note = !ser ? '<p class="snote" role="status">GenRank 점수를 지금 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>'
    : !data ? '<p class="snote" role="status">GenRank API에 닿지 못해, 페이지에 저장해 둔 실제 점수로 보여 드립니다.</p>'
    : !apiSer ? '<p class="snote" role="status">GenRank 응답이 비어 있거나 모양이 달라, 페이지에 저장해 둔 실제 점수로 보여 드립니다.</p>'
    : data.stale ? `<p class="snote" role="status">GenRank에서 새 점수를 받지 못해, ${fetchedKo ? fetchedKo + '에 ' : '마지막으로 '}받아 둔 점수로 보여 드립니다.</p>` : '';

  const canonical = gb ? `${origin}/b/${gb.id}` : sec ? `${origin}/s/${sec.id}` : `${origin}/`;
  let title, desc, body, ogImg = `${origin}/og.png`;
  if (gb) {
    const b = ser && ser.secs.flatMap(s => s.brands).find(x => x.id === gb.id);
    const last = b ? b.s[b.s.length - 1] : null;
    title = `${gb.name} 주식 · GenRank 점수로 하는 브랜드 주식 게임 | ${SITE_NAME}`;
    desc = `${gb.secName} 브랜드 ${jo(gb.name, '을', '를')} 주식처럼 사고파는 게임. 주가는 AI 답변에서 얼마나 추천되는지 매긴 GenRank 점수 × 1,000원${last != null ? `, 최근 주 ${last.toFixed(1)}점` : ''}. 순위·점수 출처: GenRank.com`;
    body = `<h1>${gb.name} 주식 · ${SITE_NAME}</h1>${note}${brandHtml(ser, gb.id)}`;
    ogImg = `${origin}/og/b/${gb.id}.png`;
  } else if (sec) {
    ogImg = `${origin}/og/s/${sec.id}.png`;
    const sd = data && data.sectors && data.sectors[sec.id];
    const top = sd ? rank(sd).rows.slice(0, 3).map(x => x.name).join(', ') : '';
    title = `${sec.name} 브랜드 주식 순위 | ${SITE_NAME}`;
    desc = `AI가 많이 추천한 ${sec.name} 브랜드를 주식처럼 사고파는 게임.${top ? ` 이번 주 상위: ${top}.` : ''} 순위·점수 출처: GenRank.com`;
    body = `<h1>${sec.name} 브랜드 주식 · ${SITE_NAME}</h1>${note}${boardHtml(ser, sec.id)}${spoil(resultsHtml(ser, sec.id) + findsHtml(ser, sec))}${sd ? sectorHtml(sec, sd, 'h2') : ''}`;
  } else {
    title = `${SITE_NAME} | AI가 추천하는 브랜드 순위로 하는 주식 게임`;
    desc = 'AI가 어떤 브랜드를 추천하는지 궁금하다면, 매주 일요일 GenRank 새 점수가 나올 때 5분이면 한 판. AI 답변에서 브랜드가 얼마나 추천되는지(GenRank 점수)를 주가로 삼는 웹 주식 게임. 라면, 커피, 외식, 운동화, 과자 다섯 업종. 순위·점수 출처: GenRank.com';
    body = introHtml() + note + boardHtml(ser, 'ramen') + spoil(resultsHtml(ser, null) + findsHtml(ser, null)) +
      (data && data.sectors ? SECTORS.map(s => data.sectors[s.id] ? sectorHtml(s, data.sectors[s.id], 'h2') : '').join('') : '');
  }
  body += `<nav><p>업종별 페이지: ${SECTORS.map(s => `<a href="/s/${s.id}">${s.name}</a>`).join(' · ')}</p><p>종목별 페이지: ${GAME.filter(g => !sec || g.id === sec.id).map(g => g.brands.map(([id, name]) => `<a href="/b/${id}">${esc(name)}</a>`).join(' · ')).join(' · ')}</p></nav><p>순위·점수 출처: <a href="${GR}">GenRank.com</a>. 기사와 리포트는 게임용으로 지어낸 것입니다.</p>`;

  const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'VideoGame', name: SITE_NAME, url: canonical, description: desc, inLanguage: 'ko', genre: 'Simulation', applicationCategory: 'Game', operatingSystem: 'Web' })}</script>`;

  html = html.replace(/<meta name="description"[^>]*>\s*/, '')
             .replace(/<meta property="og:[^>]*>\s*/g, '')
             .replace(/<title>[\s\S]*?<\/title>/, meta)
             .replace(/<main id="app">[\s\S]*?<\/main>/, `<main id="app">${body}</main>`);

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'netlify-cdn-cache-control': data ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=300'
    }
  });
};

export const config = { path: ['/', '/s/:sector', '/b/:brand'] };
