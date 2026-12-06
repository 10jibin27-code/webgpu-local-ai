import type { ReactNode } from 'react'

function inline(text: string, keyPrefix: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b${index}`}>{token.slice(2, -2)}</strong>)
    } else {
      parts.push(<code key={`${keyPrefix}-c${index}`}>{token.slice(1, -1)}</code>)
    }
    last = match.index + token.length
    index += 1
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

/** 의존성 없는 가벼운 마크다운 렌더러 (굵게·코드·목록·인용·코드블록만) */
export default function Markdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let code: string[] | null = null
  let list: string[] = []
  let quote: string[] = []

  const flushList = (key: string) => {
    if (!list.length) return
    blocks.push(
      <ul key={key} className="my-1 space-y-1">
        {list.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span aria-hidden className="mt-[2px] text-lime/70">•</span>
            <span>{inline(item, `${key}-${index}`)}</span>
          </li>
        ))}
      </ul>,
    )
    list = []
  }
  const flushQuote = (key: string) => {
    if (!quote.length) return
    blocks.push(
      <blockquote key={key}>
        {quote.map((line, index) => (
          <span key={index}>
            {inline(line, `${key}-${index}`)}
            {index < quote.length - 1 ? <br /> : null}
          </span>
        ))}
      </blockquote>,
    )
    quote = []
  }

  lines.forEach((line, lineIndex) => {
    const key = `l${lineIndex}`
    if (line.trim().startsWith('```')) {
      if (code === null) {
        flushList(`${key}-ul`)
        flushQuote(`${key}-q`)
        code = []
      } else {
        blocks.push(
          <pre key={`${key}-pre`}>
            <code>{code.join('\n')}</code>
          </pre>,
        )
        code = null
      }
      return
    }
    if (code !== null) {
      code.push(line)
      return
    }
    if (!line.trim()) {
      flushList(`${key}-ul`)
      flushQuote(`${key}-q`)
      return
    }
    if (line.trim() === '---') {
      flushList(`${key}-ul`)
      flushQuote(`${key}-q`)
      blocks.push(<div key={`${key}-hr`} className="divider my-3" />)
      return
    }
    if (line.startsWith('> ')) {
      flushList(`${key}-ul`)
      quote.push(line.slice(2))
      return
    }
    if (/^#{1,6}\s/.test(line)) {
      flushList(`${key}-ul`)
      flushQuote(`${key}-q`)
      blocks.push(
        <p key={`${key}-h`} className="!mt-3 font-black text-cream">
          {inline(line.replace(/^#{1,6}\s/, ''), `${key}-h`)}
        </p>,
      )
      return
    }
    if (/^[-•*]\s/.test(line)) {
      flushQuote(`${key}-q`)
      list.push(line.replace(/^[-•*]\s/, ''))
      return
    }
    flushList(`${key}-ul`)
    flushQuote(`${key}-q`)
    blocks.push(<p key={`${key}-p`}>{inline(line, key)}</p>)
  })
  flushList('end-ul')
  flushQuote('end-q')
  const pendingCode = code as string[] | null
  if (pendingCode !== null) {
    blocks.push(
      <pre key="end-pre">
        <code>{pendingCode.join('\n')}</code>
      </pre>,
    )
  }

  return <div className="md-body">{blocks}</div>
}
