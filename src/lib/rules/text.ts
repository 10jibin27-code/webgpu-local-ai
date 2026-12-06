export const STOPWORDS = new Set([
  '그리고', '그러나', '하지만', '그래서', '또한', '그런데', '그러면', '이런', '저런', '그런',
  '것은', '것을', '것이', '수', '있다', '있습니다', '없다', '없습니다', '합니다', '했습니다',
  '하는', '했다', '한다', '대한', '위해', '통해', '따라', '대해', '에서', '으로', '에게',
  '보다', '부터', '까지', '라고', '라는', '이라', '면서', '지만', '는데', '한테', '께서',
  '저는', '제가', '우리', '여러분', '이것', '저것', '그것', '때문', '경우', '정도', '부분',
  '너무', '정말', '아주', '매우', '조금', '다시', '이미', '아직', '계속', '모두', '각각',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'are', 'was',
])

/** 문장 단위로 나눈다. 마침표·물음표·느낌표 뒤와 줄바꿈을 경계로 본다. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?。？！])\s+|\n+/g)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 한국어/영문/숫자 토큰. 2글자 이상 한글, 3글자 이상 영문. */
export function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(/[가-힣]{2,}|[a-z]{3,}|\d+(?:[.,]\d+)?/g)
  return matches ?? []
}

export function contentTokens(text: string): string[] {
  return tokenize(text).filter((t) => !STOPWORDS.has(t) && !/^\d+$/.test(t))
}

export function countWords(text: string): number {
  return (text.trim().match(/\S+/g) ?? []).length
}

export function readingSeconds(text: string): number {
  return Math.max(5, Math.round((countWords(text) / 350) * 60))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function unique<T>(items: T[]): T[] {
  return [...new Set(items)]
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 1).trimEnd()}…`
}

export function bullet(lines: string[]): string {
  return lines.filter(Boolean).map((line) => `• ${line}`).join('\n')
}
