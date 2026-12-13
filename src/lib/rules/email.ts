import { splitSentences, truncate } from './text'

export type EmailTone = 'formal' | 'concise'

export interface EmailResult {
  text: string
  subjects: string[]
  converted: number
  fillersRemoved: number
  tone: EmailTone
}

const FORMAL_RULES: Array<[RegExp, string]> = [
  [/감사해요/g, '감사합니다'],
  [/고마워요/g, '감사합니다'],
  [/죄송해요/g, '죄송합니다'],
  [/미안해요/g, '죄송합니다'],
  [/부탁드려요/g, '부탁드립니다'],
  [/부탁해요/g, '부탁드립니다'],
  [/확인해\s?주세요/g, '확인해 주시기 바랍니다'],
  [/보내\s?주세요/g, '보내 주시기 바랍니다'],
  [/연락\s?주세요/g, '연락 주시기 바랍니다'],
  [/회신\s?주세요/g, '회신 주시기 바랍니다'],
  [/알려\s?주세요/g, '알려 주시기 바랍니다'],
  [/검토해\s?주세요/g, '검토해 주시기 바랍니다'],
  [/할게요/g, '하겠습니다'],
  [/할거예요|할 거예요/g, '할 예정입니다'],
  [/했어요/g, '했습니다'],
  [/었어요/g, '었습니다'],
  [/겠어요/g, '겠습니다'],
  [/이에요|예요/g, '입니다'],
  [/거예요|거에요/g, '것입니다'],
  [/있어요/g, '있습니다'],
  [/없어요/g, '없습니다'],
  [/돼요|되요/g, '됩니다'],
  [/같아요/g, '같습니다'],
  [/인데요/g, '인데,'],
  [/는데요/g, '는데,'],
  [/근데/g, '다만'],
  [/주세요/g, '주시기 바랍니다'],
  [/([가-힣])해요/g, '$1합니다'],
]

const CONCISE_RULES: Array<[RegExp, string]> = [
  [/감사해요/g, '감사합니다'],
  [/죄송해요/g, '죄송합니다'],
  [/부탁드려요|부탁해요/g, '부탁드립니다'],
  [/했어요/g, '했습니다'],
  [/었어요/g, '었습니다'],
  [/이에요|예요/g, '입니다'],
  [/있어요/g, '있습니다'],
  [/없어요/g, '없습니다'],
  [/돼요|되요/g, '됩니다'],
  [/근데/g, '다만'],
]

const FILLERS = /(^|\s)(?:음+|어+|그+음?|약간|좀|진짜|되게|엄청|그니까|뭐랄까|이제|막)(?=\s|[,.!?]|$)/g

/** 제목이 접속사로 시작하지 않도록 앞머리를 덜어 낸다. */
const LEADING_CONNECTIVE =
  /^(?:그런데|그리고|그러나|그래서|그러면|그럼|하지만|다만|근데|또한|따라서|그러니까|참고로|추가로|우선|일단|아무튼|혹시|실례지만|말씀드리면|그건 그렇고)[\s,，:：·]+/

export function stripLeadingConnective(text: string): string {
  let next = text.trim()
  // '다만, 그리고'처럼 여러 개가 겹쳐도 모두 덜어 낸다.
  for (let guard = 0; guard < 4; guard += 1) {
    const stripped = next.replace(LEADING_CONNECTIVE, '').trim()
    if (stripped === next) break
    next = stripped
  }
  return next
}

function removeFillers(text: string): { text: string; removed: number } {
  let removed = 0
  const next = text.replace(FILLERS, (_match, lead: string) => {
    removed += 1
    return lead
  })
  return { text: next.replace(/[ \t]{2,}/g, ' '), removed }
}

function convert(text: string, rules: Array<[RegExp, string]>): { text: string; count: number } {
  let count = 0
  let current = text
  for (const [pattern, replacement] of rules) {
    current = current.replace(pattern, (...args) => {
      count += 1
      if (typeof replacement === 'string' && replacement.includes('$1')) {
        const groups = args.slice(0, -2) as string[]
        return replacement.replace('$1', groups[0] ?? '')
      }
      return replacement
    })
  }
  return { text: current, count }
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/([,.!?])([가-힣A-Za-z])/g, '$1 $2')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim()
}

export function polishEmail(input: string, options: { tone?: EmailTone } = {}): EmailResult {
  const tone = options.tone ?? 'formal'
  const raw = input.trim()
  if (!raw) {
    return { text: '', subjects: [], converted: 0, fillersRemoved: 0, tone }
  }

  const filler = removeFillers(raw)
  const rules = tone === 'formal' ? FORMAL_RULES : CONCISE_RULES
  const converted = convert(filler.text, rules)
  let body = tidy(converted.text)

  // 인사말이 없으면 붙인다
  const hasGreeting = /^(안녕하세요|안녕하십니까|반갑습니다)/.test(body)
  const hasClosing = /(감사합니다|감사드립니다|고맙습니다)[.!]?$/.test(body)
  const hasRequest = /(부탁드립니다|주시기 바랍니다|회신 부탁|확인 부탁)/.test(body)

  if (tone === 'formal') {
    if (!hasGreeting) body = `안녕하세요,\n\n${body}`
    if (!hasRequest) body += '\n\n확인 부탁드립니다.'
    if (!hasClosing) body += '\n\n감사합니다.'
  } else {
    // 간결 모드는 인사말을 넣지 않고 본문과 맺음말만 남긴다.
    if (!hasClosing) body += '\n\n감사합니다.'
  }

  body = tidy(body)

  const firstSentence = splitSentences(body).find((s) => !/^(안녕하세요|안녕하십니까)/.test(s)) ?? body
  const cleanedFirst = stripLeadingConnective(
    firstSentence.replace(/(부탁드립니다|주시기 바랍니다|확인해|검토해).*$/, '').trim(),
  ).replace(/[.。!?]+\s*$/, '')
  const topic = truncate(cleanedFirst, 32)
  const subjects = [
    `${topic || '요청 사항'} 관련 요청드립니다`,
    `[요청] ${topic || '확인 부탁드립니다'}`,
  ]

  return {
    text: body,
    subjects,
    converted: converted.count,
    fillersRemoved: filler.removed,
    tone,
  }
}

export function describeEmail(result: EmailResult): string {
  if (!result.text) return '다듬을 문장을 붙여 넣어 주세요.'
  const toneLabel = result.tone === 'formal' ? '정중한 비즈니스 말투' : '짧고 담백한 말투'
  return [
    `**${toneLabel}로 다듬었어요.** (어미 ${result.converted}곳, 군더더기 ${result.fillersRemoved}곳)`,
    '',
    '**제목 후보**',
    ...result.subjects.map((subject, index) => `${index + 1}. ${subject}`),
    '',
    '**보낼 본문**',
    '```text',
    result.text,
    '```',
    '',
    '> 규칙 기반 초안입니다. 받는 사람과의 관계, 이미 오간 말은 직접 확인하고 보내세요.',
  ].join('\n')
}
