import { CONTACT_EMAIL, SITE_NAME } from '../lib/constants'

export default function Terms() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-16 pt-10 sm:px-6">
      <p className="label-xs">TERMS</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,34px)] font-black leading-tight text-cream">이용약관</h1>
      <p className="mt-2 text-[11.5px] text-dim">시행일 2026년 12월 6일 · 버전 1.0</p>

      <div className="mt-5 space-y-5 text-[12.5px] leading-relaxed text-mist">
        <section>
          <h2 className="text-[15px] font-black text-cream">1. 서비스</h2>
          <p className="mt-2">
            {SITE_NAME}는 브라우저에서 동작하는 무료 글쓰기·정리 도구입니다. 회원가입 없이 이용하며,
            서버에 계정이나 대화를 보관하지 않습니다. 회사는 사전 고지 후 기능을 바꾸거나 중단할 수
            있습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">2. 이용자의 책임</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>입력하는 내용에 대한 권리와 책임은 이용자에게 있습니다.</li>
            <li>타인의 개인정보를 권한 없이 처리하거나, 불법·유해한 목적으로 사용해서는 안 됩니다.</li>
            <li>회사 규정·계약상 외부 AI 도구 사용 제한이 있는 자료는 이용자 책임으로 판단해 사용해야 합니다.</li>
            <li>생성·마스킹 결과를 외부로 보내기 전에 직접 확인해야 합니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">3. 정확성과 면책</h2>
          <p className="mt-2">
            이 도구는 의료·법률·세무·투자·보안 자문이 아닙니다. 규칙 엔진과 소형 AI 모델의 결과는
            틀릴 수 있고, 모든 개인정보 형식을 잡아내지 못할 수 있습니다. 회사는 결과의 정확성,
            특정 기기·브라우저에서의 동작, 데이터 손실에 대해 법이 허용하는 범위에서 책임을 지지
            않습니다. 중요한 문서는 반드시 원문과 대조하세요.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">4. 모델과 오픈소스</h2>
          <p className="mt-2">
            AI 모델(Qwen2.5 Instruct)은 Apache-2.0 라이선스로 배포되며, transformers.js·ONNX Runtime
            등 오픈소스 소프트웨어를 사용합니다. 각 라이선스가 적용됩니다. 모델 파일은 이용자의
            브라우저에 저장되며 회사가 배포·보증하지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">5. 광고</h2>
          <p className="mt-2">
            서비스는 Google AdSense 광고를 포함합니다. 광고 내용과 광고주와의 거래는 이용자와 광고주
            사이의 일이며, 회사는 그에 대해 책임지지 않습니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">6. 준거법과 문의</h2>
          <p className="mt-2">
            이 약관은 대한민국 법률에 따릅니다. 문의는{' '}
            <a className="text-lime hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            로 보내 주세요.
          </p>
        </section>
      </div>
    </div>
  )
}
