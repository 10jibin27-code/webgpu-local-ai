import { useEffect, useRef, useState } from 'react'
import { PRESETS, PRESET_ORDER, type PresetId } from '../lib/presets'
import type { ChatMessage, Settings } from '../lib/chat'
import Markdown from './Markdown'

interface Props {
  messages: ChatMessage[]
  preset: PresetId
  settings: Settings
  busy: 'rules' | 'model' | null
  engineLabel: string
  onPreset: (preset: PresetId) => void
  onSettings: (patch: Partial<Settings>) => void
  onSend: (text: string) => void
  onStop: () => void
  onNew: () => void
  onExport: (format: 'md' | 'txt') => void
  onRunSample: (preset: PresetId) => void
}

function timeLabel(at: number): string {
  return new Date(at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
}

const QUICK = [
  { preset: 'mask' as PresetId, label: '고객 문의 가리기', emoji: '🕶️' },
  { preset: 'meeting' as PresetId, label: '회의록 정리', emoji: '🗒️' },
  { preset: 'code' as PresetId, label: 'SQL 점검', emoji: '🧩' },
]

export default function ChatPanel(props: Props) {
  const { messages, preset, settings, busy, engineLabel } = props
  const [draft, setDraft] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [confirmNew, setConfirmNew] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottom = useRef(true)

  const current = PRESETS[preset]

  const anchoredRef = useRef<string | null>(null)

  useEffect(() => {
    const node = scrollRef.current
    if (!node) return
    const last = messages[messages.length - 1]
    // 새 답변이 완성되면 그 답변의 첫 줄이 보이게 맞춘다 (긴 답변의 끝만 보이는 문제 방지)
    if (last && last.role === 'assistant' && !last.pending && last.id !== anchoredRef.current) {
      anchoredRef.current = last.id
      if (last.content.length > 220) {
        const element = node.querySelector<HTMLElement>(`[data-mid="${last.id}"]`)
        if (element) {
          const top =
            element.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 10
          node.scrollTop = Math.max(0, top)
          return
        }
      }
    }
    if (!stickToBottom.current) return
    node.scrollTop = node.scrollHeight
  }, [messages])

  useEffect(() => {
    const node = textareaRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(200, Math.max(84, node.scrollHeight))}px`
  }, [draft])

  const send = () => {
    const text = draft.trim()
    if (!text || busy) return
    props.onSend(text)
    setDraft('')
    stickToBottom.current = true
  }

  const copyMessage = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      window.setTimeout(() => setCopiedId(null), 1600)
    } catch {
      /* 클립보드 권한 없음 */
    }
  }

  return (
    <section className="panel flex h-[calc(100dvh-190px)] min-h-[520px] min-w-0 flex-col overflow-hidden lg:h-[clamp(520px,calc(100vh-215px),680px)]" aria-label="대화">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[13px] font-black text-cream">대화</h2>
          <span className="mono truncate rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9.5px] font-bold text-mist">
            {engineLabel}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <details className="relative">
            <summary className="btn-quiet !px-2.5">내보내기</summary>
            <div className="absolute right-0 z-20 mt-1 w-[168px] overflow-hidden rounded-xl border border-white/10 bg-[#0c130d] p-1 shadow-2xl">
              <button
                type="button"
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open')
                  props.onExport('md')
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-[11.5px] font-semibold text-mist hover:bg-white/[0.06] hover:text-cream"
              >
                Markdown (.md)
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open')
                  props.onExport('txt')
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-[11.5px] font-semibold text-mist hover:bg-white/[0.06] hover:text-cream"
              >
                텍스트 (.txt)
              </button>
            </div>
          </details>
          {confirmNew ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  props.onNew()
                  setConfirmNew(false)
                }}
                className="rounded-lg bg-danger/15 px-2 py-1.5 text-[11px] font-bold text-danger"
              >
                지우기
              </button>
              <button type="button" onClick={() => setConfirmNew(false)} className="px-1.5 text-[11px] text-mist">
                취소
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmNew(true)} className="btn-quiet !px-2.5">
              새 대화
            </button>
          )}
        </div>
      </div>

      <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-white/[0.06] px-3 py-2">
        {PRESET_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              props.onPreset(id)
              if (!draft.trim()) setDraft(PRESETS[id].sample)
            }}
            className={`chip shrink-0 !py-1.5 ${preset === id ? 'chip-on' : ''}`}
            aria-pressed={preset === id}
          >
            <span aria-hidden>{PRESETS[id].emoji}</span>
            {PRESETS[id].chip}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        onScroll={(event) => {
          const node = event.currentTarget
          stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 90
        }}
        className="scroll-thin flex-1 space-y-4 overflow-y-auto px-3.5 py-4 sm:px-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center py-6">
            <div className="mx-auto max-w-[420px] text-center">
              <p className="label-xs">NO UPLOAD · NO LOGIN</p>
              <h3 className="mt-2 text-[18px] font-black leading-snug text-cream">
                붙여 넣는 순간,
                <br />
                내 기기 안에서만 처리합니다.
              </h3>
              <p className="mt-2 text-[11.5px] leading-relaxed text-dim">
                아래 예시는 가짜 개인정보로 만든 체험용 문장입니다. 눌러서 바로 결과를 보세요.
              </p>
              <div className="mt-4 grid gap-1.5">
                {QUICK.map((item) => (
                  <button
                    key={item.preset}
                    type="button"
                    onClick={() => props.onRunSample(item.preset)}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-lime/35 hover:bg-lime/[0.05]"
                  >
                    <span className="flex items-center gap-2 text-[12px] font-bold text-mist">
                      <span aria-hidden>{item.emoji}</span>
                      {item.label}
                    </span>
                    <span className="text-[10px] font-bold text-lime/70">바로 체험 →</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <article
              key={message.id}
              data-mid={message.id}
              className={`group flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[92%] sm:max-w-[86%] ${message.role === 'user' ? 'items-end' : ''}`}>
                {message.role === 'assistant' ? (
                  <div className="mb-1 flex items-center gap-1.5 pl-0.5">
                    <span className="flex h-4 w-4 items-center justify-center rounded-[5px] bg-lime/90 text-[8px] font-black text-[#0a1206]">
                      LB
                    </span>
                    <span className="text-[10px] font-bold text-dim">
                      {message.engine === 'model' ? '로컬 AI' : '규칙 엔진'}
                      {message.tool ? ` · ${message.tool}` : ''}
                      <span className="ml-1.5 font-normal">{timeLabel(message.at)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyMessage(message)}
                      className="ml-0.5 text-[9.5px] font-semibold text-dim opacity-0 transition hover:text-lime group-hover:opacity-100"
                    >
                      {copiedId === message.id ? '복사됨' : '복사'}
                    </button>
                  </div>
                ) : null}
                <div
                  className={
                    message.role === 'user'
                      ? 'rounded-[16px] rounded-tr-[5px] border border-white/[0.08] bg-white/[0.055] px-3.5 py-2.5 text-[13px] leading-relaxed text-cream whitespace-pre-wrap'
                      : 'rounded-[16px] rounded-tl-[5px] border border-white/[0.06] bg-[#0a100b]/80 px-3.5 py-3'
                  }
                >
                  {message.role === 'user' ? (
                    message.content
                  ) : (
                    <>
                      <Markdown content={message.content} />
                      {message.pending ? (
                        <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] animate-pulse-dot bg-lime" />
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </article>
          ))
        )}

        {messages.length > 0 && settings.model === 'rules' && !busy ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-lime/20 bg-lime/[0.04] px-3 py-2.5">
            <p className="text-[10.5px] leading-relaxed text-mist">
              <span className="font-bold text-lime">문장까지 새로 쓰고 싶다면</span> — 로컬 AI 엔진 1회
              설치 (483MB · Wi-Fi 권장)
            </p>
            <a href="#engine" className="text-[10.5px] font-bold text-lime hover:underline">
              엔진 보기 →
            </a>
          </div>
        ) : null}
      </div>

      <div className="border-t border-white/[0.06] bg-[#080d09]/70 px-3 pb-3 pt-2">
        <div className="mb-1.5 flex min-h-[22px] flex-wrap items-center justify-between gap-1.5 px-0.5">
          <p className="text-[10px] text-dim">{current.hint}</p>
          <div className="flex items-center gap-1">
            {preset === 'email' ? (
              <>
                <button
                  type="button"
                  onClick={() => props.onSettings({ tone: 'formal' })}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                    settings.tone === 'formal' ? 'bg-lime/15 text-lime' : 'text-dim hover:text-mist'
                  }`}
                >
                  정중
                </button>
                <button
                  type="button"
                  onClick={() => props.onSettings({ tone: 'concise' })}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                    settings.tone === 'concise' ? 'bg-lime/15 text-lime' : 'text-dim hover:text-mist'
                  }`}
                >
                  간결
                </button>
              </>
            ) : null}
            {preset === 'mask' ? (
              <>
                <button
                  type="button"
                  onClick={() => props.onSettings({ maskLevel: settings.maskLevel === 'basic' ? 'strong' : 'basic' })}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                    settings.maskLevel === 'strong' ? 'bg-lime/15 text-lime' : 'text-dim hover:text-mist'
                  }`}
                >
                  {settings.maskLevel === 'strong' ? '강한 마스킹' : '기본 마스킹'}
                </button>
                <button
                  type="button"
                  onClick={() => props.onSettings({ maskStyle: settings.maskStyle === 'label' ? 'partial' : 'label' })}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                    settings.maskStyle === 'partial' ? 'bg-lime/15 text-lime' : 'text-dim hover:text-mist'
                  }`}
                >
                  {settings.maskStyle === 'partial' ? '끝자리 유지' : '[라벨]로 가리기'}
                </button>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                send()
              }
            }}
            placeholder={current.placeholder}
            aria-label="메시지 입력"
            className="field scroll-thin max-h-[200px] min-h-[84px] flex-1 resize-none !py-2.5"
          />
          {busy ? (
            <button type="button" onClick={props.onStop} className="btn-ghost !h-[44px] !px-3.5">
              중지
            </button>
          ) : (
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim()}
              className="btn-lime !h-[44px] !w-[44px] !px-0 sm:!w-auto sm:!px-4"
              aria-label="보내기"
            >
              <span className="hidden sm:inline">보내기</span>
              <span aria-hidden className="text-[16px] leading-none">↑</span>
            </button>
          )}
        </div>
        <p className="mt-1.5 px-0.5 text-[9.5px] leading-relaxed text-dim/80">
          {settings.model === 'rules'
            ? '규칙 엔진 · 정해진 형식의 개인정보·요약·문장 다듬기를 로컬에서 처리합니다.'
            : '모델이 설치되어 있으면 기기 안에서 문장을 새로 씁니다. 결과는 직접 확인하세요.'}
        </p>
      </div>
    </section>
  )
}
