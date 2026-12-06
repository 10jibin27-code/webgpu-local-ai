import { describe, expect, it } from 'vitest'
import { exportConversation, exportFilename, stripMarkdown, type ChatMessage } from './chat'

const messages: ChatMessage[] = [
  { id: 'a', role: 'user', content: '전화 010-2841-7732', engine: 'rules', preset: 'mask', at: Date.UTC(2026, 11, 6, 3, 0) },
  {
    id: 'b',
    role: 'assistant',
    content: '**가렸습니다**\n\n```text\n[휴대폰 번호]\n```',
    engine: 'rules',
    tool: '개인정보 가리기',
    preset: 'mask',
    at: Date.UTC(2026, 11, 6, 3, 0, 2),
  },
]

describe('exportConversation', () => {
  it('Markdown에 머리말과 역할, 엔진 표시를 넣는다', () => {
    const md = exportConversation(messages, 'md')
    expect(md).toContain('# 로컬비서 대화 기록')
    expect(md).toContain('브라우저(내 기기) 안에서만')
    expect(md).toContain('## 나')
    expect(md).toContain('규칙 엔진 · 개인정보 가리기')
    expect(md).toContain('**가렸습니다**')
  })

  it('텍스트 형식은 마크다운 기호를 벗긴다', () => {
    const txt = exportConversation(messages, 'txt')
    expect(txt).toContain('로컬비서 대화 기록')
    expect(txt).not.toContain('**가렸습니다**')
    expect(txt).toContain('가렸습니다')
    expect(txt).not.toContain('```')
  })
})

describe('stripMarkdown', () => {
  it('인용·코드·굵게를 평문으로 바꾼다', () => {
    expect(stripMarkdown('> 인용\n**굵게** `코드`')).toBe('인용\n굵게 코드')
  })
})

describe('exportFilename', () => {
  it('형식에 맞는 파일명을 만든다', () => {
    expect(exportFilename('md')).toMatch(/^localbiseo-\d{8}-\d{4}\.md$/)
    expect(exportFilename('txt')).toMatch(/^localbiseo-\d{8}-\d{4}\.txt$/)
  })
})
