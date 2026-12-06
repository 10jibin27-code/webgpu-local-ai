import { Link, NavLink, Outlet } from 'react-router-dom'
import { CONTACT_EMAIL, NAV,SITE_NAME, SITE_URL } from '../lib/constants'

function Mark() {
  return (
    <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-lime text-[#0a1206] shadow-[0_0_24px_rgba(198,247,90,0.25)]">
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2">
        <rect x="4" y="10" width="16" height="10" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    </span>
  )
}

export default function Layout() {
  return (
    <>
      <div className="site-bg" aria-hidden />
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#050805]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[62px] w-full max-w-[1180px] items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5" aria-label={`${SITE_NAME} 홈`}>
            <Mark />
            <span className="text-[15px] font-black tracking-tight">
              {SITE_NAME}
              <span className="ml-1.5 hidden text-[10px] font-bold uppercase tracking-[0.18em] text-dim sm:inline">
                LocalBiseo
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="주요 메뉴">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2 text-[12.5px] font-semibold text-mist transition hover:bg-white/[0.05] hover:text-cream"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <NavLink
              to="/about"
              className="hidden rounded-lg px-3 py-2 text-[12.5px] font-semibold text-mist transition hover:text-cream sm:block"
            >
              소개
            </NavLink>
            <a href="/#workspace" className="btn-lime !px-3.5 !py-2 text-[12px]">
              무료로 쓰기
            </a>
          </div>
        </div>
      </header>

      <main className="relative">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-white/[0.06]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-10 sm:px-6">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-[420px]">
              <div className="flex items-center gap-2.5">
                <Mark />
                <span className="text-[14px] font-black">{SITE_NAME}</span>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-dim">
                서버·로그인·추적 없이 브라우저 안에서만 돌아가는 개인용 AI 도구.
                회의록·고객 문의·계약 메모처럼 밖으로 내보내기 찜찜한 글을 다룹니다.
              </p>
              <p className="mt-3 text-[11px] text-dim/80">{CONTACT_EMAIL}</p>
            </div>
            <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-[12px] sm:gap-x-16">
              <Link to="/about" className="text-mist hover:text-cream">소개</Link>
              <a href="/#faq" className="text-mist hover:text-cream">자주 묻는 질문</a>
              <Link to="/privacy" className="text-mist hover:text-cream">개인정보처리방침</Link>
              <Link to="/terms" className="text-mist hover:text-cream">이용약관</Link>
              <a href="https://hub.trendtopichub.com" className="text-mist hover:text-cream" target="_blank" rel="noopener noreferrer">
                다른 웹앱 ↗
              </a>
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-mist hover:text-cream">문의</a>
            </div>
          </div>
          <div className="mt-8 border-t border-white/[0.06] pt-5 text-[10.5px] leading-relaxed text-dim/80">
            <p>
              {SITE_NAME}는 의료·법률·세무·투자 조언이 아닌 글쓰기 보조 도구입니다. AI와 규칙 엔진의
              결과는 틀릴 수 있으니 중요한 문서는 직접 확인하세요.
            </p>
            <p className="mt-1.5">
              © 2026 트렌드토픽허브 · {SITE_URL.replace('https://', '')} · 광고는 Google AdSense로 표시됩니다.
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
