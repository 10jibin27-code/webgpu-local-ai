import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../lib/constants'

export default function About() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-16 pt-10 sm:px-6">
      <p className="label-xs">ABOUT</p>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,34px)] font-black leading-tight text-cream">
        서버에 올리기 애매한 글을 위한 도구
      </h1>
      <p className="mt-3 text-[13px] leading-[1.9] text-mist">
        {SITE_NAME}는 회의록·고객 문의·계약 메모처럼 <strong className="text-cream">밖으로 내보내기 찜찜한 글</strong>을
        처리하려고 만들었습니다. 클라우드 AI는 편하지만, 그 글은 어딘가의 서버로 올라갑니다. 이 앱은
        그 전송 자체를 없애는 쪽을 택했습니다.
      </p>

      <div className="mt-7 space-y-6 text-[12.5px] leading-[1.9] text-mist">
        <section>
          <h2 className="text-[15px] font-black text-cream">무엇이 다른가</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>모델이 없어도 <strong className="text-cream">0MB로 즉시</strong> 개인정보 가리기·요약·답장 다듬기가 됩니다.</li>
            <li>AI 모델은 사용자가 원할 때만 내려받고, 추론은 브라우저(WebGPU 또는 CPU)에서 합니다.</li>
            <li>대화를 실어 보내는 요청을 만들지 않으며, 화면의 모니터가 이를 실시간으로 셉니다.</li>
            <li>계정·로그인·추적 스크립트가 없습니다. 광고만 Google AdSense로 표시됩니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">어떻게 만들었나</h2>
          <p className="mt-2">
            React + TypeScript + Vite로 만든 정적 웹앱입니다. AI 실행은{' '}
            <strong className="text-cream">transformers.js v4</strong>와 ONNX Runtime Web을 쓰고, 모델은
            한국어를 지원하는 Qwen2.5 Instruct 0.5B(q4f16, 가중치 483MB · 내려받기 약 490MB)·1.5B(q4f16,
            가중치 1.22GB · 내려받기 약 1.23GB)를 씁니다. 표시 크기는 토크나이저·설정 파일을 더한 합계로,
            진행 게이지와 같은 기준입니다.
            모델 가중치는 Apache-2.0 라이선스로 배포됩니다. 규칙 엔진은 정규식·휴리스틱으로 직접
            구현했고, 단위 테스트로 검증합니다.
          </p>
          <p className="mt-2">
            WebGPU가 없는 기기에서는 규칙 엔진만 씁니다. 데스크톱에서 CPU(WASM) 모드를 직접 켤 수
            있지만, 0.5B 모델도 매우 느리므로 짧은 작업에만 권합니다.
          </p>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">검증한 것 / 못 한 것</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>빌드·단위 테스트·데스크톱(1280×800)·모바일(390×844) 실제 브라우저 렌더링과 콘솔 오류 0건을 확인했습니다.</li>
            <li>실제 ONNX 모델(검수용 135M)로 내려받기→스트리밍 생성→내보내기→캐시 삭제 경로를 검수했습니다. Qwen 0.5B/1.5B의 실기기 실행은 배포 후 확인이 필요합니다.</li>
            <li>모든 GPU·브라우저·기기에서의 속도와 정확도는 보장하지 않습니다. iPhone·Safari는 실기기 확인이 더 필요합니다.</li>
            <li>규칙 기반 마스킹은 정해진 형식만 잡습니다. 이름·얼굴·첨부파일은 직접 확인해야 합니다.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-[15px] font-black text-cream">만든 사람</h2>
          <p className="mt-2">
            트렌드토픽허브의 작은 웹 도구 중 하나입니다. 문의·버그 제보는{' '}
            <a className="text-lime hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            로 보내 주세요. 서비스 주소는 {SITE_URL.replace('https://', '')}입니다.
          </p>
        </section>
      </div>

      <div className="mt-8 flex gap-2">
        <Link to="/" className="btn-lime">작업실로 가기</Link>
        <Link to="/privacy" className="btn-ghost">개인정보처리방침</Link>
      </div>
    </div>
  )
}
