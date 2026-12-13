import { describe, expect, it } from 'vitest'
import { describeEmail, polishEmail } from './email'

describe('polishEmail', () => {
  it('해요체를 합니다체로 바꾼다', () => {
    const result = polishEmail('내일까지 확인해 주세요. 감사해요.')
    expect(result.text).toContain('확인해 주시기 바랍니다')
    expect(result.text).toContain('감사합니다')
    expect(result.converted).toBeGreaterThan(0)
  })

  it('군더더기를 지운다', () => {
    const result = polishEmail('음 그게 약간 일정이 좀 밀렸어요.')
    expect(result.fillersRemoved).toBeGreaterThan(0)
    expect(result.text).not.toContain('약간')
  })

  it('인사말과 맺음말을 붙인다', () => {
    const result = polishEmail('견적서 보내주세요')
    expect(result.text.startsWith('안녕하세요')).toBe(true)
    expect(result.text).toContain('감사합니다')
  })

  it('이미 인사한 글에는 인사말을 또 붙이지 않는다', () => {
    const result = polishEmail('안녕하세요 대표님, 일정 확인 부탁드려요.')
    expect(result.text.match(/안녕하세요/g)?.length).toBe(1)
  })

  it('제목 후보 두 개를 만든다', () => {
    const result = polishEmail('다음 주 화요일 납품 일정을 조정하고 싶습니다.')
    expect(result.subjects).toHaveLength(2)
    expect(result.subjects[0].length).toBeGreaterThan(4)
  })

  it('제목 후보가 접속사로 시작하지 않는다', () => {
    const result = polishEmail('근데 배송비가 좀 비싼 것 같아요. 다음주까지 조정 가능한지 확인 부탁드려요.')
    for (const subject of result.subjects) {
      expect(subject.startsWith('다만')).toBe(false)
      expect(subject.startsWith('그리고')).toBe(false)
      expect(subject.startsWith('근데')).toBe(false)
      expect(subject.startsWith('그런데')).toBe(false)
    }
    expect(result.subjects[0]).toContain('배송비')
  })

  it('접속사만 있으면 기본 제목으로 물러난다', () => {
    const result = polishEmail('다만, 부탁드려요.')
    expect(result.subjects[0]).toBe('요청 사항 관련 요청드립니다')
  })

  it('간결 모드는 더 짧고 담백하다', () => {
    const formal = polishEmail('확인 부탁드려요')
    const concise = polishEmail('확인 부탁드려요', { tone: 'concise' })
    expect(concise.text.length).toBeLessThan(formal.text.length)
    expect(concise.text).toContain('확인 부탁드립니다')
  })

  it('빈 입력은 빈 결과', () => {
    const result = polishEmail('   ')
    expect(result.text).toBe('')
    expect(describeEmail(result)).toContain('붙여 넣어')
  })

  it('보고서에 제목 후보와 본문 블록이 들어간다', () => {
    const report = describeEmail(polishEmail('자료 보내주세요'))
    expect(report).toContain('제목 후보')
    expect(report).toContain('```text')
  })
})
