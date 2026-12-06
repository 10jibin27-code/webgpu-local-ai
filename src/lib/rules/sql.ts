const KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
  'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'LEFT JOIN', 'RIGHT JOIN',
  'INNER JOIN', 'CROSS JOIN', 'JOIN', 'ON', 'UNION ALL', 'UNION', 'INSERT INTO',
  'DELETE FROM', 'UPDATE', 'SET', 'VALUES', 'RETURNING', 'WITH', 'AS', 'AND', 'OR',
  'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'DISTINCT', 'ASC', 'DESC', 'CREATE TABLE',
  'ALTER TABLE', 'DROP TABLE', 'TRUNCATE', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES',
]

const NEWLINE_BEFORE = [
  'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET', 'UNION ALL',
  'UNION', 'VALUES', 'SET', 'RETURNING', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN',
  'FULL OUTER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'CROSS JOIN', 'JOIN',
]

export function looksLikeSql(text: string): boolean {
  return /^\s*(select|insert|update|delete|with|create|alter|drop|truncate)\b/i.test(text.trim())
}

export function formatSql(input: string): string {
  let sql = input.replace(/\s+/g, ' ').trim()
  // 문자열 리터럴 안의 키워드는 건드리지 않기 위해 잠시 치환
  const literals: string[] = []
  sql = sql.replace(/'(?:[^']|'')*'/g, (match) => {
    literals.push(match)
    return `\u0000${literals.length - 1}\u0000`
  })

  for (const keyword of KEYWORDS) {
    const pattern = new RegExp(`\\b${keyword.replace(/ /g, '\\s+')}\\b`, 'gi')
    sql = sql.replace(pattern, keyword)
  }
  for (const keyword of NEWLINE_BEFORE) {
    const pattern = new RegExp(`\\s+${keyword.replace(/ /g, '\\s+')}\\b`, 'g')
    sql = sql.replace(pattern, `\n${keyword}`)
  }
  sql = sql
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\u0000(\d+)\u0000/g, (_, index: string) => literals[Number(index)] ?? '')
  return sql.trim()
}

export interface SqlFinding {
  severity: 'danger' | 'warn' | 'info'
  message: string
  hint?: string
}

export interface SqlReview {
  formatted: string
  findings: SqlFinding[]
  explanation: string[]
  tables: string[]
  kind: 'sql' | 'code' | 'text'
}

function reviewSql(sql: string): SqlFindingsOnly {
  const findings: SqlFinding[] = []
  const lower = sql.toLowerCase()

  if (/\bselect\s+\*/.test(lower)) {
    findings.push({
      severity: 'warn',
      message: 'SELECT * 는 필요한 열만 고르는 것보다 느리고, 스키마가 바뀌면 결과가 깨져요.',
      hint: 'SELECT id, name, created_at 처럼 열을 적어 주세요.',
    })
  }
  // 여러 문장이 한 번에 붙여 넣어질 수 있으므로 문장 단위로 위험한 UPDATE/DELETE를 찾는다.
  const statements = sql.split(';').map((statement) => statement.trim()).filter(Boolean)
  for (const statement of statements) {
    const body = statement.toLowerCase()
    if (/^update\b/.test(body) && !/\bwhere\b/.test(body)) {
      findings.push({
        severity: 'danger',
        message: 'WHERE 없는 UPDATE 입니다. 테이블의 모든 행이 바뀔 수 있어요.',
        hint: 'WHERE id = ? 같은 조건을 먼저 붙이고, 실행 전에 같은 조건으로 SELECT 해 보세요.',
      })
    }
    if (/^delete\b/.test(body) && !/\bwhere\b/.test(body)) {
      findings.push({
        severity: 'danger',
        message: 'WHERE 없는 DELETE 입니다. 테이블 전체가 지워질 수 있어요.',
        hint: '지울 행을 SELECT로 먼저 확인하고, 트랜잭션 안에서 실행하세요.',
      })
    }
  }
  if (/\bdrop\s+table\b|\btruncate\b/.test(lower)) {
    findings.push({
      severity: 'danger',
      message: 'DROP/TRUNCATE 는 되돌리기 어렵습니다.',
      hint: '백업과 권한을 확인하고, 필요하면 트랜잭션·스냅샷을 먼저 잡으세요.',
    })
  }
  if (/like\s+'%/.test(lower)) {
    findings.push({
      severity: 'warn',
      message: "LIKE '%검색어%' 는 앞쪽 와일드카드 때문에 인덱스를 타기 어려워요.",
      hint: '전문 검색(FTS)이나 뒤쪽만 붙는 LIKE \'검색어%\' 를 검토하세요.',
    })
  }
  if (/=\s*null\b/i.test(sql) || /!=\s*null\b/i.test(sql) || /<>\s*null\b/i.test(sql)) {
    findings.push({
      severity: 'warn',
      message: 'NULL 비교에 = 또는 != 를 쓰면 아무 행도 나오지 않아요.',
      hint: 'IS NULL / IS NOT NULL 을 쓰세요.',
    })
  }
  if (/\bfrom\s+[\w."`]+\s*,\s*[\w."`]+/i.test(sql)) {
    findings.push({
      severity: 'info',
      message: 'FROM a, b 는 오래된 조인 표기입니다. 조건을 빠뜨리면 곱집합이 나와요.',
      hint: 'JOIN ... ON 으로 바꾸면 누락을 줄일 수 있어요.',
    })
  }
  if (/not\s+in\s*\(\s*select/i.test(sql)) {
    findings.push({
      severity: 'info',
      message: 'NOT IN (서브쿼리) 는 서브쿼리에 NULL이 있으면 결과가 비어 버릴 수 있어요.',
      hint: 'NOT EXISTS 로 바꾸는 편이 안전합니다.',
    })
  }
  if (!findings.length) {
    findings.push({
      severity: 'info',
      message: '흔한 위험 패턴은 보이지 않아요. 실행 전에 EXPLAIN과 대상 행 수를 확인하세요.',
    })
  }
  return { findings }
}

interface SqlFindingsOnly {
  findings: SqlFinding[]
}

function explainSql(sql: string): { explanation: string[]; tables: string[] } {
  const lines: string[] = []
  const tables = new Set<string>()
  for (const match of sql.matchAll(/(?:from|join)\s+([\w."`]+)/gi)) {
    tables.add(match[1].replace(/"/g, '').replace(/`/g, ''))
  }

  if (/\bselect\b/i.test(sql)) {
    const selectPart = sql.match(/select\s+([\s\S]*?)\s+from\b/i)?.[1]?.replace(/\s+/g, ' ').trim()
    const cols = selectPart?.split(',').map((c) => c.trim()).filter(Boolean) ?? []
    lines.push(
      cols.length
        ? `SELECT: ${cols.slice(0, 4).join(', ')}${cols.length > 4 ? ' 외' : ''} 열을 가져옵니다.`
        : 'SELECT: 가져올 열을 정합니다.',
    )
  }
  for (const table of tables) {
    lines.push(`FROM/JOIN: \`${table}\` 테이블을 읽습니다.`)
  }
  const where = sql.match(/\bwhere\s+([\s\S]*?)(?:\bgroup by\b|\border by\b|\blimit\b|$)/i)?.[1]
  if (where) lines.push(`WHERE: ${where.replace(/\s+/g, ' ').trim()} 조건을 만족하는 행만 남깁니다.`)
  const group = sql.match(/\bgroup by\s+([\s\S]*?)(?:\bhaving\b|\border by\b|\blimit\b|$)/i)?.[1]
  if (group) lines.push(`GROUP BY: ${group.trim()} 기준으로 묶어 집계합니다.`)
  const order = sql.match(/\border by\s+([\s\S]*?)(?:\blimit\b|$)/i)?.[1]
  if (order) lines.push(`ORDER BY: ${order.trim()} 순서로 정렬합니다.`)
  const limit = sql.match(/\blimit\s+(\d+)/i)?.[1]
  if (limit) lines.push(`LIMIT: 앞에서 ${limit}행만 반환합니다.`)
  if (/\b(update|delete)\b/i.test(sql)) {
    const risky = sql
      .split(';')
      .map((statement) => statement.trim().toLowerCase())
      .some((statement) => /^(update|delete)\b/.test(statement) && !/\bwhere\b/.test(statement))
    lines.push(
      risky
        ? '⚠ WHERE가 없는 UPDATE/DELETE가 있어 테이블 전체에 적용될 수 있습니다.'
        : 'WHERE 조건에 걸린 행만 바뀝니다. 실행 전에 같은 조건으로 SELECT 해 보세요.',
    )
  }
  if (!lines.length) lines.push('SQL 문법으로 인식하지 못했어요. SELECT/UPDATE 같은 첫 단어를 확인해 주세요.')
  return { explanation: lines, tables: [...tables] }
}

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/sk-[A-Za-z0-9_-]{20,}/, 'OpenAI 형식 비밀 키'],
  [/AIza[0-9A-Za-z_-]{30,}/, 'Google API 키'],
  [/ghp_[A-Za-z0-9]{30,}/, 'GitHub 토큰'],
  [/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/, '개인 키 파일'],
  [/(?:password|passwd|pwd|api[_-]?key|secret|token)\s*[:=]\s*['"][^'"\s]{4,}['"]/i, '코드에 적힌 비밀번호/키'],
]

function reviewCode(code: string): SqlReview {
  const findings: SqlFinding[] = []
  const lines = code.split('\n')
  const secrets = SECRET_PATTERNS.filter(([pattern]) => pattern.test(code)).map(([, label]) => label)
  if (secrets.length) {
    findings.push({
      severity: 'danger',
      message: `비밀 값으로 보이는 문자열이 있어요: ${[...new Set(secrets)].join(', ')}`,
      hint: '환경 변수로 옮기고, 이미 커밋했다면 키를 재발급하세요.',
    })
  }
  const debugCount = (code.match(/\bconsole\.(log|debug)\s*\(/g) ?? []).length
  if (debugCount) {
    findings.push({
      severity: 'warn',
      message: `console.log/debug 가 ${debugCount}곳 있습니다. 배포 전에 지우면 로그 유출을 막을 수 있어요.`,
    })
  }
  if (/\bdebugger\b/.test(code)) findings.push({ severity: 'warn', message: 'debugger 문이 남아 있어요.' })
  const todos = (code.match(/\b(TODO|FIXME|HACK)\b/g) ?? []).length
  if (todos) findings.push({ severity: 'info', message: `TODO/FIXME 표시가 ${todos}개 있어요.` })
  if (/\beval\s*\(|new\s+Function\s*\(/.test(code)) {
    findings.push({ severity: 'danger', message: 'eval/new Function 은 입력이 섞이면 코드 실행 취약점이 됩니다.' })
  }
  if (/\bvar\s+/.test(code)) findings.push({ severity: 'info', message: 'var 대신 const/let 을 쓰면 재할당 실수를 줄일 수 있어요.' })
  const looseEq = (code.match(/[^=!<>]==[^=]/g) ?? []).length
  if (looseEq) findings.push({ severity: 'warn', message: `== 비교가 ${looseEq}곳 있어요. === 로 바꾸면 형 변환 함정을 피할 수 있어요.` })
  if (/\.innerHTML\s*=/.test(code)) {
    findings.push({ severity: 'warn', message: 'innerHTML 에 사용자 입력을 넣으면 XSS 위험이 있어요. textContent 를 쓰세요.' })
  }
  const longLines = lines.filter((line) => line.length > 120).length
  if (longLines) findings.push({ severity: 'info', message: `120자를 넘는 줄이 ${longLines}개 있어요.` })

  const open = (code.match(/[{([]/g) ?? []).length
  const close = (code.match(/[})\]]/g) ?? []).length
  if (open !== close) {
    findings.push({ severity: 'warn', message: `괄호 짝이 맞지 않아요 (여는 괄호 ${open}, 닫는 괄호 ${close}).` })
  }
  if (!findings.length) {
    findings.push({ severity: 'info', message: '흔한 실수 패턴은 보이지 않아요. 테스트로 동작을 확인하세요.' })
  }

  const explanation = [
    `${lines.length}줄 · ${code.length}자`,
    secrets.length ? '비밀 값 의심 문자열이 있어요.' : '비밀 값 패턴은 찾지 못했어요.',
    '규칙 기반 점검이며, 보안 취약점 전체를 검사하지는 않습니다.',
  ]
  return { formatted: code.trim(), findings, explanation, tables: [], kind: 'code' }
}

export function reviewInput(input: string): SqlReview {
  const text = input.trim()
  if (!text) {
    return { formatted: '', findings: [], explanation: ['검사할 내용을 붙여 넣어 주세요.'], tables: [], kind: 'text' }
  }
  if (looksLikeSql(text)) {
    const sql = formatSql(text)
    const { findings } = reviewSql(text)
    const { explanation, tables } = explainSql(text)
    return { formatted: sql, findings, explanation, tables, kind: 'sql' }
  }
  return reviewCode(text)
}

export function describeReview(review: SqlReview): string {
  if (!review.formatted) return review.explanation.join('\n')
  const badge = { danger: '위험', warn: '주의', info: '참고' } as const
  const order = { danger: 0, warn: 1, info: 2 } as const
  const findings = [...review.findings]
    .sort((a, b) => order[a.severity] - order[b.severity])
    .map(
    (finding) =>
      `• **${badge[finding.severity]}** ${finding.message}${finding.hint ? `\n  → ${finding.hint}` : ''}`,
  )
  return [
    review.kind === 'sql' ? '**SQL 점검 결과**' : '**코드 점검 결과**',
    '',
    '**먼저 볼 것**',
    ...findings,
    '',
    '**문장 설명**',
    ...review.explanation.map((line) => `• ${line}`),
    '',
    '**정리한 코드**',
    '```' + (review.kind === 'sql' ? 'sql' : 'text'),
    review.formatted,
    '```',
    '',
    review.kind === 'sql'
      ? '> 실행 전에 같은 WHERE 조건으로 SELECT 해 보고, 트랜잭션으로 감싸세요.'
      : '> 규칙 기반 정적 점검입니다. 실행 결과와 보안 전체를 보장하지 않아요.',
  ].join('\n')
}
