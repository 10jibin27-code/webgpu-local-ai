import type { ModelKey } from './models'
import type { MaskLevel, MaskStyle } from './rules/mask'
import type { PresetId } from './presets'

export interface Settings {
  model: ModelKey
  tone: 'formal' | 'concise'
  maskLevel: MaskLevel
  maskStyle: MaskStyle
  /** WebGPU가 없을 때도 CPU(WASM)로 모델을 돌릴지 (데스크톱만) */
  allowWasm: boolean
  /** GPU가 있어도 문제 해결을 위해 CPU로 실행 */
  forceCpu: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  model: 'rules',
  tone: 'formal',
  maskLevel: 'basic',
  maskStyle: 'label',
  allowWasm: false,
  forceCpu: false,
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  engine: 'rules' | 'model'
  tool?: string
  preset: PresetId
  at: number
  /** 모델이 답을 만드는 중 */
  pending?: boolean
}

const KEY = 'localbiseo:v1'
const MAX_MESSAGES = 80

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `m${Date.now()}${Math.random().toString(16).slice(2, 8)}`
}

export function loadState(): { messages: ChatMessage[]; settings: Settings } {
  if (typeof localStorage === 'undefined') return { messages: [], settings: DEFAULT_SETTINGS }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { messages: [], settings: DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as { messages?: ChatMessage[]; settings?: Partial<Settings> }
    const messages = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
          .slice(-MAX_MESSAGES)
          .map((m) => ({ ...m, pending: false }))
      : []
    return { messages, settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) } }
  } catch {
    return { messages: [], settings: DEFAULT_SETTINGS }
  }
}

export function saveState(messages: ChatMessage[], settings: Settings): void {
  if (typeof localStorage === 'undefined') return
  try {
    const clean = messages.slice(-MAX_MESSAGES).map(({ pending: _pending, ...rest }) => rest)
    localStorage.setItem(KEY, JSON.stringify({ messages: clean, settings }))
  } catch {
    /* 저장 공간이 가득 차도 대화는 계속된다 */
  }
}

export function clearSavedState(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* noop */
  }
}

function stamp(at: number): string {
  return new Date(at).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function exportConversation(messages: ChatMessage[], format: 'md' | 'txt'): string {
  const header = [
    format === 'md' ? '# 로컬비서 대화 기록' : '로컬비서 대화 기록',
    `내보낸 시각: ${stamp(Date.now())}`,
    '이 대화는 브라우저(내 기기) 안에서만 처리·저장되었습니다.',
    '',
  ]
  const body = messages.map((message) => {
    const who = message.role === 'user' ? '나' : `로컬비서 (${message.engine === 'model' ? '로컬 AI' : '규칙 엔진'}${message.tool ? ` · ${message.tool}` : ''})`
    const content = format === 'txt' ? stripMarkdown(message.content) : message.content
    return [format === 'md' ? `## ${who} · ${stamp(message.at)}` : `[${who} · ${stamp(message.at)}]`, content, ''].join('\n')
  })
  return [...header, ...body].join('\n').trim() + '\n'
}

export function stripMarkdown(text: string): string {
  return text
    .replace(/```[a-z]*\n?/g, '')
    .replace(/^>\s?/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim()
}

export function downloadText(filename: string, text: string, mime: string): void {
  if (typeof document === 'undefined') return
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function exportFilename(format: 'md' | 'txt'): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `localbiseo-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.${format}`
}
