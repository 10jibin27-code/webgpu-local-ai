import type { MaskLevel, MaskStyle } from './rules/mask'

export type PresetId = 'auto' | 'mask' | 'summary' | 'email' | 'code' | 'meeting'

export interface Preset {
  id: PresetId
  label: string
  emoji: string
  chip: string
  hint: string
  placeholder: string
  sample: string
  instruction: string
}

export const PRESET_ORDER: PresetId[] = ['auto', 'mask', 'summary', 'email', 'code', 'meeting']

const MASK_SAMPLE = `김민수 고객님 연락처는 010-2841-7732, 이메일 minsu.kim@example.com 입니다.
주민등록번호 900412-1234567, 카드 4111-1111-1111-1111 로 결제를 요청하셨습니다.
배송지는 서울 성동구 성수일로 12-3 이고, 담당자: 이서연 입니다.`

const SUMMARY_SAMPLE = `12월 6일 주간 운영 회의 메모.
이번 주 신규 가입자는 1,240명으로 지난주보다 18% 늘었습니다.
광고 단가는 3.2% 올랐지만 전환율은 그대로여서, 다음 주부터 무료 유입 채널 비중을 늘리기로 했습니다.
결제 페이지 이탈률이 41%로 높아서 결제 단계를 3단계에서 2단계로 줄이는 실험을 12월 12일까지 진행합니다.
개발 담당은 이서연, 디자인 확인은 김민수님이 맡습니다.
예산은 300만 원 안에서 집행하고, 초과가 예상되면 12월 10일까지 공유해 주세요.`

const EMAIL_SAMPLE = `안녕하세요 대표님, 어제 보내주신 견적서 잘 받았어요. 근데 배송비가 좀 비싼 것 같아요. 다음주까지 조정 가능한지 확인 부탁드려요. 그리고 설치 일정도 같이 알려주시면 좋겠어요.`

const CODE_SAMPLE = `select * from orders o, users u where o.user_id = u.id and u.created_at like '%2026%'

update orders set status = 'shipped' where id = 1024;

const API_KEY = "sk-live-9f8a7b6c5d4e3f2a1b0c"; // TODO: env로 옮기기
if (user.id == currentId) { console.log("same user", user.email); }`

const MEETING_SAMPLE = `런칭 준비 회의 (12월 6일)
이서연: 랜딩 페이지 카피는 12월 9일까지 확정하기로 했습니다.
김민수님은 결제 테스트를 12월 10일까지 마무리해 주세요.
대표님은 보도자료 초안을 다음 주 화요일까지 검토하기로 했습니다.
가격은 월 4,900원으로 확정했습니다.
광고 집행은 예산 승인 전까지 보류합니다.`

export const PRESETS: Record<PresetId, Preset> = {
  auto: {
    id: 'auto',
    label: '자유 대화',
    emoji: '💬',
    chip: '자유롭게',
    hint: '무엇이든 붙여 넣어 보세요. 규칙 모드는 알맞은 도구를 스스로 고릅니다.',
    placeholder: '민감한 메모, 답장할 메일, SQL… 무엇이든 붙여 넣어 보세요.',
    sample: MASK_SAMPLE,
    instruction: '사용자의 요청에 한국어로 짧고 정확하게 답한다.',
  },
  mask: {
    id: 'mask',
    label: '개인정보 가리기',
    emoji: '🕶️',
    chip: '개인정보 가리기',
    hint: '주민번호·전화·카드·계좌·주소를 찾아 [라벨]로 바꿉니다.',
    placeholder: '가릴 문서를 붙여 넣으세요. 예: 상담 메모, 계약서 일부, 고객 문의',
    sample: MASK_SAMPLE,
    instruction:
      '입력에서 개인정보(이름, 전화, 이메일, 주민번호, 카드, 계좌, 주소)를 모두 찾아 [라벨]로 바꾼 본문을 먼저 보여 주고, 찾은 항목과 남은 위험을 짧게 정리한다.',
  },
  summary: {
    id: 'summary',
    label: '문서·메모 요약',
    emoji: '📝',
    chip: '요약',
    hint: '긴 글에서 핵심 문장·숫자·할 일을 뽑습니다.',
    placeholder: '요약할 회의록·기사·메모를 붙여 넣으세요.',
    sample: SUMMARY_SAMPLE,
    instruction: '입력한 글을 한국어로 5줄 이내 핵심 요약, 중요한 숫자·날짜, 할 일로 나누어 정리한다.',
  },
  email: {
    id: 'email',
    label: '메일·답장 다듬기',
    emoji: '✉️',
    chip: '답장 다듬기',
    hint: '어수선한 문장을 정중한 비즈니스 메일로.',
    placeholder: '다듬을 메일 초안이나 답장을 붙여 넣으세요.',
    sample: EMAIL_SAMPLE,
    instruction: '입력을 정중한 한국어 비즈니스 메일로 다시 쓴다. 인사와 맺음말을 갖추고, 원래 뜻과 요청은 바꾸지 않는다.',
  },
  code: {
    id: 'code',
    label: '코드·SQL 점검',
    emoji: '🧩',
    chip: 'SQL·코드',
    hint: '위험한 SQL과 코드 실수를 짚고 정리합니다.',
    placeholder: 'SQL이나 코드를 붙여 넣으세요.',
    sample: CODE_SAMPLE,
    instruction: 'SQL 또는 코드의 위험한 부분을 먼저 짚고, 고친 예시를 코드 블록으로 보여 준다. 없는 사실을 만들지 않는다.',
  },
  meeting: {
    id: 'meeting',
    label: '회의록 정리',
    emoji: '🗒️',
    chip: '회의록',
    hint: '결정사항·담당자·마감일을 뽑아 표로 정리합니다.',
    placeholder: '회의 메모를 그대로 붙여 넣으세요.',
    sample: MEETING_SAMPLE,
    instruction: '회의 메모에서 결정사항, 담당자별 액션 아이템, 마감일을 뽑아 정리한다.',
  },
}

export interface RuleOptions {
  level: MaskLevel
  style: MaskStyle
  tone: 'formal' | 'concise'
}
