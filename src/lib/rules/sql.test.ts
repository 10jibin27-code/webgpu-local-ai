import { describe, expect, it } from 'vitest'
import { formatSql, looksLikeSql, reviewInput } from './sql'

describe('SQL 도우미', () => {
  it('SQL을 알아본다', () => {
    expect(looksLikeSql('select * from users')).toBe(true)
    expect(looksLikeSql('const a = 1')).toBe(false)
  })

  it('키워드를 대문자로, 절마다 줄바꿈한다', () => {
    const formatted = formatSql('select id, name from users where id = 1 order by name')
    expect(formatted).toContain('SELECT')
    expect(formatted).toContain('\nFROM')
    expect(formatted).toContain('\nWHERE')
    expect(formatted).toContain('\nORDER BY')
  })

  it('문자열 리터럴은 건드리지 않는다', () => {
    const formatted = formatSql("select * from logs where msg = 'select from where'")
    expect(formatted).toContain("'select from where'")
  })

  it('SELECT * 를 주의로 표시한다', () => {
    const review = reviewInput('select * from users')
    expect(review.kind).toBe('sql')
    expect(review.findings.some((finding) => finding.severity === 'warn' && finding.message.includes('SELECT *'))).toBe(true)
  })

  it('WHERE 없는 UPDATE/DELETE를 위험으로 표시한다', () => {
    const update = reviewInput('update orders set status = "shipped"')
    expect(update.findings.some((finding) => finding.severity === 'danger')).toBe(true)
    const del = reviewInput('delete from orders')
    expect(del.findings.some((finding) => finding.severity === 'danger')).toBe(true)
  })

  it('여러 문장 중 WHERE 없는 UPDATE를 찾아낸다', () => {
    const review = reviewInput("select id from orders;\nupdate orders set status = 'shipped';")
    expect(review.findings.some((finding) => finding.severity === 'danger')).toBe(true)
  })

  it('NULL 비교와 앞쪽 와일드카드를 짚는다', () => {
    const review = reviewInput("select id from users where name like '%kim%' and deleted_at = null")
    const messages = review.findings.map((finding) => finding.message).join(' ')
    expect(messages).toContain('NULL')
    expect(messages).toContain('와일드카드')
  })

  it('테이블과 절을 설명한다', () => {
    const review = reviewInput('select id from orders where id = 3 limit 10')
    expect(review.tables).toContain('orders')
    expect(review.explanation.join(' ')).toContain('LIMIT')
  })

  it('코드에서 비밀 키와 console.log를 찾는다', () => {
    const review = reviewInput('const key = "sk-live-9f8a7b6c5d4e3f2a1b0c"\nconsole.log(key)')
    expect(review.kind).toBe('code')
    const messages = review.findings.map((finding) => finding.message).join(' ')
    expect(messages).toContain('비밀 값')
    expect(messages).toContain('console.log')
  })

  it('괄호 짝이 어긋난 코드를 알려 준다', () => {
    const review = reviewInput('function a() { return [1, 2 }')
    expect(review.findings.some((finding) => finding.message.includes('괄호'))).toBe(true)
  })
})
