import { CONTACT_EMAIL, SITE_NAME } from '../lib/constants'

export default function Privacy() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-16 pt-10 sm:px-6">
      <p className="label-xs">PRIVACY</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,34px)] font-black leading-tight text-cream">
        개인정보처리방침
      </h1>
      <p className="mt-2 text-[11.5px] text-dim">시행일 2026년 12월 6일 · 버전 1.0</p>

      <div className="mt-5 space-y-5 text-[12.5px] leading-relaxed text-mist">
        <section>
          <h2 className="text-[15px] font-black text-cream">1. 핵심 요약</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>회원가입·로그인이 없고, 이름·전화번호·이메일을 받지 않습니다.</li>
            <li>입력한 글과 대화는 <strong className="text-cream">브라우저(내 기기) 안에서만</strong> 처리됩니다. 서버로 전송하지 않습니다.</li>
            <li>AI 모델 파일은 원할 때 Hugging Face에서 <strong className="text-cream">받기만</strong> 하며, 대화 내용은 전송하지 않습니다.</li>
            <li>대화 기록은 이 브라우저의 localStorage에만 저장되고, [새 대화]로 지울 수 있습니다.</li>
            <li>광고는 Google AdSense로 표시되며, 광고 요청은 대화 내용과 무관합니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">2. 입력한 내용(대화·문서)</h2>
          <p className="mt-2">
            사용자가 붙여 넣은 텍스트는 메모리와 브라우저 저장소에서 처리됩니다. {SITE_NAME}는 이를
            받아 저장하는 서버를 운영하지 않으며, 입력을 본문에 담아 보내는 POST·PUT·PATCH·beacon
            요청을 만들지 않습니다. 화면의 <strong className="text-cream">네트워크 모니터</strong>가
            페이지를 연 뒤 발생한 본문 요청을 세어 0바이트인지 보여 줍니다.
          </p>
          <p className="mt-2">
            규칙 엔진은 브라우저에서 정규식과 규칙으로 동작합니다. AI 모델을 켠 경우에도 추론은
            기기의 GPU(WebGPU) 또는 CPU(WASM)에서 실행되며, 입력이 외부 AI API로 가지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">3. 모델 파일 내려받기</h2>
          <p className="mt-2">
            AI 모델을 처음 켤 때 huggingface.co에서 모델 가중치(0.5B 483MB · 1.5B 1.22GB)와
            토크나이저·설정 파일(약 7MB)을 내려받아 합계 약 490MB 또는 1.23GB가 됩니다. 이때 Hugging
            Face는 접속 IP·브라우저 정보·요청한 모델명 등 일반적인 서버 로그를 남길 수 있으며, 이는
            Hugging Face의 개인정보처리방침을 따릅니다. 내려받는 요청에는
            대화 내용이 포함되지 않습니다. WASM 실행 파일은 이 사이트의 도메인에서만 받습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">4. 브라우저에 저장하는 정보</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong className="text-cream">localStorage</strong>: 최근 대화 80개 메시지와 설정(모델 선택·마스킹 강도·말투).</li>
            <li><strong className="text-cream">Cache API</strong>: 내려받은 모델 파일. 다음 방문에 다시 받지 않도록 보관합니다.</li>
            <li>저장을 원하지 않으면 [새 대화]와 [캐시 삭제]를 누르거나, 브라우저 설정에서 이 사이트의 데이터를 지우세요.</li>
            <li>삼성 인터넷·Safari 등 일부 브라우저는 저장소를 자동 정리할 수 있습니다. 모델을 켤 때 영구 보관을 요청하지만 보장되지는 않습니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">5. 광고와 제3자</h2>
          <p className="mt-2">
            본 사이트는 Google AdSense를 통해 광고를 표시합니다. Google을 포함한 제3자 광고 사업자는
            쿠키를 사용해 이전 방문 기록에 기반한 광고를 게재할 수 있습니다. 사용자는{' '}
            <a className="text-lime hover:underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
              Google 광고 설정
            </a>
            에서 맞춤 광고를 끌 수 있습니다. 광고 스크립트가 만드는 요청은 네트워크 모니터에
            ‘광고’로 분류되며, 대화 내용을 담지 않습니다. 광고 차단기를 써도 모든 기능을 사용할 수
            있습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">6. 수집하지 않는 것</h2>
          <p className="mt-2">
            이름·전화번호·주소·생년월일 같은 계정 정보, 위치, 연락처, 카메라·마이크, 분석 도구(GA 등)의
            행동 로그를 수집하지 않습니다. 쿠키를 직접 심지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">7. 아동의 이용</h2>
          <p className="mt-2">
            만 14세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 알면서 수집하지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">8. 방침 변경과 문의</h2>
          <p className="mt-2">
            기능이나 제3자 서비스가 바뀌면 이 방침을 먼저 갱신하고 시행일을 표시합니다. 문의는{' '}
            <a className="text-lime hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            로 보내 주세요.
          </p>
        </section>
      </div>
    </div>
  )
}
