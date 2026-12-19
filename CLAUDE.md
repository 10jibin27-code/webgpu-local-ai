# CLAUDE.md

이 문서는 Claude Code(터미널)와 클라우드 스레드가 이 저장소에서 작업할 때 따르는 규칙입니다.

> 공개 저장소다. 비밀값·내부 계정·수익 정보·비공개 저장소 이름을 커밋하지 않는다.

## 0. 프로젝트
- 이름: 로컬비서 / LocalBiseo (`webgpu-local-ai`)
- 한 줄 소개: 회의록·고객 문의·계약 메모·SQL처럼 클라우드 AI에 올리기 찜찜한 글을 내 브라우저 안에서만 요약·마스킹·다듬는 웹앱 (서버·로그인·추적 없음)
- 형태: 웹앱 (정적 프론트엔드 + 브라우저 내 WebGPU/WASM 추론, 서버 비용 0원)
- 도메인: `https://localai.trendtopichub.com/`
- 스택: React 19 + TypeScript 5.9 + Vite 7 + Tailwind CSS 4 + react-router-dom 7 + `@huggingface/transformers` 4.3 (transformers.js) + ONNX Runtime Web + vitest 3
- 모델: Qwen2.5 Instruct 0.5B(q4f16, 합계 490MB) / 1.5B(q4f16, 합계 1.23GB), Apache-2.0

## 1. 명령 (이것만 쓴다)
```bash
npm ci
npm run dev           # http://127.0.0.1:5173
npm run build         # tsc -b && vite build
npm run preview
npm test              # vitest run (60 tests)
node scripts/visual-check.cjs   # 실브라우저 검수 (1280×800 · 390×844)
node scripts/e2e-llm.cjs        # 로컬 모델 로드→생성→내보내기→캐시 삭제 E2E (135M 검수 모델)
node scripts/og-shot.cjs        # public/og-cover.png 재생성
```
- 커밋 전 필수: `npm run build` → `npm test`. 하나라도 실패하면 **커밋하지 않는다**.
- 검수용 내부 훅: `/?smoke=1&smokeDevice=wasm&smokeDtype=q8` (일반 방문자에게 노출되지 않음).
- 배포: main 푸시 → Vercel 자동 배포.

## 2. 승인 경계 (위반 시 작업 중단)
스스로 해도 되는 것: 파일 읽기, 코드 수정, 로컬 빌드·테스트, 브랜치 생성, 커밋.
**먼저 물어야 하는 것**:
1. `main` 머지·푸시, 태그 푸시, `git push --force`
2. Vercel 프로덕션 배포·도메인/CNAME/DNS 변경·`vercel.json` 헤더 변경
3. 유료 API·결제·외부 CDN 추가
4. 파일 삭제, `public/ort/` 런타임 교체, `ads.txt`·`robots.txt`·`sitemap.xml` 수정
5. 비밀키·토큰이 필요한 단계
- 비밀값은 절대 커밋하지 않는다. `dist/`·`node_modules/`·`screenshots/` 커밋 금지.

## 3. 작업 절차
1. 관련 파일을 먼저 읽고 현재 동작을 한 줄로 요약한다.
2. 계획을 **3줄 이내**로 먼저 쓰고(무엇을·왜·영향 범위), 그다음 코드를 고친다.
3. 변경은 **최소 diff**. 요청 밖 리팩터링·포맷팅·의존성 업그레이드를 섞지 않는다.
4. 빌드·테스트를 실제로 돌리고 출력을 그대로 붙인다. 못 돌렸으면 "못 돌림"이라고 쓴다.
5. 1커밋 = 1목적. 메시지는 `feat|fix|chore|refactor|docs(scope): 한국어 요약`.

## 4. 코드 규칙
- TypeScript `strict`. `any`·`@ts-ignore` 금지(불가피하면 `unknown` + 타입 가드).
- 규칙 엔진 5종은 `src/lib/rules/`(mask·summarize·email·sql·meeting·route)의 순수 함수. 컴포넌트에 로직을 넣지 않는다.
- 모델 카탈로그·용량·dtype·라이선스는 `src/lib/models.ts` 한 곳에서만 읽는다.
- 표기 통일: 화면의 모델 크기는 가중치+토크나이저 합계(490MB / 1.23GB)로 라디오·버튼·게이지가 모두 같은 값을 쓴다.
- 런타임은 `/ort/` 자체 호스팅만 쓴다(CDN 호출 금지). 규칙 모드에서는 transformers.js 청크·ORT wasm을 아예 요청하지 않는다.
- `public/sw.js`(서비스 워커) 캐시를 바꾸면 캐시 버전을 올려 옛 껍데기가 남지 않게 한다.
- 스타일은 Tailwind 4 유틸만. 문구는 한국어. 모바일 360px 가로 스크롤 0, 터치 타깃 44px 이상.

## 5. 개인정보·정확성 문구 원칙 (필수)
- **"1바이트도 서버로 안 나감"이라고 쓰지 않는다.** 모델 다운로드(GET)와 AdSense 요청이 실제로 있기 때문이다.
- 화면 문구: "내 입력 외부 전송 0 B" + 모델 수신/광고 요청을 분리 표시(실측).
- 대화는 localStorage(최근 80개), 모델은 Cache API. 서버 저장 없음 — 이 구조를 깨지 않는다.
- WebGPU가 없거나 `shader-f16`이 없으면 규칙 모드로 자동 폴백하고 화면에 경고를 남긴다. 폴백을 제거하지 않는다.
- 0.5B/1.5B 모델의 한계(긴 추론·최신 정보·정확한 계산에 약함)를 README와 화면 안내에서 과장 없이 유지한다.

## 6. AdSense·개인정보방침 (필수)
- `public/ads.txt`(pub-2988340683154911)를 지우거나 도메인을 바꾸지 않는다.
- 광고 스크립트는 현재 실제 배포 도메인(`localai.trendtopichub.com`, `*.vercel.app`)에서만 로드한다. 프리뷰 노출을 줄이려면 `*.vercel.app`을 빼는 변경을 **승인 후**에만 한다.
- 광고 슬롯 ID는 `src/lib/constants.ts`의 `ADSENSE_SLOT`(`2131505470`) 한 곳에서만 읽는다.
- `src/components/PrivacyMonitor.tsx`의 실시간 "외부 전송 0 B" 집계(fetch·XHR·sendBeacon 후킹)를 약화시키지 않는다.
- 개인정보처리방침 `/privacy`(`src/pages/Privacy.tsx`), 약관 `/terms`, `/about` 푸터 링크 유지.
- 광고가 채팅 입력창·전송 버튼을 가리지 않게 모바일 390px에서 확인한다. 실제 광고 ID로 자체 클릭 금지.

## 7. 배포·검증 점검 (푸시 후)
| # | 항목 | 확인 |
|---|---|---|
| 1 | 빌드 | `tsc -b && vite build` 통과, 경고 0 |
| 2 | 테스트 | `vitest run` 전부 통과 |
| 3 | 도메인 | `https://localai.trendtopichub.com/` HTTP 200, 콘솔 에러 0 |
| 4 | 광고·방침 | `/ads.txt` 200, `/privacy`·`/about`·`/terms` 정상 |
| 5 | 규칙 모드 | 개인정보 가리기·요약·메일 다듬기·SQL 점검·회의록 5종 동작 |
| 6 | 모바일 | 390×844 가로 스크롤 0, WebGPU 없을 때 규칙 모드 폴백 |

## 8. 커밋·PR
```bash
npm run build && npm test
git add -A && git commit -m "fix(rules): 변경 요약"
git push origin <branch>
```
- PR 본문: ①무엇을 ②왜 ③검증(명령 출력) ④사용자 영향 ⑤롤백 방법.

## 9. 응답 형식
1. 결론 1줄
2. 변경 파일 목록(경로 + 한 줄 설명)
3. 실행한 명령과 결과 요약(실패는 그대로)
4. 다음에 운영자가 할 일(있다면 번호로)
5. 승인이 필요한 항목이 있으면 맨 끝에 `승인 필요: …` 한 줄

## 10. 하지 말 것
- 요청 없는 의존성 추가·메이저 업그레이드, CDN 의존 추가
- 승인 없는 프로덕션 배포·결제 연동·광고 슬롯 변경
- 확인 없이 "배포 완료"라고 쓰기
- 사용자 데이터·키를 로그에 출력
- 광고 클릭 유도 문구, 실제 광고 ID로 자체 테스트

---

<!-- 초안 생성 2026-12-20 · documents/coding-setup/CLAUDE_AGENTS_PATCH_PLAN.md · 승인 후 커밋 -->
