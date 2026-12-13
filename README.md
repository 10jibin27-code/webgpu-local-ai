# 🔒 로컬비서 (LocalBiseo) — 브라우저 안에서만 돌아가는 AI 비서

회의록·고객 문의·계약 메모·SQL처럼 **클라우드 AI에 올리기 찜찜한 글**을
내 기기(브라우저) 안에서만 요약·마스킹·다듬는 웹앱. 서버·로그인·추적 없음, 서버 비용 0원.

- 예정 도메인: `https://localai.trendtopichub.com`
- 스택: Vite 7 + React 19 + TypeScript 5.9 + Tailwind CSS v4
- AI 실행: **transformers.js v4.3** + ONNX Runtime Web **WebGPU**(없으면 CPU/WASM 옵트인)
- 모델: Qwen2.5 Instruct 0.5B(q4f16, 가중치 483MB · 내려받기 490MB) / 1.5B(q4f16, 가중치 1.22GB · 내려받기 1.23GB), Apache-2.0
- 모델 다운로드 전에도 **0MB 규칙 엔진**으로 개인정보 가리기·요약·답장·SQL 점검·회의록 정리 사용

## 핵심 설계

| 요구 | 구현 |
| --- | --- |
| 첫 화면 즉시 가치 | 규칙 엔진 5종이 다운로드 0MB로 즉시 동작. 예시 문장이 채워진 체험 버튼 |
| WebGPU 진단 | 어댑터명·백엔드·버퍼 한도·기기 RAM·shader-f16 배지. **VRAM은 웹 표준에 없어 ‘비공개’로 정직하게 표시** |
| 100% 폴백 | WebGPU 없음 → 규칙 모드 / 데스크톱은 CPU(WASM) 옵트인 / 모바일은 규칙 모드만 |
| 다운로드 관리 | 파일별 진행률 합산(%, MB), Cache API 저장, 영구 저장 요청, 캐시 삭제. 화면 크기 표기는 가중치+토크나이저 합계(490MB / 1.23GB)로 라디오·버튼·게이지가 동일 |
| 네트워크 0바이트 | fetch·XHR·sendBeacon을 가로채 본문 요청을 실시간 집계. 광고/모델/내 요청 분리 표시 |
| 한국어 비서 기능 | 개인정보 가리기, 추출 요약, 메일 다듬기, SQL·코드 점검, 회의록 액션 아이템 |
| 기록 | 대화는 localStorage(최근 80개). Markdown/TXT 내보내기, 새 대화 |
| 수익화·SEO | AdSense `ca-pub-2988340683154911`, ads.txt, robots, sitemap, WebApplication+FAQ JSON-LD, OG 1200×630, /about /privacy /terms |

## 명령

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # tsc -b && vite build
npm run preview   # 빌드 결과 미리보기
npm test          # vitest run (60 tests)
```

검수용 내부 훅(일반 방문자에게 노출되지 않음): `/?smoke=1&smokeDevice=wasm&smokeDtype=q8` —
UI의 모델 자리에 135M 검수 모델을 넣어 다운로드→생성→캐시 삭제 경로만 확인할 때 쓴다.

## 폴더

```
src/
  lib/
    gpu.ts        # WebGPU 어댑터 진단 (adapter.info, limits, shader-f16)
    models.ts     # 모델 카탈로그(용량·dtype·라이선스), 저장소/캐시 관리
    llm.ts        # transformers.js 지연 로드, 진행률, 스트리밍 생성, 캐시 확인
    netmon.ts     # fetch/XHR/beacon 후킹 → 외부 전송 0바이트 모니터
    chat.ts       # 메시지·설정 저장, MD/TXT 내보내기
    presets.ts    # 6개 프리셋(자유 대화 + 5개 도구)과 LLM 지시문
    rules/
      mask.ts     # 주민번호·전화·카드(Luhn)·계좌·주소·이름 + 3단계 강도
      summarize.ts# 문장 점수화 추출 요약 + 숫자/날짜/할 일
      email.ts    # 해요체→합니다체, 군더더기 제거, 제목 후보
      sql.ts      # SQL 포맷·위험 점검·설명, 코드 비밀키/실수 점검
      meeting.ts  # 결정·담당자·마감일 추출 (상대 날짜 계산)
      route.ts    # 자유 대화에서 도구 자동 선택
  components/     # EnginePanel · ChatPanel · PrivacyMonitor · Markdown · AdSlot · Layout
  pages/          # Home · About · Privacy · Terms · NotFound
public/
  sw.js           # 서비스 워커: 앱 껍데기·폰트·ORT 런타임 캐시 → 오프라인 재방문
  ort/            # ONNX Runtime Web wasm (jsep + asyncify, 자체 호스팅)
  fonts/          # Pretendard 400/700/900
  og-cover.png    # 1200×630
scripts/
  visual-check.cjs# 데스크톱 1280×800 / 모바일 390×844 실브라우저 검수 + 스크린샷
  e2e-llm.cjs     # 로컬 모델 로드→생성→내보내기→캐시 삭제 E2E
  og-shot.cjs     # OG 이미지 재생성
  og.html         # OG 이미지 원본
```

## 모델·용량

| 카드 | HF repo | dtype | 대표 파일 | 다운로드 |
| --- | --- | --- | --- | --- |
| 초경량 AI | `onnx-community/Qwen2.5-0.5B-Instruct` | q4f16 (WASM은 q8) | `onnx/model_q4f16.onnx` | 가중치 483MB · 합계 490MB (WASM 519MB) |
| 균형 AI | `onnx-community/Qwen2.5-1.5B-Instruct` | q4f16 (WASM은 q8) | `onnx/model_q4f16.onnx` | 가중치 1.22GB · 합계 1.23GB (WASM 1.59GB) |

- 크기 기준: HF 파일 메타데이터, 1MB = 1,000,000바이트. 합계 = `onnx/model_q4f16.onnx` + `tokenizer.json`(7.03MB) + 설정·생성 설정(수 KB).
  라디오 카드·받아서 켜기 버튼·진행 게이지 전체 크기가 모두 이 합계를 쓴다(이전엔 483MB와 게이지 490MB가 어긋났음).

- Qwen2.5는 공식 다국어에 한국어가 포함되고 Apache-2.0(표기 의무 없음)이라 선택.
- Gemma-3-270m은 q4f16 WebGPU에서 깨지는 사례가 알려져 있고, Llama-3.2-1B는 한국어 공식 지원이
  아니면서 1.24GB로 더 큼. Qwen3-0.6B(570MB)는 thinking 토큰이 기본 켜져 초기 지연이 커 v1에서 제외.
- 런타임은 `/ort/`에서만 받는다(CDN 호출 없음). 첫 모델 실행 때 transformers.js 청크(약 590KB)와
  ORT wasm(26MB)을 받고, 규칙 모드는 이 파일들을 아예 요청하지 않는다.

## 개인정보·정확성 문구 원칙

- “1바이트도 서버로 안 나감”이라고 쓰지 않는다. 모델 다운로드(GET)와 AdSense 요청이 실제로 있기 때문.
- 화면 문구: **“내 입력 외부 전송 0 B”** + 모델 수신/광고 요청을 분리 표시 (실측).
- 대화는 localStorage, 모델은 Cache API. 서버 저장 없음.
- 광고 스크립트는 실제 배포 도메인(`localai.trendtopichub.com`, `*.vercel.app`)에서만 로드해
  로컬 검수에서는 외부 요청 자체가 없다.

## 검수 결과 (2026-12-06)

- `npm run build` 통과 (tsc + vite). dist 81MB 중 첫 로딩 JS 365KB(gzip 119KB) + CSS 45KB(gzip 8KB).
- `npm test` **60 tests 통과** — 마스킹 12, 요약 7, 메일 8, SQL/코드 10, 회의록 10, 라우팅 6, 내보내기 4, 도메인 분류 3.
- **Playwright 실브라우저** 데스크톱 1280×800 / 모바일 390×844
  - WebGPU 어댑터 진단(`google · swiftshader`, shader-f16 없음)과 폴백 안내 표시
  - 개인정보 가리기(6건: 휴대폰·주민번호·카드·이메일·주소·이름) → 안전 점수 0/100
  - 요약·메일 다듬기·SQL 점검·회의록 정리 결과 렌더링
  - Markdown 내보내기 파일 저장(4,076 bytes, 머리말·메시지 포함)
  - 새 대화 비우기, 개인정보/소개/약관 페이지, 모바일 가로 넘침 없음(390/390)
  - **콘솔 에러 0건** (데스크톱·모바일)
  - 스크린샷: `screenshots/`
- **로컬 모델 E2E** (`scripts/e2e-llm.cjs`, 135M 검수용 모델 / WASM)
  - 모델 139MB를 6초에 받아 세션 생성, `지금 대화에 연결됨` 표시
  - 스트리밍 생성 완료(약 161초, 40토큰 제한), 답변이 대화에 표시되고 TXT 내보내기에 포함
  - 캐시 삭제 → 저장소 0MB, 모델 연결 해제, 규칙 모드 복귀
  - 콘솔 에러 0건
- **WebGPU 실행 한계(검수 환경)**: 소프트웨어 어댑터(SwiftShader)는 `shader-f16`이 없어
  q4f16 생성이 `BufferManager::Download ... MapAsyncStatus` 오류로 실패. 앱은 이를 감지해
  **규칙 엔진으로 자동 폴백하고 화면에 경고 문구를 남긴다.** 실제 GPU 기기(Android Chrome,
  데스크톱 dGPU, Safari 26+)에서의 생성 검증은 배포 후 실기기에서 확인해야 한다.
- Qwen2.5 0.5B 실모델은 검수 컨테이너 RAM(2GB)에서 WASM 세션이 `std::bad_alloc`/렌더러 종료로
  실패해 완료하지 못했다(모델 파일 자체는 HF에서 정상 다운로드). 4GB 이상 기기에서 확인 필요.

## 배포 (실행하지 않음 — 승인 후)

1. GitHub 새 레포 생성 후 push — 작성자 `박지빈 <10jibin27@gmail.com>`
2. Vercel 프로젝트 연결 (Framework: Vite, Output: `dist`, `vercel.json` 포함)
3. 가비아 DNS: `localai` CNAME → `cname.vercel-dns.com`
4. Google Search Console·네이버 서치어드바이저·Bing 사이트맵 제출
5. AdSense 슬롯: 현재 공용 `1577792542` → 로컬비서 전용 슬롯 발급 후 `constants.ts` 교체

예상 비용: **0원** (Vercel 무료 + 기존 trendtopichub.com 서브도메인)

## 알려진 한계

- 0.5B/1.5B 모델은 거대 모델보다 똑똑하지 않다. 긴 추론·최신 정보·정확한 계산은 약하다.
- 규칙 마스킹은 형식이 정확한 값만 잡는다. 이름·얼굴·첨부파일은 직접 확인해야 한다.
- WASM 실행은 매우 느리다(검수: 135M 모델 40토큰 ≈ 160초, 첫 토큰 전 메인 스레드 정지).
  실제 사용은 WebGPU를 권장하고, WASM은 짧은 작업·비상용으로만 안내한다.
- 모바일 Safari/Chrome의 WebGPU·저장소 정책은 기기·OS 버전에 따라 다르다. 실기기 확인 필요.
- 오프라인 재방문은 ‘한 번 방문한 뒤’부터다. 첫 방문·모델 다운로드·광고에는 인터넷이 필요하다.
