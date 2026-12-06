/**
 * 네트워크 0바이트 모니터.
 *
 * 페이지가 열린 뒤 앱이 만드는 fetch/XHR/sendBeacon 요청을 가로채 기록한다.
 * 목적은 "사용자가 입력한 내용이 밖으로 나가는 요청"을 눈으로 확인하는 것.
 * 모델 가중치 내려받기(GET)와 광고 스크립트 요청은 '내 입력'과 분리해 보여 준다.
 */

export type RequestKind = 'app' | 'model' | 'ads' | 'other'

export interface NetSample {
  id: number
  method: string
  host: string
  path: string
  kind: RequestKind
  bytes: number
  at: number
}

export interface NetSnapshot {
  installed: boolean
  /** 본문을 실어 보낸 요청 수 (POST/PUT/PATCH/beacon) */
  writes: number
  writeBytes: number
  /** 광고 도메인으로 나간 본문 요청 수 */
  adWrites: number
  adBytes: number
  requests: number
  modelBytes: number
  entries: NetSample[]
}

const AD_HOSTS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'googletagmanager.com',
  'google-analytics.com',
]

const MODEL_HOSTS = ['huggingface.co', 'hf.co', 'cdn-lfs.huggingface.co', 'cdn-lfs.hf.co']

let snapshot: NetSnapshot = {
  installed: false,
  writes: 0,
  writeBytes: 0,
  adWrites: 0,
  adBytes: 0,
  requests: 0,
  modelBytes: 0,
  entries: [],
}

const listeners = new Set<() => void>()
let nextId = 1

function emit() {
  for (const listener of listeners) listener()
}

export function subscribeNet(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getNetSnapshot(): NetSnapshot {
  return snapshot
}

export function resetNetMonitor() {
  snapshot = {
    ...snapshot,
    writes: 0,
    writeBytes: 0,
    adWrites: 0,
    adBytes: 0,
    requests: 0,
    modelBytes: 0,
    entries: [],
  }
  emit()
}

export function noteModelBytes(bytes: number) {
  snapshot = { ...snapshot, modelBytes: Math.max(snapshot.modelBytes, Math.round(bytes)) }
  emit()
}

export function classifyHost(host: string): RequestKind {
  if (AD_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return 'ads'
  if (MODEL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return 'model'
  if (typeof location !== 'undefined' && host === location.host) return 'app'
  if (!host) return 'app'
  return 'other'
}

function bodySize(body: unknown): number {
  if (!body) return 0
  if (typeof body === 'string') return new TextEncoder().encode(body).length
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return new TextEncoder().encode(body.toString()).length
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) return body.size
  if (body instanceof ArrayBuffer) return body.byteLength
  if (ArrayBuffer.isView(body)) return body.byteLength
  return 1 // FormData 등은 정확한 크기를 알 수 없지만 '전송 있음'으로 센다
}

function record(method: string, rawUrl: string, bytes: number) {
  let host = ''
  let path = rawUrl
  try {
    const url = new URL(rawUrl, location.href)
    host = url.host
    path = url.pathname + url.search
  } catch {
    /* 상대 경로 그대로 */
  }
  const upper = (method || 'GET').toUpperCase()
  const kind = classifyHost(host)
  const writes = upper !== 'GET' && upper !== 'HEAD'
  const entry: NetSample = {
    id: nextId++,
    method: upper,
    host,
    path: path.length > 90 ? `${path.slice(0, 90)}…` : path,
    kind,
    bytes: writes ? bytes : 0,
    at: Date.now(),
  }
  snapshot = {
    ...snapshot,
    requests: snapshot.requests + 1,
    writes: snapshot.writes + (writes ? 1 : 0),
    writeBytes: snapshot.writeBytes + (writes ? bytes : 0),
    adWrites: snapshot.adWrites + (writes && kind === 'ads' ? 1 : 0),
    adBytes: snapshot.adBytes + (writes && kind === 'ads' ? bytes : 0),
    entries: [...snapshot.entries, entry].slice(-24),
  }
  emit()
}

let installed = false

export function installNetworkMonitor() {
  if (installed || typeof window === 'undefined') return
  installed = true

  const originalFetch = window.fetch?.bind(window)
  if (originalFetch) {
    window.fetch = function patchedFetch(input: RequestInfo | URL, init?: RequestInit) {
      try {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : (input as Request).url
        const method =
          init?.method ?? (typeof input === 'object' && 'method' in (input as Request) ? (input as Request).method : 'GET')
        record(method, url, bodySize(init?.body))
      } catch {
        /* 기록 실패는 요청을 막지 않는다 */
      }
      return originalFetch(input as RequestInfo, init)
    } as typeof window.fetch
  }

  if (typeof XMLHttpRequest !== 'undefined') {
    const meta = new WeakMap<XMLHttpRequest, { method: string; url: string }>()
    const originalOpen = XMLHttpRequest.prototype.open
    const originalSend = XMLHttpRequest.prototype.send
    XMLHttpRequest.prototype.open = function open(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      meta.set(this, { method, url: String(url) })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (originalOpen as any).call(this, method, url, ...rest)
    } as typeof XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.send = function send(this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
      const info = meta.get(this)
      if (info) record(info.method, info.url, bodySize(body))
      return originalSend.call(this, body ?? null)
    }
  }

  if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
    const originalBeacon = navigator.sendBeacon.bind(navigator)
    navigator.sendBeacon = ((url: string | URL, data?: BodyInit | null) => {
      record('POST', String(url), bodySize(data))
      return originalBeacon(url, data)
    }) as typeof navigator.sendBeacon
  }

  snapshot = { ...snapshot, installed: true }
  emit()
}
