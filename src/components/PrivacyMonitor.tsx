import { useSyncExternalStore } from 'react'
import { getNetSnapshot, subscribeNet } from '../lib/netmon'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

/**
 * 이 페이지가 연 뒤로 밖으로 나간 요청을 실시간으로 보여 준다.
 * '내 입력 전송'은 광고 도메인을 제외한 본문 요청(POST/PUT/PATCH/beacon)의 바이트 합.
 */
export default function PrivacyMonitor({ compact = false }: { compact?: boolean }) {
  const net = useSyncExternalStore(subscribeNet, getNetSnapshot, getNetSnapshot)
  const userBytes = Math.max(0, net.writeBytes - net.adBytes)
  const clean = userBytes === 0
  const writes = net.entries.filter((entry) => entry.method !== 'GET' && entry.method !== 'HEAD')

  return (
    <section
      className={`rounded-2xl border ${
        clean ? 'border-lime/20 bg-lime/[0.035]' : 'border-amber/30 bg-amber/[0.06]'
      } ${compact ? 'px-3 py-2.5' : 'px-4 py-3.5'}`}
      aria-label="네트워크 전송 모니터"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-dim">
            <span
              className={`h-1.5 w-1.5 rounded-full ${clean ? 'bg-lime animate-pulse-dot' : 'bg-amber'}`}
            />
            내 입력 외부 전송
          </p>
          <p className={`mono mt-1 font-black leading-none ${compact ? 'text-[26px]' : 'text-[32px]'} ${clean ? 'text-lime' : 'text-amber'}`}>
            {clean ? '0 B' : formatBytes(userBytes)}
          </p>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-mist/80">
            {clean
              ? '이 페이지를 연 뒤 입력을 실어 보낸 요청이 없습니다.'
              : '입력을 실은 요청이 감지됐습니다. 아래 기록을 확인하세요.'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[9.5px] font-bold text-dim">모델 수신</p>
          <p className="mono text-[12px] font-bold text-mist">
            {net.modelBytes > 0 ? formatBytes(net.modelBytes) : '0 B'}
          </p>
          <p className="mt-1.5 text-[9.5px] font-bold text-dim">요청 {net.requests}건</p>
        </div>
      </div>

      {!compact ? (
        <details className="mt-2.5 border-t border-white/[0.07] pt-2">
          <summary className="flex items-center justify-between text-[10px] font-bold text-dim">
            <span>전송 기록 보기</span>
            <span className="mono">{writes.length}건</span>
          </summary>
          {writes.length === 0 ? (
            <p className="mt-2 text-[10px] leading-relaxed text-dim/80">
              본문을 실은 요청이 0건입니다. 모델 내려받기는 GET(받기)이고, 광고 스크립트 요청은
              ‘광고’로 따로 셉니다.
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {writes.slice(-6).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="mono truncate text-mist">
                    {entry.method} {entry.host}
                    {entry.path !== '/' ? entry.path : ''}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${
                      entry.kind === 'ads' ? 'bg-amber/15 text-amber' : 'bg-danger/15 text-danger'
                    }`}
                  >
                    {entry.kind === 'ads' ? '광고' : '내 요청'} · {formatBytes(entry.bytes)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </details>
      ) : null}
    </section>
  )
}
