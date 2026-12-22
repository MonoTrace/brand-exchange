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

## 배포

1. 이 폴더를 GitHub 저장소로 올립니다.
2. Netlify에서 그 저장소로 새 사이트를 만듭니다 (빌드 명령 없음).
3. Netlify 사이트 설정의 환경 변수에 `GENRANK_API_KEY`를 넣습니다. 키는 저장소에 넣지 않습니다.

헤드라인, 애널리스트 리포트, 인사이더 정보는 게임용으로 지어낸 것입니다.
