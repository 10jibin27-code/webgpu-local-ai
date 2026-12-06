import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-[680px] flex-col items-center justify-center px-4 text-center">
      <p className="mono text-[64px] font-black leading-none text-lime/20">404</p>
      <h1 className="mt-2 text-[22px] font-black text-cream">이 주소에는 아무것도 없어요</h1>
      <p className="mt-2 text-[12px] leading-relaxed text-dim">
        링크가 오래됐거나 주소가 틀렸을 수 있습니다. 작업실로 돌아가면 바로 쓸 수 있어요.
      </p>
      <Link to="/" className="btn-lime mt-5">작업실로 가기</Link>
    </div>
  )
}
