import { describeEmail, polishEmail } from './email'
import { describeMask, maskPii } from './mask'
import { describeMeeting, extractMeeting } from './meeting'
import { describeReview, reviewInput, looksLikeSql } from './sql'
import { describeSummary, summarizeText } from './summarize'
import type { PresetId, RuleOptions } from '../presets'
import { splitSentences } from './text'

export interface RuleReply {
  content: string
  /** 어떤 도구가 처리했는지 (UI 배지) */
  tool: string
  preset: PresetId
}

const CODE_HINT = /\b(select|insert|update|delete|create table|function|const |let |=>|import |def |class )\b/i

function runPreset(preset: PresetId, input: string, options: RuleOptions): RuleReply {
  switch (preset) {
    case 'mask': {
      const result = maskPii(input, { level: options.level, style: options.style })
      return { content: describeMask(result), tool: '개인정보 가리기', preset }
    }
    case 'summary': {
      const result = summarizeText(input)
      return { content: describeSummary(result), tool: '추출 요약', preset }
    }
    case 'email': {
      const result = polishEmail(input, { tone: options.tone })
      return { content: describeEmail(result), tool: '메일 다듬기', preset }
    }
    case 'code': {
      const result = reviewInput(input)
      return { content: describeReview(result), tool: result.kind === 'sql' ? 'SQL 점검' : '코드 점검', preset }
    }
    case 'meeting': {
      const result = extractMeeting(input)
      return { content: describeMeeting(result), tool: '회의록 정리', preset }
    }
    default:
      return autoReply(input, options)
  }
}

/** 자유 대화(규칙 모드): 입력을 보고 알맞은 로컬 도구를 고른다. */
function autoReply(input: string, options: RuleOptions): RuleReply {
  const text = input.trim()
  if (!text) {
    return { content: '내용을 붙여 넣으면 로컬에서 바로 처리해 드려요.', tool: '안내', preset: 'auto' }
  }

  if (looksLikeSql(text) || CODE_HINT.test(text)) {
    const result = reviewInput(text)
    return { content: describeReview(result), tool: result.kind === 'sql' ? 'SQL 점검' : '코드 점검', preset: 'auto' }
  }

  const pii = maskPii(text, { level: options.level, style: options.style })
  if (pii.total > 0) {
    return { content: describeMask(pii), tool: '개인정보 가리기', preset: 'auto' }
  }

  if (text.length >= 160 || text.split(/\n/).length >= 3 || splitSentences(text).length >= 4) {
    const result = summarizeText(text)
    return {
      content: `${describeSummary(result)}\n\n> 개인정보는 발견되지 않았어요. 더 확실히 가리려면 상단의 \`개인정보 가리기\`를 눌러 주세요.`,
      tool: '추출 요약',
      preset: 'auto',
    }
  }

  return {
    content: [
      `**규칙 모드에서 바로 할 수 있는 일** (지금 입력: ${text.length}자)`,
      '',
      '• **개인정보 가리기** — 주민번호·전화·카드·계좌를 `[라벨]`로',
      '• **요약** — 긴 메모에서 핵심 문장·숫자·할 일',
      '• **답장 다듬기** — 어수선한 문장을 정중한 메일로',
      '• **SQL·코드 점검** — 위험한 쿼리와 실수 찾기',
      '• **회의록 정리** — 결정·담당·마감일 뽑기',
      '',
      '위 칩 중 하나를 고르거나, 3문장 이상 붙여 넣으면 자동으로 요약해요.',
      '',
      '> 이 모드는 AI 모델 없이 정규식과 규칙으로만 동작합니다. 문장을 새로 써 주지는 않아요.',
    ].join('\n'),
    tool: '안내',
    preset: 'auto',
  }
}

export function runRules(preset: PresetId, input: string, options: RuleOptions): RuleReply {
  return runPreset(preset, input, options)
}

/** 모델 모드에서 규칙 결과 위에 덧붙일 안전장치 문구 */
export function modelLabel(engine: 'rules' | 'model', modelName?: string): string {
  return engine === 'model' ? `${modelName ?? '로컬 AI'} · 기기 안` : '규칙 엔진 · 0MB'
}
