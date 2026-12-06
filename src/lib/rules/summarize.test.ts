import { describe, expect, it } from 'vitest'
import { describeSummary, summarizeText } from './summarize'

const LONG = `12월 6일 주간 운영 회의 메모.
이번 주 신규 가입자는 1,240명으로 지난주보다 18% 늘었습니다.
광고 단가는 3.2% 올랐지만 전환율은 그대로여서 다음 주부터 무료 유입 채널 비중을 늘리기로 했습니다.
결제 페이지 이탈률이 41%로 높아서 결제 단계를 줄이는 실험을 12월 12일까지 진행합니다.
개발 담당은 이서연, 디자인 확인은 김민수님이 맡습니다.
예산은 300만 원 안에서 집행하고 초과가 예상되면 12월 10일까지 공유해 주세요.`

describe('summarizeText', () => {
  it('원문 문장을 골라 순서대로 요약한다', () => {
    const result = summarizeText(LONG)
    expect(result.bullets.length).toBeGreaterThanOrEqual(2)
    expect(result.bullets.length).toBeLessThanOrEqual(6)
    for (const bullet of result.bullets) {
      expect(LONG).toContain(bullet)
    }
    const indexes = result.bullets.map((bullet) => LONG.indexOf(bullet))
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes)
  })

  it('숫자와 날짜를 핵심 사실로 뽑는다', () => {
    const result = summarizeText(LONG)
    const facts = result.facts.join(' ')
    expect(facts).toMatch(/12월 12일|12월 10일/)
    expect(facts).toMatch(/300만 원|1,240명/)
  })

  it('할 일 문장을 따로 모은다', () => {
    const result = summarizeText(LONG)
    expect(result.actions.length).toBeGreaterThan(0)
    expect(result.actions.join(' ')).toMatch(/공유|실험|늘리기로/)
  })

  it('문장 수와 단어 수를 센다', () => {
    const result = summarizeText(LONG)
    expect(result.sentenceCount).toBeGreaterThan(3)
    expect(result.words).toBeGreaterThan(30)
    expect(result.readingSeconds).toBeGreaterThan(0)
  })

  it('짧은 글은 제목을 첫 줄에서 가져온다', () => {
    const result = summarizeText('주간 보고\n매출은 5% 늘었습니다. 비용은 그대로입니다.')
    expect(result.title).toContain('주간 보고')
    expect(result.bullets.length).toBeGreaterThan(0)
  })

  it('빈 입력을 안전하게 처리한다', () => {
    const result = summarizeText('   ')
    expect(result.bullets).toEqual([])
    expect(describeSummary(result)).toBe('요약할 문장이 없어요. 두 문장 이상 붙여 넣어 주세요.')
  })

  it('보고서에 요약·숫자·할 일 섹션이 들어간다', () => {
    const report = describeSummary(summarizeText(LONG))
    expect(report).toContain('핵심 3~6줄')
    expect(report).toContain('놓치면 안 되는 숫자·날짜')
    expect(report).toContain('할 일로 보이는 문장')
  })
})
