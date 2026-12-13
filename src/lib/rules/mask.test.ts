import { describe, expect, it } from 'vitest'
import { describeMask, luhnCheck, maskPii } from './mask'

describe('luhnCheck', () => {
  it('유효한 카드 번호를 통과시킨다', () => {
    expect(luhnCheck('4111-1111-1111-1111')).toBe(true)
    expect(luhnCheck('5555555555554444')).toBe(true)
  })
  it('아무 숫자열은 통과시키지 않는다', () => {
    expect(luhnCheck('4111-1111-1111-1112')).toBe(false)
    expect(luhnCheck('1234')).toBe(false)
  })
})

describe('maskPii', () => {
  it('주민번호·휴대폰·이메일을 라벨로 가린다', () => {
    const input = '홍길동 900412-1234567, 010-2841-7732, minsu@example.com'
    const result = maskPii(input)
    expect(result.total).toBe(3)
    expect(result.masked).toContain('[주민등록번호]')
    expect(result.masked).toContain('[휴대폰 번호]')
    expect(result.masked).toContain('[이메일]')
    expect(result.masked).not.toContain('900412')
    expect(result.masked).not.toContain('2841')
    expect(result.masked).not.toContain('minsu@')
  })

  it('Luhn 검증을 통과한 카드만 가린다', () => {
    const valid = maskPii('카드 4111-1111-1111-1111')
    expect(valid.masked).toContain('[카드번호]')
    const invalid = maskPii('번호 4111-2222-3333-4444')
    expect(invalid.masked).not.toContain('[카드번호]')
  })

  it('계좌번호와 도로명 주소를 잡는다', () => {
    const result = maskPii('계좌 110-123-456789, 주소 서울 성동구 성수일로 12-3')
    const types = result.findings.map((finding) => finding.type)
    expect(types).toContain('account')
    expect(types).toContain('address')
  })

  it('라벨이 붙은 이름만 기본 모드에서 가린다', () => {
    const result = maskPii('담당자: 이서연')
    expect(result.masked).toContain('담당자: [이름(라벨 붙은)]')
  })

  it('호칭이 붙은 이름도 가린다 — 김민수 고객님', () => {
    const result = maskPii('김민수 고객님 연락처입니다.')
    expect(result.masked).toContain('[이름]')
    expect(result.masked).not.toContain('김민수')
    expect(result.findings.some((finding) => finding.type === 'name-honorific')).toBe(true)
  })

  it('호칭이 붙은 이름을 라벨 이름과 함께 잡고 호칭까지 지운다', () => {
    const result = maskPii('담당자: 이서연 님')
    expect(result.masked).toBe('담당자: [이름]')
  })

  it('직함·관계어는 이름으로 오인하지 않는다', () => {
    for (const input of ['선생님 감사합니다', '사장님 부탁드립니다', '부모님께 전달드립니다', '동료님께 공유합니다']) {
      const result = maskPii(input)
      expect(result.findings.some((finding) => finding.type === 'name-honorific')).toBe(false)
    }
  })

  it('결과 상단에 이름 가리기 범위를 한 줄로 알린다', () => {
    const report = describeMask(maskPii('담당자: 이서연'))
    expect(report).toContain('라벨이 붙은 경우')
    expect(report).toContain('직접 확인하세요')
    const empty = describeMask(maskPii('오늘 회의는 3시입니다.'))
    expect(empty).toContain('라벨이 붙은 경우')
  })

  it('부분 가리기 모드는 끝 4자리를 남긴다', () => {
    const result = maskPii('010-2841-7732', { style: 'partial' })
    expect(result.masked).toBe('*******7732')
  })

  it('강한 모드는 생년월일과 긴 숫자열까지 잡는다', () => {
    const basic = maskPii('생일 1995년 10월 27일, 번호 123456789012')
    expect(basic.findings.map((finding) => finding.type)).not.toContain('birth')
    const strong = maskPii('생일 1995년 10월 27일, 번호 123456789012', { level: 'strong' })
    const types = strong.findings.map((finding) => finding.type)
    expect(types).toContain('birth')
    expect(types).toContain('long-number')
  })

  it('고위험 항목이 많을수록 안전 점수가 낮아진다', () => {
    const clean = maskPii('그냥 메모입니다.')
    const risky = maskPii('900412-1234567 010-2841-7732 4111-1111-1111-1111')
    expect(clean.score).toBe(100)
    expect(risky.score).toBeLessThan(60)
    expect(risky.total).toBe(3)
  })

  it('같은 종류는 하나의 발견 항목으로 묶고 개수를 센다', () => {
    const result = maskPii('010-1111-2222 그리고 010-3333-4444')
    const mobile = result.findings.find((finding) => finding.type === 'mobile')
    expect(mobile?.count).toBe(2)
    expect(result.total).toBe(2)
  })

  it('보고서에 가린 본문과 안전 점수가 들어간다', () => {
    const report = describeMask(maskPii('010-2841-7732'))
    expect(report).toContain('안전 점수')
    expect(report).toContain('[휴대폰 번호]')
    expect(report).toContain('규칙 기반')
  })

  it('찾은 항목이 없으면 그 사실을 말한다', () => {
    const report = describeMask(maskPii('오늘 회의는 3시입니다.'))
    expect(report).toContain('찾지 못했어요')
  })
})
