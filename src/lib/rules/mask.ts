/**
 * 개인정보 탐지·가리기 — 이 앱의 첫 번째 기능이자 규칙 모드의 핵심.
 * LLM 없이 정규식·검증식·휴리스틱만으로 동작하며, 서버로 아무것도 보내지 않는다.
 */

export type MaskLevel = 'basic' | 'strong'
export type MaskStyle = 'label' | 'partial'
export type Severity = 'high' | 'medium' | 'low'

export interface PiiFinding {
  type: string
  label: string
  severity: Severity
  count: number
  /** 원문 일부를 가린 예시 (앞 2~4자만) */
  examples: string[]
}

export interface MaskResult {
  masked: string
  findings: PiiFinding[]
  total: number
  score: number
  level: MaskLevel
  style: MaskStyle
}

interface Matcher {
  type: string
  label: string
  severity: Severity
  source: string
  flags?: string
  /** 값이 유효한지 확인. false면 무시한다. */
  validate?: (match: string) => boolean
  /** 마스킹할 부분이 전체 일치가 아닐 때 (앞 라벨은 살린다) */
  valueGroup?: number
  /** 부분 가리기일 때 남길 끝자리 */
  keepTail?: number
  onlyStrong?: boolean
}

export function luhnCheck(digits: string): boolean {
  const nums = digits.replace(/\D/g, '')
  if (nums.length < 13 || nums.length > 19) return false
  let sum = 0
  let double = false
  for (let i = nums.length - 1; i >= 0; i -= 1) {
    let n = Number(nums[i])
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    double = !double
  }
  return sum % 10 === 0
}

/** 카드 번호로 보이지만 Luhn 검증을 통과하지 못하면 개인정보로 단정하지 않는다. */
/**
 * 이름 후보 판별 — '김민수 고객님', '이서연님'처럼 성+이름 뒤에 호칭이 붙은 경우만 잡는다.
 * '선생님·사장님·부모님'처럼 직함·관계어가 이름처럼 보이는 경우를 걸러 내기 위한 목록.
 */
const SURNAMES =
  '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진지엄채원천방공현함변염여추도석설마길연위표명기반왕금옥육인맹제모탁국은편용예경봉복태목형피두감음빈동온호범좌팽승간상시갈단견당화창'
const HONORIFIC_NAME_SOURCE = `(?<![가-힣])([${SURNAMES}][가-힣]{1,2})\\s*(?:고객님|고객|님|씨)`
const NAME_ROLE_WORDS = [
  '주인',
  '동료',
  '동생',
  '가족',
  '인사',
  '고객',
  '손님',
  '선생',
  '사장',
  '대표',
  '부모',
  '어머',
  '아버',
  '여러',
  '모두',
  '직원',
  '기사',
  '학생',
  '회원',
  '팀장',
  '과장',
  '차장',
  '부장',
  '사원',
  '사모',
  '장관',
  '의원',
  '대리',
  '실장',
  '원장',
  '교수',
  '박사',
  '아이',
  '어른',
]

/** 호칭 앞부분이 사람 이름인지 확인한다. 직함·관계어면 이름으로 보지 않는다. */
export function looksLikeName(value: string): boolean {
  const name = value.replace(/\s*(?:고객님|고객|님|씨)$/, '').trim()
  if (name.length < 2 || name.length > 3) return false
  return !NAME_ROLE_WORDS.some((word) => name.startsWith(word))
}

const MATCHERS: Matcher[] = [
  {
    type: 'name-honorific',
    label: '이름',
    severity: 'medium',
    source: HONORIFIC_NAME_SOURCE,
    validate: looksLikeName,
  },
  {
    type: 'resident-id',
    label: '주민등록번호',
    severity: 'high',
    source: '\\b\\d{6}[-\\s]?[1-4]\\d{6}\\b',
  },
  {
    type: 'alien-id',
    label: '외국인등록번호',
    severity: 'high',
    source: '\\b\\d{6}[-\\s]?[5-8]\\d{6}\\b',
  },
  {
    type: 'email',
    label: '이메일',
    severity: 'medium',
    source: '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}',
  },
  {
    type: 'mobile',
    label: '휴대폰 번호',
    severity: 'high',
    source: '\\b01[016789][-\\s.]?\\d{3,4}[-\\s.]?\\d{4}\\b',
    keepTail: 4,
  },
  {
    type: 'card',
    label: '카드번호',
    severity: 'high',
    source: '\\b(?:\\d{4}[-\\s]?){3}\\d{4}\\b',
    validate: (m) => luhnCheck(m),
    keepTail: 4,
  },
  {
    type: 'account',
    label: '계좌번호',
    severity: 'high',
    source: '\\b\\d{2,6}[-\\s]\\d{2,6}[-\\s]\\d{2,8}\\b',
    validate: (m) => m.replace(/\D/g, '').length >= 9,
    keepTail: 4,
  },
  {
    type: 'business-no',
    label: '사업자등록번호',
    severity: 'low',
    source: '\\b\\d{3}-\\d{2}-\\d{5}\\b',
  },
  {
    type: 'driver-license',
    label: '운전면허번호',
    severity: 'high',
    source: '\\b\\d{2}-\\d{2}-\\d{6}-\\d{2}\\b',
  },
  {
    type: 'passport',
    label: '여권번호',
    severity: 'high',
    source: '\\b[MSRODmsrod]\\d{8}\\b',
  },
  {
    type: 'tel',
    label: '일반 전화번호',
    severity: 'medium',
    source: '\\b0(?:2|3[1-3]|4[1-4]|5[1-5]|6[1-4]|70)[-\\s.]?\\d{3,4}[-\\s.]?\\d{4}\\b',
    keepTail: 4,
  },
  {
    type: 'address',
    label: '도로명 주소',
    severity: 'medium',
    source:
      '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(?:특별시|광역시|특별자치시|특별자치도|도)?\\s*[가-힣]+(?:시|군|구)?\\s*[가-힣0-9]+(?:로|길)\\s*\\d+(?:-\\d+)?',
  },
  {
    type: 'labeled-name',
    label: '이름(라벨 붙은)',
    severity: 'medium',
    source: '(이름|성명|수신인|받는 사람|담당자|예금주|대표자|환자명)\\s*[:：]?\\s*([가-힣]{2,4})',
    valueGroup: 2,
  },
  {
    type: 'ip',
    label: 'IP 주소',
    severity: 'low',
    source: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b',
  },
  {
    type: 'birth',
    label: '생년월일',
    severity: 'medium',
    source: '\\b(?:19|20)\\d{2}\\s*[년./-]\\s*\\d{1,2}\\s*[월./-]\\s*\\d{1,2}\\s*일?',
    onlyStrong: true,
  },
  {
    type: 'long-number',
    label: '긴 숫자열',
    severity: 'medium',
    source: '\\b\\d{10,}\\b',
    onlyStrong: true,
    keepTail: 4,
  },
]

function maskValue(value: string, matcher: Matcher, style: MaskStyle): string {
  if (style === 'label') return `[${matcher.label}]`
  const keep = matcher.keepTail ?? 0
  const digits = value.replace(/\D/g, '')
  if (keep > 0 && digits.length > keep) {
    const tail = digits.slice(-keep)
    return `${'*'.repeat(Math.max(2, digits.length - keep))}${tail}`
  }
  if (value.length <= 2) return '**'
  return `${value.slice(0, 1)}${'*'.repeat(Math.max(2, value.length - 2))}${value.slice(-1)}`
}

function exampleOf(value: string): string {
  const clean = value.trim()
  if (clean.length <= 4) return `${clean.slice(0, 1)}***`
  return `${clean.slice(0, 3)}***`
}

interface Hit {
  start: number
  end: number
  label: string
  type: string
  severity: Severity
  replacement: string
  example: string
}

export function maskPii(input: string, options: { level?: MaskLevel; style?: MaskStyle } = {}): MaskResult {
  const level = options.level ?? 'basic'
  const style = options.style ?? 'label'
  const text = input ?? ''
  const hits: Hit[] = []

  for (const matcher of MATCHERS) {
    if (matcher.onlyStrong && level !== 'strong') continue
    const re = new RegExp(matcher.source, `${matcher.flags ?? ''}g`)
    let match: RegExpExecArray | null
    while ((match = re.exec(text)) !== null) {
      if (match[0].length === 0) break
      const value = matcher.valueGroup ? (match[matcher.valueGroup] ?? '') : match[0]
      if (!value) continue
      if (matcher.validate && !matcher.validate(value)) continue
      const start = matcher.valueGroup
        ? match.index + match[0].lastIndexOf(value)
        : match.index
      const end = start + value.length
      // 이미 다른(우선순위 높은) 규칙이 차지한 구간은 건너뛴다
      if (hits.some((h) => start < h.end && end > h.start)) continue
      hits.push({
        start,
        end,
        label: matcher.label,
        type: matcher.type,
        severity: matcher.severity,
        replacement: maskValue(value, matcher, style),
        example: exampleOf(value),
      })
    }
  }

  hits.sort((a, b) => a.start - b.start)
  let masked = ''
  let cursor = 0
  for (const hit of hits) {
    masked += text.slice(cursor, hit.start) + hit.replacement
    cursor = hit.end
  }
  masked += text.slice(cursor)

  const grouped = new Map<string, PiiFinding>()
  for (const hit of hits) {
    const existing = grouped.get(hit.type)
    if (existing) {
      existing.count += 1
      if (existing.examples.length < 3) existing.examples.push(hit.example)
    } else {
      grouped.set(hit.type, {
        type: hit.type,
        label: hit.label,
        severity: hit.severity,
        count: 1,
        examples: [hit.example],
      })
    }
  }
  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 }
  const findings = [...grouped.values()].sort(
    (a, b) => order[a.severity] - order[b.severity] || b.count - a.count,
  )

  let score = 100
  for (const finding of findings) {
    if (finding.severity === 'high') score -= 25
    else if (finding.severity === 'medium') score -= 10
    else score -= 4
  }
  score = Math.max(0, Math.min(100, score))

  return { masked, findings, total: hits.length, score, level, style }
}

/** 마스킹 결과를 채팅에 보여 줄 한국어 보고서로 만든다. */
export function describeMask(result: MaskResult): string {
  const nameNotice =
    '> 이름은 `이름: 홍길동`처럼 라벨이 붙은 경우와 `홍길동 고객님·님`처럼 호칭이 붙은 경우만 가립니다. 라벨 없이 문장에 섞인 이름은 직접 확인하세요.'

  if (result.total === 0) {
    return [
      '**개인정보로 의심되는 값을 찾지 못했어요.**',
      '',
      '그래도 이런 값은 한 번 더 확인해 보세요.',
      bulletList([
        '이름·연락처·주소가 문장 안에 자연스럽게 섞여 있지 않은지',
        '계약서·진단서 같은 문서는 날짜와 금액까지 함께 지워야 하는지',
        '사진·첨부파일은 이 도구가 보지 못한다는 점',
      ]),
      '',
      '찾은 항목이 없어도 원문을 그대로 붙여 넣기 전에 눈으로 한 번 훑어 주세요.',
      '',
      nameNotice,
    ].join('\n')
  }

  const list = result.findings.map(
    (f) =>
      `• **${f.label}** ${f.count}건 (${f.severity === 'high' ? '높음' : f.severity === 'medium' ? '보통' : '낮음'}) — 예: ${f.examples.join(', ')}`,
  )
  const verdict =
    result.score >= 80
      ? '지금은 위험도가 낮아요. 다만 아래 가린 본문을 그대로 쓰는 걸 권해요.'
      : result.score >= 50
        ? '민감한 항목이 섞여 있어요. 가린 본문을 복사해 쓰세요.'
        : '주민번호·카드·계좌 같은 고위험 정보가 여러 개예요. 원문은 어디에도 붙이지 마세요.'

  return [
    `**${result.total}건을 찾아 가렸어요.** 안전 점수 ${result.score}/100`,
    '',
    nameNotice,
    '',
    ...list,
    '',
    verdict,
    '',
    '---',
    result.masked,
    '',
    '> 규칙 기반이라 형식이 정확한 값만 잡습니다. 얼굴·첨부파일은 직접 확인하세요.',
  ].join('\n')
}

function bulletList(items: string[]): string {
  return items.map((item) => `• ${item}`).join('\n')
}
