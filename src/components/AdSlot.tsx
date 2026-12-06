import { useEffect, useRef, useState } from 'react'
import { ADSENSE_SLOT } from '../lib/constants'

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>
  }
}

/**
 * 애드센스 슬롯. 로컬(개발·검수)에서는 광고 스크립트를 부르지 않아
 * 콘솔 오류 없이 같은 자리에 자체 안내 카드를 보여준다.
 */
export default function AdSlot({ className = '' }: { className?: string }) {
  const insRef = useRef<HTMLModElement>(null)
  const [status, setStatus] = useState<'pending' | 'filled' | 'unfilled'>(
    import.meta.env.PROD ? 'pending' : 'unfilled',
  )

  useEffect(() => {
    if (!import.meta.env.PROD) return
    try {
      window.adsbygoogle = window.adsbygoogle ?? []
      window.adsbygoogle.push({})
    } catch {
      setStatus('unfilled')
      return
    }
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      const current = insRef.current?.getAttribute('data-ad-status')
      if (current === 'filled') {
        setStatus('filled')
        window.clearInterval(timer)
      } else if (current === 'unfilled' || Date.now() - startedAt > 5000) {
        setStatus('unfilled')
        window.clearInterval(timer)
      }
    }, 400)
    return () => window.clearInterval(timer)
  }, [])

  if (status === 'unfilled') {
    return (
      <aside
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.022] px-4 py-3 ${className}`}
        aria-label="트렌드토픽허브 안내"
      >
        <p className="text-[11px] font-semibold text-mist/70">
          광고 없이도 모든 기능을 씁니다. 북마크해 두면 다음에 바로 열려요.
        </p>
        <a
          href="https://hub.trendtopichub.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-bold text-lime/80 hover:text-lime"
        >
          무료 웹앱 모음 ↗
        </a>
      </aside>
    )
  }

  return (
    <div className={`overflow-hidden rounded-2xl border border-white/[0.07] px-2 py-2 ${className}`}>
      <p className="px-2 pb-1 text-[9px] tracking-[0.2em] text-dim">광고</p>
      <ins
        ref={insRef}
        className="adsbygoogle block"
        style={{ display: 'block', minHeight: 90 }}
        data-ad-client="ca-pub-2988340683154911"
        data-ad-slot={ADSENSE_SLOT}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  )
}
