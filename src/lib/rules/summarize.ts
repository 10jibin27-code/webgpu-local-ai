import { contentTokens, countWords, clamp, readingSeconds, splitSentences, truncate, unique } from './text'

const BONUS_WORDS = ['결론', '요약', '따라서', '핵심', '중요', '반드시', '마감', '일정', '금액', '계약', '결정', '문제', '위험']

export interface SummaryResult {
  title: string
  bullets: string[]
  facts: string[]
  actions: string[]
  sentenceCount: number
  words: number
  readingSeconds: number
}

function guessTitle(text: string, sentences: string[]): string {
  const firstLine = text.trim().split('\n')[0]?.trim() ?? ''
  if (firstLine.length >= 4 && firstLine.length <= 60 && !/[.!?。？！]$/.test(firstLine)) {
    return firstLine.replace(/^#+\s*/, '')
  }
  return truncate(sentences[0] ?? '요약', 48)
}

function scoreSentence(sentence: string, index: number, total: number, freq: Map<string, number>): number {
  const tokens = contentTokens(sentence)
  if (tokens.length === 0) return 0
  let keyword = 0
  for (const token of tokens) keyword += freq.get(token) ?? 0
  keyword /= Math.sqrt(tokens.length)

  let score = keyword
  if (index === 0) score += 2.2
  else if (index === 1) score += 1.1
  else if (index === total - 1) score += 0.8
  if (BONUS_WORDS.some((word) => sentence.includes(word))) score += 1.6
  if (/\d/.test(sentence)) score += 0.5
  if (sentence.length < 18) score -= 1.4
  if (sentence.length > 180) score -= 0.8
  if (/^[-•*]/.test(sentence)) score += 0.6
  return score
}

export function summarizeText(input: string, options: { maxBullets?: number } = {}): SummaryResult {
  const text = input.trim()
  const all = splitSentences(text)
  const sentences = all.filter((s) => s.length >= 2)
  const words = countWords(text)

  if (sentences.length === 0) {
    return {
      title: '요약할 내용이 없어요',
      bullets: [],
      facts: [],
      actions: [],
      sentenceCount: 0,
      words,
      readingSeconds: 0,
    }
  }

  const freq = new Map<string, number>()
  for (const sentence of sentences) {
    for (const token of contentTokens(sentence)) {
      freq.set(token, (freq.get(token) ?? 0) + 1)
    }
  }

  const ranked = sentences
    .map((sentence, index) => ({
      sentence,
      index,
      score: scoreSentence(sentence, index, sentences.length, freq),
    }))
    .sort((a, b) => b.score - a.score)

  const maxBullets = options.maxBullets ?? clamp(Math.ceil(sentences.length * 0.4), 3, 6)
  const title = guessTitle(text, sentences)
  const isTitle = (sentence: string) =>
    sentence.replace(/[.!?。？！\s]/g, '') === title.replace(/[.!?。？！\s]/g, '')
  const candidates = ranked.slice(0, Math.min(maxBullets + 1, sentences.length))
  let picked = candidates
    .sort((a, b) => a.index - b.index)
    .map((item) => item.sentence.replace(/^[-•*]\s*/, ''))
    .filter((sentence) => !isTitle(sentence))
    .slice(0, maxBullets)
  if (picked.length === 0) {
    picked = sentences.slice(0, Math.min(3, sentences.length))
  }

  const factPatterns = [
    /\d[\d,.]*\s*(?:억\s?원|만\s?원|원|달러|USD)/g,
    /\d[\d,.]*\s*(?:%|퍼센트)/g,
    /\d[\d,.]*\s*(?:명|건|개|곳|회|시간)/g,
    /\d{4}\s*[년./-]\s*\d{1,2}\s*[월./-]\s*\d{1,2}\s*일?/g,
    /\d{1,2}\s*월\s*\d{1,2}\s*일/g,
    /\d{1,2}\s*\/\s*\d{1,2}/g,
  ]
  const facts = unique(factPatterns.flatMap((pattern) => text.match(pattern) ?? []))
    .map((fact) => fact.replace(/\s+/g, ' ').trim())
    .slice(0, 8)

  const actionRegex = /(해야|하기로|하기로 했|까지|마감|준비|확인 필요|확인해|요청|부탁|전달|공유|정리해|제출)/
  const actions = sentences
    .filter((sentence) => actionRegex.test(sentence) && !/했습니다|했다\.|완료/.test(sentence))
    .slice(0, 5)
    .map((sentence) => truncate(sentence, 110))

  return {
    title,
    bullets: picked,
    facts,
    actions,
    sentenceCount: sentences.length,
    words,
    readingSeconds: readingSeconds(text),
  }
}

export function describeSummary(result: SummaryResult): string {
  if (result.bullets.length === 0) {
    return '요약할 문장이 없어요. 두 문장 이상 붙여 넣어 주세요.'
  }
  const lines = [
    `**${result.title}**`,
    '',
    `> ${result.sentenceCount}문장 · ${result.words}단어 · 읽는 데 약 ${result.readingSeconds}초`,
    '',
    '**핵심 3~6줄**',
    ...result.bullets.map((line) => `• ${line}`),
  ]
  if (result.facts.length) {
    lines.push('', '**놓치면 안 되는 숫자·날짜**', ...result.facts.map((fact) => `• ${fact}`))
  }
  if (result.actions.length) {
    lines.push('', '**할 일로 보이는 문장**', ...result.actions.map((action) => `• ${action}`))
  }
  lines.push(
    '',
    '> 추출 요약입니다. 문장을 새로 쓰지 않고 원문에서 중요한 문장을 골라 순서대로 보여 줍니다.',
  )
  return lines.join('\n')
}
