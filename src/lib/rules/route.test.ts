import { describe, expect, it } from 'vitest'
import { runRules } from './route'

const OPTIONS = { level: 'basic' as const, style: 'label' as const, tone: 'formal' as const }

describe('runRules', () => {
  it('가리기 프리셋은 개인정보를 마스킹한다', () => {
    const reply = runRules('mask', '전화 010-2841-7732', OPTIONS)
    expect(reply.tool).toBe('개인정보 가리기')
    expect(reply.content).toContain('[휴대폰 번호]')
  })

  it('자유 대화에서도 개인정보를 먼저 잡는다', () => {
    const reply = runRules('auto', '고객 번호 010-2841-7732 입니다', OPTIONS)
    expect(reply.tool).toBe('개인정보 가리기')
  })

  it('자유 대화에서 SQL을 알아본다', () => {
    const reply = runRules('auto', 'update users set name = "kim"', OPTIONS)
    expect(reply.tool).toBe('SQL 점검')
    expect(reply.content).toContain('위험')
  })

  it('긴 글은 자동으로 요약한다', () => {
    const text = '첫 번째 문장입니다. 두 번째 문장은 일정에 대한 것입니다. 세 번째 문장은 예산 300만 원에 대한 것입니다. 네 번째 문장은 담당자에 대한 것입니다.'
    const reply = runRules('auto', text, OPTIONS)
    expect(reply.tool).toBe('추출 요약')
  })

  it('짧은 잡담에는 할 수 있는 일을 알려 준다', () => {
    const reply = runRules('auto', '안녕', OPTIONS)
    expect(reply.tool).toBe('안내')
    expect(reply.content).toContain('규칙 모드')
  })

  it('빈 입력도 안내로 끝난다', () => {
    const reply = runRules('auto', '   ', OPTIONS)
    expect(reply.content).toContain('붙여 넣으면')
  })
})
