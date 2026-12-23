// 게임 종목 30개와 GenRank 항목의 연결, 그리고 8주 점수에서 '발견'을 계산하는 코드.
// 서버 페이지(page.mjs)가 씁니다. 게임(app.html) 안에도 같은 계산이 들어 있습니다.
// 값은 모두 GenRank API(/api/genrank) 응답에서 계산합니다. 응답이 없을 때만 app.html에 넣어 둔 같은 점수를 씁니다.

export const GAME = [{"id": "ramen", "name": "라면", "brands": [["shin", "신라면"], ["buldak", "불닭볶음면"], ["carbo", "까르보불닭"], ["teumsae", "틈새라면"], ["cupnoodle", "컵누들"], ["shinred", "신라면 더 레드"]]}, {"id": "coffee", "name": "커피", "brands": [["sbux", "스타벅스"], ["momos", "모모스커피"], ["terarosa", "테라로사"], ["bluebottle", "블루보틀"], ["mega", "메가커피"], ["fritz", "프릳츠"]]}, {"id": "dining", "name": "외식", "brands": [["momstouch", "맘스터치"], ["burgerking", "버거킹"], ["yupdduk", "엽기떡볶이"], ["bbq", "BBQ"], ["bhc", "bhc"], ["salady", "샐러디"]]}, {"id": "shoes", "name": "운동화", "brands": [["nike", "나이키"], ["nb", "뉴발란스"], ["asics", "아식스"], ["hoka", "호카"], ["adidas", "아디다스"], ["skechers", "스케처스"]]}, {"id": "snacks", "name": "과자", "brands": [["vintz", "빈츠"], ["saeukkang", "새우깡"], ["pocachip", "포카칩"], ["chocoheim", "초코하임"], ["honeybutter", "허니버터칩"], ["protein", "프롬잇 프로틴칩"]]}];
export const GMAP={shin:['농심-신라면'],buldak:['불닭볶음면'],carbo:['까르보불닭'],teumsae:['팔도-틈새라면-빨계떡'],cupnoodle:['오뚜기-컵누들','오뚜기-컵누들-매콤한맛'],shinred:['신라면-더-레드'],
 sbux:['스타벅스'],momos:['모모스커피'],terarosa:['테라로사'],bluebottle:['블루보틀'],mega:['메가커피'],fritz:['프릳츠'],
 momstouch:['맘스터치'],burgerking:['버거킹'],yupdduk:['동대문-엽기떡볶이'],bbq:['bbq'],bhc:['bhc'],salady:['샐러디'],
 nike:['나이키'],nb:['뉴발란스','뉴발란스-530'],asics:['asics-2','아식스-젤-카야노'],hoka:['hoka-2','hoka-bondi','호카-본디-9'],adidas:['아디다스-samba-og'],skechers:['skechers'],
 vintz:['빈츠'],saeukkang:['새우깡'],pocachip:['포카칩','orion-pocachip-original','포카칩-어니언'],chocoheim:['초코하임'],honeybutter:['허니버터칩'],protein:['프롬잇-프로틴칩']};

// /api/genrank 응답 → 게임 종목별 주간 점수 (게임과 같은 규칙: 여러 항목은 평균, 빈 주는 앞 주 값, 소수 첫째 자리)
export function seriesFromApi(j){
 if(!j||!j.sectors)return null;
 const weeks=j.sectors.ramen&&j.sectors.ramen.weeks;if(!weeks||weeks.length<3)return null;
 const secs=[];
 for(const g of GAME){
  const sd=j.sectors[g.id];if(!sd)return null;
  const bySlug={};sd.entities.forEach(e=>bySlug[e.slug]=e.id);
  const sc={};sd.points.forEach(p=>{(sc[p.e]=sc[p.e]||{})[p.w]=p.s});
  const brands=[];
  for(const [id,name] of g.brands){
   const ids=(GMAP[id]||[]).map(s=>bySlug[s]).filter(Boolean);if(!ids.length)return null;
   let last=null;const arr=weeks.map(w=>{const v=ids.map(i=>sc[i]&&sc[i][w]).filter(x=>typeof x==='number');if(v.length)last=v.reduce((a,c)=>a+c,0)/v.length;return last});
   const first=arr.find(x=>x!=null);if(first==null)return null;
   brands.push({id,name,s:arr.map(x=>Math.round((x==null?first:x)*10)/10)});
  }
  secs.push({id:g.id,name:g.name,brands});
 }
 return {weeks,secs};
}

// API를 못 받았을 때: app.html에 넣어 둔 GenRank 점수(REAL_WEEKS, SECTORS)를 읽어요.
export function seriesFromHtml(html){
 try{
  const weeks=JSON.parse(html.match(/let REAL_WEEKS=(\[[^\]]*\]);/)[1]);
  const secs=GAME.map(g=>({id:g.id,name:g.name,brands:g.brands.map(([id,name])=>{const m=html.match(new RegExp("\\['"+id+"','[^']*',[\\d.]+,'\\w+',\\[([^\\]]+)\\]\\]"));if(!m)throw 0;return {id,name,s:m[1].split(',').map(Number)}})}));
  return {weeks,secs};
 }catch(e){return null}
}

export function findings(secs, weeks){
 const L=weeks.length-1, out={};
 const all=[];secs.forEach(sc=>sc.brands.forEach(b=>all.push({...b,sec:sc.id,secName:sc.name})));
 const rankAt=(sc,w)=>sc.brands.slice().sort((a,b)=>b.s[w]-a.s[w]).map(b=>b.id);
 const rk=(sc,id,w)=>rankAt(sc,w).indexOf(id)+1;
 const secOf=id=>secs.find(sc=>sc.brands.some(b=>b.id===id));
 const lost=(b)=>{const sc=secOf(b.id);if(rankAt(sc,0)[0]!==b.id||rankAt(sc,L)[0]===b.id)return null;for(let w=1;w<=L;w++){const t=rankAt(sc,w)[0];if(t!==b.id)return{w,to:sc.brands.find(x=>x.id===t)}}return null};
 const mv=b=>({id:b.id,name:b.name,sec:b.sec,secName:b.secName,a:b.s[0],b:b.s[L],d:b.s[L]-b.s[0],r:b.s[L]/b.s[0],s:b.s,rk0:rk(secOf(b.id),b.id,0),rk1:rk(secOf(b.id),b.id,L)});
 const byD=all.slice().sort((x,y)=>(y.s[L]-y.s[0])-(x.s[L]-x.s[0]));
 out.rise=mv(byD[0]);
 out.fall=mv(byD[byD.length-1]);out.fall.lost=lost(byD[byD.length-1]);
 const byR=all.slice().sort((x,y)=>y.s[L]/y.s[0]-x.s[L]/x.s[0]);
 if(byR[0].id!==byD[0].id&&byR[0].s[L]/byR[0].s[0]>=1.5)out.fast=mv(byR[0]);
 out.leaders=secs.map(sc=>{const seq=weeks.map((_,w)=>rankAt(sc,w)[0]);let n=0;const at=[];for(let w=1;w<=L;w++)if(seq[w]!==seq[w-1]){n++;at.push(w)}const nm=id=>sc.brands.find(b=>b.id===id);return{sec:sc.id,secName:sc.name,from:nm(seq[0]),to:nm(seq[L]),changes:n,at,holders:[...new Set(seq)].map(nm)}});
 out.vol=secs.map(sc=>{let t=0,c=0;sc.brands.forEach(b=>{for(let w=1;w<=L;w++){t+=Math.abs(b.s[w]/b.s[w-1]-1);c++}});return{sec:sc.id,secName:sc.name,v:t/c}}).sort((a,b)=>b.v-a.v);
 let best=null;for(let w=1;w<=L;w++){let t=0;secs.forEach(sc=>{const a=rankAt(sc,w-1),b=rankAt(sc,w);sc.brands.forEach(x=>{t+=Math.abs(a.indexOf(x.id)-b.indexOf(x.id))})});if(!best||t>best.t)best={w,t}}
 out.shake=best;
 return out;
}

export function findingsHtml(f, weeks, ln, only){
 const L=weeks.length-1;
 const wk=s=>{const [,m,d]=s.split('-').map(Number);return `${m}월 ${d}일`};
 const n1=x=>x.toFixed(1), sg=x=>(x>=0?'+':'-')+Math.abs(x).toFixed(1), pc=x=>(x>=0?'+':'-')+Math.abs(Math.round(x*100))+'%';
 const ja=(w,a,b)=>{const c=w.charCodeAt(w.length-1);return c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28>0?a:b}, jo=(w,a,b)=>w+ja(w,a,b);
 const ser=m=>`<small>주별 점수: ${m.s.map(n1).join(' · ')}</small>`;
 const li=[];
 const R=f.rise;
 li.push(`<li><b>${R.d>0?'가장 크게 오른 브랜드':'가장 잘 버틴 브랜드'}</b> ${R.secName} ${ln.e(R.id,R.name)}: ${n1(R.a)}점 → ${n1(R.b)}점 (${sg(R.d)}점, ${pc(R.r-1)}).${R.rk0!==R.rk1?` 업종 ${R.rk0}위에서 ${R.rk1}위가 됐습니다.`:''}${ser(R)}</li>`);
 const F=f.fall;
 li.push(`<li><b>가장 크게 떨어진 브랜드</b> ${F.secName} ${ln.e(F.id,F.name)}: ${n1(F.a)}점 → ${n1(F.b)}점 (${sg(F.d)}점, ${pc(F.r-1)}).${F.lost?` ${wk(weeks[F.lost.w])} 주에 업종 1위를 ${F.lost.to.name}에 내줬습니다.`:F.rk0!==F.rk1?` 업종 ${F.rk0}위에서 ${F.rk1}위로 내려갔습니다.`:''}${ser(F)}</li>`);
 if(f.fast){const X=f.fast;li.push(`<li><b>가장 빨리 큰 브랜드</b> ${X.secName} ${ln.e(X.id,X.name)}: ${n1(X.a)}점 → ${n1(X.b)}점, ${X.r.toFixed(1)}배.${X.rk0!==X.rk1?` 업종 ${X.rk0}위에서 ${X.rk1}위로 올라왔습니다.`:''}${ser(X)}</li>`)}
 const ch=f.leaders.filter(l=>l.from.id!==l.to.id);
 if(only){const l=f.leaders[0],hs=l.holders;li.push(`<li><b>업종 1위</b> ${l.changes===1?`${wk(weeks[l.at[0]])} 주에 ${ln.e(l.from.id,l.from.name)}에서 ${ln.e(l.to.id,l.to.name)}${jo(l.to.name,'으로','로').slice(l.to.name.length)} 1위가 바뀌었습니다.`:l.changes?`8주 동안 1위가 ${l.changes}번 바뀌었습니다. ${hs.map(h=>ln.e(h.id,h.name)).join(', ')}${ja(hs[hs.length-1].name,'이','가')} 돌아가며 1위를 했고, 마지막 주 1위는 ${l.to.name}입니다.`:`8주 내내 ${ln.e(l.from.id,l.from.name)}${ja(l.from.name,'이','가')} 1위를 지켰습니다.`}</li>`);
  if(only.vol){const V=only.vol,i=V.findIndex(v=>v.sec===l.sec);li.push(`<li><b>출렁임</b> 브랜드 점수가 한 주에 평균 ${(V[i].v*100).toFixed(1)}%씩 움직였습니다. ${i===0?`${V.length}개 업종 중 가장 많이 출렁인 업종입니다.`:i===V.length-1?`${V.length}개 업종 중 가장 잔잔한 업종입니다.`:`${V.length}개 업종 중 ${i+1}번째로 많이 출렁였습니다.`}<small>업종별 주간 평균 변동: ${V.map(v=>`${v.secName} ${(v.v*100).toFixed(1)}%`).join(' · ')}</small></li>`)}
 }
 else{
  const most=f.leaders.slice().sort((a,b)=>b.changes-a.changes)[0];
  li.push(`<li><b>1위가 바뀐 업종</b> ${f.leaders.length}곳 중 ${ch.length}곳: ${ch.map(l=>`${ln.c(l.sec,l.secName)} ${l.from.name} → ${l.to.name}`).join(', ')}.${most.changes>1?` 1위가 가장 자주 바뀐 곳은 ${jo(most.secName,'으로','로')}, 8주 동안 ${most.changes}번 바뀌었습니다.`:''}</li>`);
  const V=f.vol,hi=V[0],lo=V[V.length-1];
  li.push(`<li><b>가장 출렁인 업종</b> ${ln.c(hi.sec,hi.secName)}: 브랜드 점수가 한 주에 평균 ${(hi.v*100).toFixed(1)}%씩 움직였습니다. 가장 잔잔한 ${jo(lo.secName,'은','는')} ${(lo.v*100).toFixed(1)}%입니다.<small>업종별 주간 평균 변동: ${V.map(v=>`${v.secName} ${(v.v*100).toFixed(1)}%`).join(' · ')}</small></li>`);
  if(f.shake)li.push(`<li><b>순위가 가장 많이 뒤바뀐 주</b> ${wk(weeks[f.shake.w])} 주: ${f.leaders.length}개 업종 순위가 합쳐서 ${f.shake.t}칸 움직였습니다.</li>`);
 }
 return li.join('');
}
