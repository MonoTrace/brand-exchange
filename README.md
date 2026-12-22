# 브랜드 증권거래소

AI가 추천하는 브랜드 순위(GenRank 점수)를 주가로 삼는 웹 주식 게임입니다.
라면, 커피, 외식, 운동화, 과자 다섯 업종의 브랜드 주식을 월·수·금에 사고팔고, 일요일 순위 발표에서 결과를 확인합니다.

데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr)

## GenRank API 사용

브라우저는 `/api/genrank`를 부르고, Netlify 서버 함수(`netlify/functions/genrank.mjs`)가 GenRank API v2를 대신 부릅니다.

| 업종 | 호출하는 API |
|---|---|
| 라면 | `GET /api/v2/categories/products-food-instant/history?language=ko&weeks=9&top=15` |
| 커피 | `GET /api/v2/categories/products-food-coffee/history?language=ko&weeks=9&top=15` |
| 외식 | `GET /api/v2/categories/services-restaurant-brands/history?language=ko&weeks=9&top=15` |
| 운동화 | `GET /api/v2/categories/products-fashion-shoes/history?language=ko&weeks=9&top=15` |
| 과자 | `GET /api/v2/categories/products-food-snacks/history?language=ko&weeks=9&top=15` |

- 최근 9주의 주간 점수를 받아 8주 시즌의 주가로 바꿉니다.
- 게임 종목 하나에 GenRank 항목이 여러 개면(예: 뉴발란스, 뉴발란스 530) 평균을 씁니다.
- 응답은 CDN에 6시간 캐시해서 하루 호출 한도를 아낍니다.
- API를 받지 못하면 페이지에 저장해 둔 점수로 돌아갑니다.
- 화면의 종목 그래프, 순위 발표, 업종 표에는 해당 GenRank 브랜드(`/ko-kr/e/{slug}`)와 카테고리(`/ko-kr/c/{key}`) 페이지 링크가 있습니다.

## 검색 노출 (서버 렌더링)

`netlify/functions/page.mjs`가 `/`와 업종별 주소 `/s/ramen`, `/s/coffee`, `/s/dining`, `/s/shoes`, `/s/snacks`를 서버에서 그립니다.

- 첫 HTML에 업종별 GenRank 순위 상위 10개(브랜드 이름, 점수, 지난주 대비 변화)와 GenRank 브랜드·카테고리 페이지 링크가 들어 있습니다.
- 페이지마다 `title`, `description`, `canonical`, Open Graph(`og:title`, `og:description`, `og:image`), 구조화 데이터(JSON-LD)를 넣습니다.
- 게임 화면(`app.html`)은 그 위에 자바스크립트로 뜨고, 업종 주소로 들어오면 그 업종이 먼저 열립니다.
- `robots.txt`, `sitemap.xml`, 공유 미리보기 이미지 `og.png`가 있습니다.

## 배포

1. 이 폴더를 GitHub 저장소로 올립니다.
2. Netlify에서 그 저장소로 새 사이트를 만듭니다 (빌드 명령 없음).
3. Netlify 사이트 설정의 환경 변수에 `GENRANK_API_KEY`를 넣습니다. 키는 저장소에 넣지 않습니다.

헤드라인, 애널리스트 리포트, 인사이더 정보는 게임용으로 지어낸 것입니다.

## 하루 호출 한도(100번) 대비

`/api/genrank` (netlify/functions/genrank.mjs)는 GenRank를 아껴 부릅니다.

- 받은 값을 Netlify Blobs(`genrank` 스토어의 `latest`)에 저장하고, 12시간 안에는 다시 부르지 않습니다. 새로 받을 때 5번 호출합니다.
- 그날 호출 수를 `calls-YYYY-MM-DD`에 세어, 80번을 넘기면 그날은 더 부르지 않습니다.
- GenRank가 429(한도 초과)나 다른 오류를 주면 저장해 둔 마지막 값을 `stale: true`, `reason: "rate_limited"`로 돌려줍니다. 게임 첫 화면엔 "GenRank API에서 마지막으로 받아 둔 값"으로 표시됩니다.
- 저장해 둔 값도 없으면 503을 주고, 게임은 페이지에 넣어 둔 값으로 그대로 돌아갑니다.
- 그 위에 CDN 캐시(정상 6시간, 저장값으로 답할 땐 1시간)가 한 겹 더 있습니다.
