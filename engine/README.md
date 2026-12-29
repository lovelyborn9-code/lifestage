# 나라 지원 맞춤 조건 매칭 엔진

`question.html`의 기본정보와 30번째 질문 묶음(`나라 지원 맞춤 조건`)을 행정안전부 공공서비스 지원조건 JA 코드로 바꾸고, 서비스별 조건을 빠르게 걸러내는 브라우저·Node 공용 엔진이다.

## 파일

- `codebook.json`: 질문 보기와 JA 코드의 매핑. `birth_year`는 `reference_year - birth_year`로 나이를 계산한다. `sido`는 지방자치단체 서비스 구분용이며, 현재 목록의 전국 공통 JA 코드에는 직접 대응하지 않아 `null`로 표시했다.
- `match.js`: `match(profile, conditionsRows)` 순수 함수. 반환값은 `status: "확인해 볼 후보"`, `matchedServiceIds`, `candidates[].reasons`다.
- `sample_conditions.json`: `_note`(`예시 데이터 — 실제 API 아님`)와 11개 가상 서비스 행(`rows`). 실제 API가 아님.
- `test_match.js`: 8개 단계/상황의 가상 프로필과 연령·조건 묶음 규칙 테스트.

## 사용

```js
const { match } = require('./match.js');
const rows = require('./sample_conditions.json').rows;

const result = match({
  birth_year: 1990,
  reference_year: 2026,
  codes: ['JA0101', 'JA0201', 'JA0326']
}, rows);
console.log(result.status, result.candidates);
```

프로필은 최종적으로 JA 코드 집합(`codes`)을 넣는다. 나이 조건은 `birth_year`와 `reference_year`로 계산하며, `reference_year`를 생략하면 실행 환경의 현재 연도를 사용한다. 한 서비스에서 같은 조건 묶음에 여러 코드가 표시되면 OR, 표시된 서로 다른 묶음끼리는 AND다. 표시되지 않은 묶음은 제한하지 않는다. `JA0110`·`JA0111`은 각각 나이 시작·끝이며 범위 밖이면 탈락한다. 빈 문자열·`null`·`undefined`는 해당 끝의 제한 없음으로 처리한다. 같은 `serviceId`가 여러 행이면 조건 코드는 합집합(동일 묶음 OR)으로 합치고, 나이 범위는 모든 행의 교집합(가장 좁은 시작~끝)으로 합친다. `JA0322`(개인 해당 없음)와 `JA0410`(가족 해당 없음)은 프로필에 그 코드가 있을 때만 일치하는 명시적 조건으로 취급한다. 해당 없음은 다른 코드가 없다는 사실을 자동으로 증명하지 않으며, 서비스가 그 코드를 표시하지 않으면 그 조건 묶음은 제한하지 않는다. 결과는 자격 확정이 아니라 **확인해 볼 후보**다.

## 실제 API 연결 방법

실제 정부24/공공서비스 지원조건 API를 붙일 때는 `serviceKey`를 브라우저 코드에 넣지 않는다. 서버 또는 1일 1회 실행하는 백엔드 fetch 스크립트가 키를 보관하고, 응답을 정규화해 `serviceId`와 `JAxxxx` 필드가 있는 행으로 만든 뒤 브라우저에는 정규화 결과만 전달한다. 브라우저는 `match()`만 호출한다.

`sido`는 지방자치단체 서비스 구분용이라 전국 공통 JA 코드가 없어 `null`이다. `income_band`의 `잘 모르겠음`·`말하기 싫음`, `biz_status`와 `biz_type`의 `해당 없음`도 특정 JA 코드로 단정하지 않아 `null`이다.

권장 흐름은 `fetch → 응답 스키마 검증 → JA 필드 정규화 → 날짜가 붙은 캐시 저장 → match()`다. 데이터는 하루 1회 갱신을 기본값으로 하고, 정책 변경 공지가 있으면 수동 재수집한다. API 장애 때는 마지막 성공 캐시를 보여 주되 새 결과로 오인시키지 않는다.

## 미확인 항목

다음은 이 작업에서 실제 API를 호출하지 않아 확인하지 않은 항목이다: `[미확인]` base URL, `[미확인]` serviceKey 필요 여부와 인증 방식, `[미확인]` 응답에서 JA 플래그 값의 정확한 형식(`Y`/`N`, 숫자, 중첩 배열 등). 실제 연결 전 공식 명세와 샘플 응답으로 이 세 항목을 확인하고 정규화 어댑터를 별도로 테스트해야 한다.

## 검증

```powershell
node engine/test_match.js
```

이 테스트는 외부 네트워크·실제 API·개인정보를 사용하지 않는다.
