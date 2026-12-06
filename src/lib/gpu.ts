export type GpuState = 'checking' | 'webgpu' | 'no-adapter' | 'unsupported'

export interface GpuReport {
  state: GpuState
  supported: boolean
  /** 사람이 읽을 GPU 이름 */
  name: string
  vendor: string
  architecture: string
  device: string
  description: string
  /** 브라우저가 노출하는 어댑터 한도 (VRAM 자체는 WebGPU 표준에 없음) */
  maxBufferGb: number | null
  maxStorageBufferGb: number | null
  maxComputeInvocations: number | null
  features: string[]
  /** WebGPU shader-f16 지원 (q4f16 모델 실행에 필요) */
  supportsF16: boolean
  /** navigator.deviceMemory (GB, 대략값) */
  deviceMemoryGb: number | null
  /** 모바일 여부 — WebGPU가 없을 때 모델 실행을 막는 데 쓴다 */
  mobile: boolean
  checkedAt: number
  error?: string
}

export const INITIAL_GPU: GpuReport = {
  state: 'checking',
  supported: false,
  name: '확인 중',
  vendor: '',
  architecture: '',
  device: '',
  description: '',
  maxBufferGb: null,
  maxStorageBufferGb: null,
  maxComputeInvocations: null,
  features: [],
  supportsF16: false,
  deviceMemoryGb: null,
  mobile: false,
  checkedAt: 0,
}

type NavWithGpu = Navigator & {
  gpu?: {
    requestAdapter: (options?: { powerPreference?: string }) => Promise<GpuAdapterLike | null>
  }
  deviceMemory?: number
}

type GpuAdapterLike = {
  info?: {
    vendor?: string
    architecture?: string
    device?: string
    description?: string
  }
  limits?: Record<string, number>
  features?: Iterable<string> | { has?: (name: string) => boolean }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true
  try {
    return window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900
  } catch {
    return false
  }
}

function roundGb(bytes: number | undefined): number | null {
  if (!bytes || !Number.isFinite(bytes)) return null
  return Math.round((bytes / 1024 ** 3) * 100) / 100
}

function listFeatures(adapter: GpuAdapterLike): string[] {
  const features = adapter.features
  if (!features) return []
  try {
    return [...(features as Iterable<string>)].slice(0, 40)
  } catch {
    return []
  }
}

function hasFeature(adapter: GpuAdapterLike, name: string): boolean {
  const features = adapter.features as { has?: (feature: string) => boolean } | undefined
  if (!features) return false
  try {
    if (typeof features.has === 'function') return features.has(name)
    return listFeatures(adapter).includes(name)
  } catch {
    return false
  }
}

/**
 * WebGPU 지원 여부와 어댑터 정보를 읽는다.
 * VRAM 총량은 WebGPU 표준이 노출하지 않으므로, 브라우저가 주는 버퍼 한도와
 * navigator.deviceMemory만 사실대로 보여 주고 나머지는 '비공개'로 표시한다.
 */
export async function diagnoseGpu(): Promise<GpuReport> {
  const base: GpuReport = {
    ...INITIAL_GPU,
    state: 'checking',
    mobile: isMobileBrowser(),
    deviceMemoryGb:
      typeof navigator !== 'undefined' && typeof (navigator as NavWithGpu).deviceMemory === 'number'
        ? ((navigator as NavWithGpu).deviceMemory as number)
        : null,
    checkedAt: Date.now(),
  }

  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return { ...base, state: 'unsupported', name: 'WebGPU 없음' }
  }

  try {
    const gpu = (navigator as NavWithGpu).gpu!
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter) {
      return { ...base, state: 'no-adapter', name: 'GPU 어댑터 없음' }
    }
    const info = adapter.info ?? {}
    const limits = adapter.limits ?? {}
    const parts = [info.vendor, info.architecture, info.device].filter(Boolean)
    const name =
      info.description?.trim() ||
      (parts.length ? parts.join(' · ') : '이름 비공개 GPU')
    return {
      ...base,
      state: 'webgpu',
      supported: true,
      name,
      vendor: info.vendor ?? '',
      architecture: info.architecture ?? '',
      device: info.device ?? '',
      description: info.description ?? '',
      maxBufferGb: roundGb(limits.maxBufferSize),
      maxStorageBufferGb: roundGb(limits.maxStorageBufferSize),
      maxComputeInvocations: limits.maxComputeInvocationsPerWorkgroup ?? null,
      features: listFeatures(adapter),
      supportsF16: hasFeature(adapter, 'shader-f16'),
    }
  } catch (error) {
    return {
      ...base,
      state: 'no-adapter',
      name: 'GPU 확인 실패',
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
