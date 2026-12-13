import { describe, expect, it } from 'vitest'
import { describeMeeting, extractMeeting, findDue, findOwner } from './meeting'

const BASE = new Date(2026, 11, 6, 10, 0, 0) // 2026-12-06 일요일

const NOTES = `런칭 준비 회의
이서연: 랜딩 페이지 카피는 12월 9일까지 확정하기로 했습니다.
김민수님은 결제 테스트를 12월 10일까지 마무리해 주세요.
대표님은 보도자료 초안을 다음 주 화요일까지 검토하기로 했습니다.
가격은 월 4,900원으로 확정했습니다.
광고 집행은 예산 승인 전까지 보류합니다.`

describe('findDue', () => {
  it('월/일 날짜를 요일과 함께 바꾼다', () => {
    expect(findDue('12월 10일까지 제출', BASE)).toBe('2026-12-10(목)')
  })
  it('상대 날짜를 계산한다', () => {
    expect(findDue('내일까지', BASE)).toBe('2026-12-07(월)')
    expect(findDue('모레까지', BASE)).toBe('2026-12-08(화)')
  })
  it('다음 주 요일을 계산한다', () => {
    expect(findDue('다음 주 화요일까지', BASE)).toBe('2026-12-08(화)')
  })
  it('ISO 형식도 읽는다', () => {
    expect(findDue('2027-01-05 마감', BASE)).toBe('2027-01-05(화)')
  })
})

describe('findOwner', () => {
  it('라벨 붙은 담당자를 찾는다', () => {
    expect(findOwner('담당: 이서연 / 마감 12월 9일')).toBe('이서연')
  })
  it('호칭이 붙은 이름을 찾는다', () => {
    expect(findOwner('김민수님이 결제 테스트를 마무리')).toBe('김민수')
  })
})

describe('extractMeeting', () => {
  it('회의 제목·헤더 줄은 액션 아이템에서 제외한다', () => {
    const result = extractMeeting('런칭 준비 회의 (12월 6일)\n배포는 내일까지 준비해 주세요.', BASE)
    expect(result.actions.some((action) => action.text.includes('런칭 준비 회의'))).toBe(false)
    expect(result.actions.some((action) => action.text.includes('배포'))).toBe(true)
  })

  it('날짜만 있는 줄도 액션 아이템이 아니다', () => {
    const result = extractMeeting('2026-12-06\n12월 7일 (일)\n기획안은 12월 8일까지 정리해 주세요.', BASE)
    expect(result.actions).toHaveLength(1)
    expect(result.actions[0].text).toContain('기획안')
  })

  it('헤더처럼 보여도 마감·요청이 있으면 할 일로 남긴다', () => {
    const result = extractMeeting('다음 주 화요일까지 런칭 준비 회의', BASE)
    expect(result.actions).toHaveLength(1)
  })

  it('액션 아이템과 마감일을 뽑는다', () => {
    const result = extractMeeting(NOTES, BASE)
    expect(result.actions.length).toBeGreaterThanOrEqual(3)
    const joined = result.actions.map((action) => `${action.text} ${action.due ?? ''} ${action.owner ?? ''}`).join(' ')
    expect(joined).toContain('2026-12-09')
    expect(joined).toContain('이서연')
  })

  it('결정사항을 따로 모은다', () => {
    const result = extractMeeting(NOTES, BASE)
    expect(result.decisions.join(' ')).toContain('확정')
  })

  it('완료된 일은 액션으로 세지 않는다', () => {
    const result = extractMeeting('카피 확정은 완료했습니다. 배포는 내일까지 준비해 주세요.', BASE)
    expect(result.actions.some((action) => action.text.includes('완료했습니다'))).toBe(false)
    expect(result.actions.some((action) => action.text.includes('배포'))).toBe(true)
  })

  it('보고서에 액션·결정 섹션이 들어간다', () => {
    const report = describeMeeting(extractMeeting(NOTES, BASE))
    expect(report).toContain('액션 아이템')
    expect(report).toContain('결정된 것')
    expect(report).toContain('→')
  })
})
