import { describe, expect, it } from 'vitest'
import { classifyHost } from './netmon'

describe('classifyHost', () => {
  it('광고 도메인을 광고로 분류한다', () => {
    expect(classifyHost('pagead2.googlesyndication.com')).toBe('ads')
    expect(classifyHost('googleads.g.doubleclick.net')).toBe('ads')
    expect(classifyHost('www.googletagmanager.com')).toBe('ads')
  })

  it('모델 배포 도메인을 모델로 분류한다', () => {
    expect(classifyHost('huggingface.co')).toBe('model')
    expect(classifyHost('cdn-lfs.huggingface.co')).toBe('model')
  })

  it('그 밖의 외부 도메인은 기타로 둔다', () => {
    expect(classifyHost('example.com')).toBe('other')
  })
})
