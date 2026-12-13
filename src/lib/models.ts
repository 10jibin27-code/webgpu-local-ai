export type ModelKey = 'rules' | 'qwen05' | 'qwen15'

export interface ModelSpec {
  key: ModelKey
  label: string
  /** 화면에 쓰는 크기 표기 — 실제 내려받기 합계(가중치 + 토크나이저·설정) */
  short: string
  params: string
  tagline: string
  /** 실제 Hugging Face ONNX repo id (규칙 모드는 null) */
  hfId: string | null
  dtype: 'q4f16' | 'q8'
  /** 대표 가중치 파일(onnx/model_q4f16.onnx) 크기 (MB, HF 파일 메타데이터, 1MB=1,000,000B) */
  sizeMb: number
  /** 실제 내려받기 합계 = 가중치 + tokenizer.json 등 구성 파일 (MB) */
  downloadMb: number
  /** CPU(WASM, q8)로 실행할 때 내려받기 합계 — q8 가중치 512.1MB / 1578.9MB + 구성 파일 (MB) */
  wasmDownloadMb: number
  device: 'none' | 'webgpu'
  minRamGb: number
  mobileOk: boolean
  badge: string
}

export const MODELS: Record<ModelKey, ModelSpec> = {
  rules: {
    key: 'rules',
    label: '규칙 모드',
    short: '0MB',
    params: '설치 없음',
    tagline: '내려받기 0MB. 개인정보 가리기·요약·답장·코드 점검을 지금 바로.',
    hfId: null,
    dtype: 'q8',
    sizeMb: 0,
    downloadMb: 0,
    wasmDownloadMb: 0,
    device: 'none',
    minRamGb: 0,
    mobileOk: true,
    badge: '즉시 사용',
  },
  qwen05: {
    key: 'qwen05',
    label: '초경량 AI',
    short: '490MB',
    params: '0.5B',
    tagline: '짧은 답장·요약에 충분한 최소 모델. 가중치 483MB, 다운로드 합계 490MB.',
    hfId: 'onnx-community/Qwen2.5-0.5B-Instruct',
    dtype: 'q4f16',
    sizeMb: 483,
    downloadMb: 490,
    wasmDownloadMb: 519,
    device: 'webgpu',
    minRamGb: 4,
    mobileOk: true,
    badge: '추천',
  },
  qwen15: {
    key: 'qwen15',
    label: '균형 AI',
    short: '1.23GB',
    params: '1.5B',
    tagline: '긴 문서 요약과 문장 다듬기 품질이 더 좋아요. 가중치 1.22GB, 합계 1.23GB.',
    hfId: 'onnx-community/Qwen2.5-1.5B-Instruct',
    dtype: 'q4f16',
    sizeMb: 1222,
    downloadMb: 1229,
    wasmDownloadMb: 1586,
    device: 'webgpu',
    minRamGb: 8,
    mobileOk: false,
    badge: '고품질',
  },
}

export const MODEL_ORDER: ModelKey[] = ['rules', 'qwen05', 'qwen15']

/** 검수용 초소형 모델 (UI에는 노출하지 않음) */
export const SMOKE_MODEL = {
  hfId: 'HuggingFaceTB/SmolLM2-135M-Instruct',
  dtype: 'q8' as const,
  sizeMb: 137,
}

export interface LoadProgress {
  /** 0~100 */
  percent: number
  loadedMb: number
  totalMb: number
  file: string
  phase: 'download' | 'init'
}

export function formatMb(mb: number): string {
  if (mb >= 1000) return `${(mb / 1000).toFixed(2)}GB`
  return `${Math.round(mb)}MB`
}

/** 실제 내려받기 크기(MB). CPU(WASM) 모드면 q8 가중치 기준. */
export function downloadSizeMb(spec: ModelSpec, cpu = false): number {
  return cpu ? spec.wasmDownloadMb : spec.downloadMb
}

/** 내려받기 크기를 화면 표기로. 예: 490MB · 1.23GB */
export function downloadSizeLabel(spec: ModelSpec, cpu = false): string {
  return formatMb(downloadSizeMb(spec, cpu))
}

export async function estimateStorage(): Promise<{ usageMb: number; quotaMb: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate()
    return { usageMb: Math.round(usage / 1e6), quotaMb: Math.round(quota / 1e6) }
  } catch {
    return null
  }
}

/** 모델 다운로드 전에 저장소를 영구 보관으로 요청한다 (Safari의 자동 정리 완화). */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/**
 * 브라우저에 받아 둔 모델 캐시를 지운다.
 * transformers.js는 Cache API(transformers-cache)와 IndexedDB를 쓴다.
 * 대화 기록(localStorage)은 건드리지 않는다.
 */
export async function clearModelCache(): Promise<{ caches: number; dbs: number }> {
  let cacheCount = 0
  let dbCount = 0
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys()
    for (const key of keys) {
      if (key.includes('transformers') || key.includes('onnx')) {
        if (await caches.delete(key)) cacheCount += 1
      }
    }
  }
  if (typeof indexedDB !== 'undefined' && 'databases' in indexedDB) {
    try {
      const dbs = await indexedDB.databases()
      for (const db of dbs) {
        if (db.name && /transformers|onnx|huggingface/i.test(db.name)) {
          await new Promise<void>((resolve) => {
            const request = indexedDB.deleteDatabase(db.name as string)
            request.onsuccess = () => resolve()
            request.onerror = () => resolve()
            request.onblocked = () => resolve()
          })
          dbCount += 1
        }
      }
    } catch {
      /* databases() 미지원 브라우저 */
    }
  }
  return { caches: cacheCount, dbs: dbCount }
}
