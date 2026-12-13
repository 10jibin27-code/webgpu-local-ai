import type { LoadProgress, ModelSpec } from './models'
import { noteModelBytes } from './netmon'

type TransformersModule = typeof import('@huggingface/transformers')

interface ChatMessageLike {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ProgressEvent {
  status: string
  file?: string
  name?: string
  progress?: number
  loaded?: number
  total?: number
}

// transformers.js는 무거워서 첫 모델 실행 때만 동적으로 불러온다 (규칙 모드는 0KB 부담).
let libPromise: Promise<TransformersModule> | null = null

async function getLib(): Promise<TransformersModule> {
  if (!libPromise) {
    libPromise = import('@huggingface/transformers').then((mod) => {
      // WASM 파일은 우리 도메인에서만 받는다 (CDN 호출 없음).
      const wasm = (mod.env.backends as unknown as {
        onnx?: { wasm?: { wasmPaths?: string; numThreads?: number; proxy?: boolean } }
      }).onnx?.wasm
      if (wasm) {
        wasm.wasmPaths = '/ort/'
        // SharedArrayBuffer(스레드) 없이도 동작하도록 단일 스레드
        wasm.numThreads = 1
      }
      mod.env.allowLocalModels = false
      mod.env.useBrowserCache = true
      return mod
    })
  }
  return libPromise
}

export interface LoadedModel {
  key: string
  hfId: string
  device: 'webgpu' | 'wasm'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pipe: any
  sizeMb: number
}

let loaded: LoadedModel | null = null
let loading: Promise<LoadedModel> | null = null

export function currentModel(): LoadedModel | null {
  return loaded
}

export function isLoaded(key: string): boolean {
  return loaded?.key === key
}

async function disposeCurrent() {
  if (!loaded) return
  try {
    await loaded.pipe?.dispose?.()
  } catch {
    /* dispose 미지원 */
  }
  loaded = null
}

/** 진행률을 파일별로 합산해 전체 퍼센트와 MB를 만든다. */
export function createProgressTracker(onProgress: (progress: LoadProgress) => void) {
  const files = new Map<string, { loaded: number; total: number }>()
  return (event: ProgressEvent) => {
    const name = event.file ?? event.name ?? 'model'
    if (event.status === 'initiate') {
      files.set(name, { loaded: 0, total: 0 })
    } else if (event.status === 'progress') {
      const total = event.total ?? files.get(name)?.total ?? 0
      const loadedBytes = event.loaded ?? 0
      files.set(name, { loaded: loadedBytes, total })
    } else if (event.status === 'done') {
      const entry = files.get(name)
      if (entry) files.set(name, { loaded: entry.total || entry.loaded, total: entry.total })
    }
    let loadedBytes = 0
    let totalBytes = 0
    for (const entry of files.values()) {
      loadedBytes += entry.loaded
      totalBytes += entry.total
    }
    const percent = totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0
    const loadedMb = loadedBytes / 1e6
    noteModelBytes(loadedBytes)
    onProgress({
      percent,
      loadedMb,
      totalMb: totalBytes / 1e6,
      file: name,
      phase: 'download',
    })
  }
}

export interface LoadOptions {
  device: 'webgpu' | 'wasm'
  onProgress: (progress: LoadProgress) => void
  /** 검수용: 다른 repo를 쓴다 */
  override?: { hfId: string; dtype: 'q8' | 'q4f16'; sizeMb: number }
  /** dtype 강제 (예: f16 미지원 GPU) */
  dtypeOverride?: 'q4' | 'q8' | 'q4f16'
}

export async function loadModel(spec: ModelSpec, options: LoadOptions): Promise<LoadedModel> {
  if (!spec.hfId && !options.override) throw new Error('이 모델은 내려받을 파일이 없습니다.')
  const hfId = options.override?.hfId ?? (spec.hfId as string)
  const key = `${hfId}:${options.device}`
  if (loaded && loaded.key === key) return loaded
  if (loading) return loading

  loading = (async () => {
    const { pipeline } = await getLib()
    await disposeCurrent()
    const dtype = options.override?.dtype ?? options.dtypeOverride ?? (options.device === 'wasm' ? 'q8' : spec.dtype)
    options.onProgress({
      percent: 0,
      loadedMb: 0,
      totalMb: options.override?.sizeMb ?? (options.device === 'wasm' ? spec.wasmDownloadMb : spec.downloadMb),
      file: '준비',
      phase: 'init',
    })
    const pipe = await pipeline('text-generation', hfId, {
      device: options.device,
      dtype,
      progress_callback: createProgressTracker(options.onProgress),
    })
    loaded = {
      key,
      hfId,
      device: options.device,
      pipe,
      sizeMb: options.override?.sizeMb ?? spec.sizeMb,
    }
    return loaded
  })()

  try {
    return await loading
  } finally {
    loading = null
  }
}

export async function unloadModel(): Promise<void> {
  await disposeCurrent()
}

export function buildPrompt(
  tokenizer: { chat_template?: string | null; apply_chat_template?: (messages: ChatMessageLike[], options: Record<string, unknown>) => string },
  messages: ChatMessageLike[],
): string {
  if (tokenizer.chat_template && tokenizer.apply_chat_template) {
    return tokenizer.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true })
  }
  const lines = messages.map((message) => {
    if (message.role === 'system') return `지시: ${message.content}`
    if (message.role === 'user') return `사용자: ${message.content}`
    return `비서: ${message.content}`
  })
  return `${lines.join('\n')}\n비서:`
}

export interface GenerateOptions {
  maxNewTokens?: number
  onToken?: (chunk: string, full: string) => void
}

/**
 * 스트리밍 생성. transformers.js의 TextStreamer를 써서 토큰이 나오는 대로 화면에 보낸다.
 * 취소는 스트림을 멈추는 방식이라 생성 자체는 끝까지 돌 수 있다.
 */
export async function generateReply(
  model: LoadedModel,
  messages: ChatMessageLike[],
  options: GenerateOptions = {},
): Promise<string> {
  const { TextStreamer } = await getLib()
  const tokenizer = model.pipe.tokenizer
  const prompt = buildPrompt(tokenizer, messages)
  let text = ''
  let cancelled = false

  const streamer = new TextStreamer(tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (chunk: string) => {
      if (cancelled) return
      text += chunk
      options.onToken?.(chunk, text)
    },
  })

  const maxNewTokens = options.maxNewTokens ?? 320
  try {
    await model.pipe(prompt, {
      max_new_tokens: maxNewTokens,
      do_sample: false,
      repetition_penalty: 1.05,
      streamer,
    })
  } catch (error) {
    cancelled = true
    throw error
  }
  return text.trim()
}

/** HF 캐시에 이 모델 파일이 있는지 대략 확인한다. */
export async function isModelCached(hfId: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  try {
    const names = await caches.keys()
    for (const name of names) {
      if (!name.includes('transformers')) continue
      const cache = await caches.open(name)
      const keys = await cache.keys()
      if (keys.some((request) => request.url.includes(hfId))) return true
    }
  } catch {
    return false
  }
  return false
}

export function lastGenerationStats(model: LoadedModel): string {
  return `${model.device === 'webgpu' ? 'WebGPU' : 'CPU(WASM)'} · ${model.hfId.split('/').pop()}`
}
