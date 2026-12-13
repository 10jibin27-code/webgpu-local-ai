import { summarizeText, type SummaryResult } from './summarize'
import { splitSentences, truncate } from './text'

export interface ActionItem {
  text: string
  owner?: string
  due?: string
}

export interface MeetingResult {
  actions: ActionItem[]
  decisions: string[]
  summary: SummaryResult
}

const WEEKDAYS: Record<string, number> = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 }
const WEEKDAY_LABEL = ['일', '월', '화', '수', '목', '금', '토']

function ymd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}(${WEEKDAY_LABEL[date.getDay()]})`
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime())
  next.setDate(next.getDate() + days)
  return next
}

/** 문장에서 마감일을 찾아 YYYY-MM-DD(요일)로 바꾼다. 못 찾으면 undefined. */
export function findDue(text: string, base = new Date()): string | undefined {
  const iso = text.match(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/)
  if (iso) {
    return ymd(new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])))
  }
  const monthDay = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/)
  if (monthDay) {
    const month = Number(monthDay[1])
    const day = Number(monthDay[2])
    let year = base.getFullYear()
    if (month < base.getMonth() + 1 - 6) year += 1
    return ymd(new Date(year, month - 1, day))
  }
  const slash = text.match(/(?<!\d)(\d{1,2})\s*\/\s*(\d{1,2})(?!\d)/)
  if (slash) {
    const month = Number(slash[1])
    const day = Number(slash[2])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      let year = base.getFullYear()
      if (month < base.getMonth() + 1 - 6) year += 1
      return ymd(new Date(year, month - 1, day))
    }
  }
  if (/오늘/.test(text)) return ymd(base)
  if (/내일/.test(text)) return ymd(addDays(base, 1))
  if (/모레/.test(text)) return ymd(addDays(base, 2))

  const week = text.match(/(이번|다음)\s*주\s*([월화수목금토일])(?:요일)?/)
  if (week) {
    // 월요일을 주의 시작으로 본다. (일=0 … 토=6)
    const daysSinceMonday = (base.getDay() + 6) % 7
    const daysUntilNextMonday = 7 - daysSinceMonday
    const offsetFromMonday = (WEEKDAYS[week[2]] + 6) % 7
    const start = week[1] === '다음' ? daysUntilNextMonday : -daysSinceMonday
    let diff = start + offsetFromMonday
    if (week[1] === '이번' && diff < 0) diff += 7
    return ymd(addDays(base, diff))
  }
  const weekday = text.match(/([월화수목금토일])요일\s*(?:까지)?/)
  if (weekday) {
    const target = WEEKDAYS[weekday[1]]
    let diff = target - base.getDay()
    if (diff <= 0) diff += 7
    return ymd(addDays(base, diff))
  }
  return undefined
}

export function findOwner(text: string): string | undefined {
  const labeled = text.match(/(?:담당|담당자|오너|owner)\s*[:：]?\s*([가-힣]{2,4})/i)
  if (labeled) return labeled[1]
  const withTitle = text.match(/([가-힣]{2,4})\s*(?:님|팀장|과장|대리|부장|매니저|팀)(?:이|가|은|는|께서)?\s/)
  if (withTitle) return withTitle[1]
  return undefined
}

const ACTION_HINT = /(하기로|하기로 했|해야|예정|까지|마감|준비|확인 필요|확인해|요청|부탁|전달|공유|정리해|제출|작성|보내|연락)/
const DONE_HINT = /(완료|마쳤|끝났|보냈습니다|제출했습니다)/

/** 회의록 제목·헤더 줄 — '런칭 준비 회의 (12월 6일)' 같은 줄은 할 일이 아니다. */
const HEADING_TAIL = /(?:회의|미팅|회의록|킥오프|워크숍|워크샵|데일리|스탠드업|세미나|인터뷰|안건|참석자|브레인스토밍|리뷰|회고)\s*(?:\([^)]*\)|\[[^\]]*\])?\s*$/
const DEADLINE_HINT = /(까지|하기로|해야|부탁|요청|마감|제출|공유)/

export function isHeadingLine(line: string): boolean {
  const clean = line.trim()
  if (!clean || clean.length > 40) return false
  // 문장부호로 끝나는 말은 본문이다.
  if (/[.。!?]$/.test(clean)) return false
  // 마감·요청 말이 있으면 헤더가 아니라 할 일 문장이다.
  if (DEADLINE_HINT.test(clean)) return false
  if (HEADING_TAIL.test(clean)) return true
  // 날짜만 있는 줄: '12월 6일 (토)', '2026-12-06'
  if (/^(?:\d{4}[.\-/]\s*)?\d{1,2}\s*[.월\-/]\s*\d{1,2}\s*일?(?:\s*\([일월화수목금토]+\))?$/.test(clean)) return true
  return false
}

export function extractMeeting(input: string, base = new Date()): MeetingResult {
  const text = input.trim()
  const pieces = [
    ...text.split('\n').map((line) => line.trim()),
    ...splitSentences(text),
  ].filter((line) => line.length >= 6)

  const seen = new Set<string>()
  const actions: ActionItem[] = []
  const decisions: string[] = []

  for (const piece of pieces) {
    const clean = piece.replace(/^[-•*→]\s*/, '')
    if (seen.has(clean)) continue
    if (isHeadingLine(clean)) continue
    if (ACTION_HINT.test(clean) && !DONE_HINT.test(clean)) {
      seen.add(clean)
      actions.push({
        text: truncate(clean, 120),
        owner: findOwner(clean),
        due: findDue(clean, base),
      })
    }
    if (/(결정|확정|승인|보류|거절|합의)/.test(clean) && !DONE_HINT.test(clean)) {
      if (!decisions.includes(truncate(clean, 120))) decisions.push(truncate(clean, 120))
    }
  }

  return {
    actions: actions.slice(0, 8),
    decisions: decisions.slice(0, 5),
    summary: summarizeText(text),
  }
}

export function describeMeeting(result: MeetingResult): string {
  const lines: string[] = ['**회의록 정리 (규칙 기반)**', '']
  lines.push('**한 줄 요약**', `• ${result.summary.bullets[0] ?? '내용이 짧아 요약할 문장이 없어요.'}`, '')

  if (result.decisions.length) {
    lines.push('**결정된 것**', ...result.decisions.map((line) => `• ${line}`), '')
  }

  if (result.actions.length) {
    lines.push('**액션 아이템**')
    for (const action of result.actions) {
      const meta = [action.owner ? `담당 ${action.owner}` : null, action.due ? `마감 ${action.due}` : null]
        .filter(Boolean)
        .join(' · ')
      lines.push(`• ${action.text}${meta ? `\n  → ${meta}` : ''}`)
    }
    lines.push('')
  } else {
    lines.push('**액션 아이템**', '• 뚜렷한 할 일 문장을 찾지 못했어요. "~까지", "~하기로"처럼 적어 주면 더 잘 잡습니다.', '')
  }

  if (result.summary.facts.length) {
    lines.push('**일정·숫자**', ...result.summary.facts.map((fact) => `• ${fact}`), '')
  }

  lines.push('> 날짜는 오늘을 기준으로 해석했습니다. 상대 날짜(내일·다음 주)는 직접 확인하세요.')
  return lines.join('\n')
}
