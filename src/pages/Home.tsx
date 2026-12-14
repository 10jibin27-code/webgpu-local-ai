import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AdSlot from '../components/AdSlot'
import ChatPanel from '../components/ChatPanel'
import EnginePanel from '../components/EnginePanel'
import PrivacyMonitor from '../components/PrivacyMonitor'
import { diagnoseGpu, INITIAL_GPU, type GpuReport } from '../lib/gpu'
import {
  clearModelCache,
  estimateStorage,
  MODELS,
  SMOKE_MODEL,
  requestPersistentStorage,
  type LoadProgress,
  type ModelKey,
} from '../lib/models'
import {
  DEFAULT_SETTINGS,
  downloadText,
  exportConversation,
  exportFilename,
  loadState,
  newId,
  saveState,
  type ChatMessage,
  type Settings,
} from '../lib/chat'
import { PRESETS, PRESET_ORDER, type PresetId, type RuleOptions } from '../lib/presets'
import { runRules } from '../lib/rules/route'
import { currentModel, generateReply, isModelCached, loadModel, unloadModel } from '../lib/llm'

const HOW = [
  {
    step: '01',
    title: '브라우저가 GPU를 확인합니다',
    body: 'WebGPU가 있으면 GPU에서, 없으면 규칙 엔진에서 시작합니다. 설치·로그인은 없습니다.',
  },
  {
    step: '02',
    title: '모델은 원할 때 한 번만',
    body: '0.5B(내려받기 490MB)·1.5B(1.23GB) 중 고른 모델을 huggingface.co에서 받아 브라우저에 저장합니다. 가중치만 483MB·1.22GB이고, 표시 크기는 토크나이저·설정 파일을 더한 합계입니다.',
  },
  {
    step: '03',
    title: '추론과 저장은 기기 안에서',
    body: '대화는 localStorage, 모델은 Cache API. 입력을 실어 보내는 요청은 만들지 않습니다.',
  },
]

const USES = [
  { emoji: '🕶️', title: '고객 문의·상담 메모', body: '전화·주민번호·계좌를 [라벨]로 가린 뒤 어디든 붙여 넣으세요.' },
  { emoji: '📝', title: '계약서·회의록 요약', body: '숫자와 마감일, 할 일 문장을 원문에서 그대로 뽑아 줍니다.' },
  { emoji: '✉️', title: '답장 초안 다듬기', body: '"어… 그게…"를 빼고 정중한 비즈니스 메일로 정리합니다.' },
  { emoji: '🧩', title: 'SQL·코드 위험 점검', body: 'WHERE 없는 UPDATE, SELECT *, 비밀 키 하드코딩을 먼저 짚습니다.' },
  { emoji: '🗒️', title: '회의 액션 아이템', body: '결정사항·담당자·마감일을 뽑아 다음 날 바로 쓸 수 있게.' },
  { emoji: '✈️', title: '비행기 모드에서도', body: '한 번 방문하고 모델을 받아 두면, 인터넷이 끊겨도 기기 안에서 실행됩니다.' },
]

const LIMITS = [
  '0.5B·1.5B 모델은 거대 모델보다 똑똑하지 않습니다. 긴 추론·최신 정보·정확한 계산은 약합니다.',
  '규칙 모드는 정해진 형식(전화·주민번호·카드 등)만 잡습니다. 이름·얼굴·첨부파일은 직접 확인하세요.',
  'WebGPU가 없는 모바일에서는 규칙 모드만 제공합니다. WASM으로 폰에서 0.5B를 돌리면 매우 느리고 메모리가 부족할 수 있습니다.',
  '광고는 Google AdSense로 표시됩니다. 광고 요청은 대화 내용과 별개이며, 모니터에 "광고"로 따로 표시됩니다.',
]

const FAQ = [
  {
    q: '정말 서버로 아무것도 안 보내나요?',
    a: '입력·대화를 실어 보내는 요청을 만들지 않습니다. 화면의 모니터가 페이지를 연 뒤 POST/PUT/PATCH/beacon 요청을 세어 0B인지 보여 줍니다. 모델 파일은 huggingface.co에서 받기(GET)만 하고, 광고 스크립트는 Google에 광고를 요청합니다. 둘 다 대화 내용과 무관합니다.',
  },
  {
    q: 'WebGPU가 뭔가요?',
    a: '브라우저가 그래픽카드를 직접 쓰게 해 주는 웹 표준입니다. Chrome·Edge(Windows/Android), Safari 26 이상에서 동작합니다. 지원하지 않으면 규칙 엔진만 쓰거나, 데스크톱에서 CPU(WASM) 모드를 직접 켤 수 있습니다.',
  },
  {
    q: '모델을 받으면 얼마나 걸리나요?',
    a: '초경량 0.5B는 가중치 483MB에 토크나이저·설정 파일(약 7MB)을 더해 내려받기 약 490MB, 균형 1.5B는 가중치 1.22GB로 합계 약 1.23GB입니다. 화면의 진행 게이지 전체 크기도 같은 합계 기준이라 라디오에 적힌 숫자와 일치합니다. 회선에 따라 1~10분이며, 한 번 받으면 캐시에 남아 다음부터는 바로 켜집니다. 모바일 데이터에서는 Wi-Fi를 권합니다.',
  },
  {
    q: '대화 기록은 어디에 저장되나요?',
    a: '이 브라우저의 localStorage에만 최근 80개 메시지가 저장됩니다. 서버·계정과 동기화되지 않으며, [새 대화]로 지우거나 브라우저 저장소를 비우면 사라집니다.',
  },
  {
    q: '회사 기밀 문서를 넣어도 되나요?',
    a: '기술적으로는 기기 밖으로 나가지 않습니다. 다만 회사 규정·계약상 외부 AI 도구 사용이 제한될 수 있으니, 조직의 정책을 먼저 확인하세요. 이 도구는 그 판단을 대신하지 않습니다.',
  },
  {
    q: '인터넷 없이도 쓸 수 있나요?',
    a: '한 번 방문하면 앱 껍데기(HTML·JS·CSS·폰트)를 서비스 워커에 저장합니다. 모델까지 받아 두면 인터넷이 끊겨도 페이지를 열고 로컬 추론을 이어갈 수 있어요. 첫 방문과 모델 다운로드에는 인터넷이 필요하고, 오프라인에서는 광고가 표시되지 않습니다.',
  },
  {
    q: '왜 무료인가요?',
    a: '서버가 없어 비용이 거의 들지 않습니다. 운영비는 화면 하단의 광고가 일부를 부담합니다. 광고 차단기를 써도 모든 기능을 쓸 수 있습니다.',
  },
]

function modelName(key: ModelKey): string {
  if (key === 'rules') return '규칙 엔진 · 0MB'
  return `${MODELS[key].params} · ${MODELS[key].short}`
}

export default function Home() {
  const initial = useMemo(() => loadState(), [])
  // 검수용 내부 플래그 (?smoke=1). 일반 방문에는 영향이 없다.
  const smokeParams = useMemo(
    () => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search)),
    [],
  )
  const smoke = smokeParams?.get('smoke') === '1'
  const [settings, setSettings] = useState<Settings>(initial.settings ?? DEFAULT_SETTINGS)
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages)
  const [preset, setPreset] = useState<PresetId>('auto')
  const [gpu, setGpu] = useState<GpuReport>(INITIAL_GPU)
  const [loadingModel, setLoadingModel] = useState<ModelKey | null>(null)
  const [progress, setProgress] = useState<LoadProgress | null>(null)
  const [loadedKey, setLoadedKey] = useState<ModelKey | null>(null)
  const [cached, setCached] = useState<Record<string, boolean>>({})
  const [storage, setStorage] = useState<{ usageMb: number; quotaMb: number } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [engineError, setEngineError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'rules' | 'model' | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const stopRef = useRef(false)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number | null>(null)

  const showToast = useCallback((text: string) => {
    setToast(text)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  useEffect(() => {
    let alive = true
    diagnoseGpu().then((report) => {
      if (alive) setGpu(report)
    })
    estimateStorage().then((value) => {
      if (alive) setStorage(value)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    saveState(messages, settings)
  }, [messages, settings])

  const refreshCacheState = useCallback(async () => {
    const entries: Record<string, boolean> = {}
    for (const key of ['qwen05', 'qwen15'] as ModelKey[]) {
      const spec = MODELS[key]
      entries[key] = spec.hfId ? await isModelCached(spec.hfId) : false
    }
    setCached(entries)
    setStorage(await estimateStorage())
  }, [])

  useEffect(() => {
    refreshCacheState()
  }, [refreshCacheState, loadedKey, deleting])

  // 내려받는 동안 저장소 사용량은 브라우저 집계가 늦게 갱신된다. 그래도 몇 초마다 다시 물어
  // '0MB'로 멈춰 보이는 시간을 줄인다. (집계 자체가 늦으면 완료 후에 바뀐다.)
  useEffect(() => {
    if (!loadingModel) return
    let alive = true
    const id = window.setInterval(() => {
      estimateStorage().then((value) => {
        if (alive && value) setStorage(value)
      })
    }, 2000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [loadingModel])

  const ruleOptions: RuleOptions = {
    level: settings.maskLevel,
    style: settings.maskStyle,
    tone: settings.tone,
  }

  const append = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message])
  }, [])

  const runRulesReply = useCallback(
    (text: string, usePreset: PresetId) => {
      const reply = runRules(usePreset, text, ruleOptions)
      append({
        id: newId(),
        role: 'assistant',
        content: reply.content,
        engine: 'rules',
        tool: reply.tool,
        preset: usePreset,
        at: Date.now(),
      })
    },
    // ruleOptions는 settings에서 매번 새로 만들어지지만 값만 같으면 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [append, settings.maskLevel, settings.maskStyle, settings.tone],
  )

  const send = useCallback(
    async (text: string, options: { forceRules?: boolean } = {}) => {
      const clean = text.trim()
      if (!clean || busy) return
      stopRef.current = false
      const userPreset = preset
      append({
        id: newId(),
        role: 'user',
        content: clean,
        engine: 'rules',
        preset: userPreset,
        at: Date.now(),
      })

      const model = currentModel()
      const useModel = !options.forceRules && settings.model !== 'rules' && model

      if (!useModel) {
        setBusy('rules')
        await new Promise((resolve) => window.setTimeout(resolve, 120))
        runRulesReply(clean, userPreset)
        setBusy(null)
        return
      }

      const assistantId = newId()
      setBusy('model')
      append({
        id: assistantId,
        role: 'assistant',
        content: '',
        engine: 'model',
        preset: userPreset,
        at: Date.now(),
        pending: true,
      })

      const system = [
        "너는 사용자의 기기 안에서만 실행되는 한국어 개인 비서 '로컬비서'다.",
        '모든 답은 한국어로, 짧고 실행 가능하게 쓴다. 모르면 모른다고 말하고 지어내지 않는다.',
        '사용자가 붙여 넣은 개인정보를 새로 만들거나 추측하지 않는다.',
        PRESETS[userPreset].instruction,
      ].join(' ')

      const history = messages
        .filter((message) => !message.pending)
        .slice(-6)
        .map((message) => ({ role: message.role, content: message.content }))

      const payload = [
        { role: 'system' as const, content: system },
        ...history,
        { role: 'user' as const, content: clean.slice(0, 6000) },
      ]

      try {
        const answer = await generateReply(model, payload, {
          maxNewTokens: smoke ? 40 : model.device === 'wasm' ? 160 : userPreset === 'summary' ? 420 : 320,
          onToken: (_chunk, full) => {
            if (stopRef.current) return
            setMessages((prev) =>
              prev.map((message) => (message.id === assistantId ? { ...message, content: full } : message)),
            )
          },
        })
        const stopped = stopRef.current
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  content: `${answer || '(빈 답변)'}${stopped ? '\n\n_중지했습니다._' : ''}`,
                  pending: false,
                }
              : message,
          ),
        )
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error)
        setMessages((prev) => prev.filter((message) => message.id !== assistantId))
        setEngineError(`모델 실행 실패: ${detail.slice(0, 160)}`)
        const fallback = runRules(userPreset, clean, ruleOptions)
        append({
          id: newId(),
          role: 'assistant',
          content: `> ⚠ 기기에서 모델을 실행하지 못해 규칙 엔진으로 처리했습니다. (${detail.slice(0, 90)})\n\n${fallback.content}`,
          engine: 'rules',
          tool: fallback.tool,
          preset: userPreset,
          at: Date.now(),
        })
        showToast('모델 실행이 실패해 규칙 엔진으로 처리했어요')
      } finally {
        setBusy(null)
      }
    },
    [append, busy, messages, preset, runRulesReply, settings.model, showToast, smoke],
  )

  const runSample = useCallback(
    (samplePreset: PresetId) => {
      setPreset(samplePreset)
      ;(chatRef.current ?? workspaceRef.current)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      void send(PRESETS[samplePreset].sample, { forceRules: true })
    },
    [send],
  )

  const downloadModel = useCallback(
    async (key: ModelKey) => {
      const spec = MODELS[key]
      if (!spec.hfId) return
      if (!gpu.supported && gpu.mobile) {
        setEngineError('이 모바일 브라우저에는 WebGPU가 없어 모델을 실행할 수 없습니다. 규칙 모드는 그대로 쓸 수 있어요.')
        return
      }
      if (!gpu.supported && !settings.allowWasm && !settings.forceCpu) {
        setEngineError('WebGPU가 없습니다. 아래 CPU(WASM) 모드를 먼저 켜 주세요.')
        return
      }
      setEngineError(null)
      setLoadingModel(key)
      await requestPersistentStorage()

      // 검수용(내부): ?smoke=1 이면 초소형 모델로 엔진 경로만 확인한다. UI에는 노출하지 않는다.
      const smokeDevice = smokeParams?.get('smokeDevice') === 'wasm' ? 'wasm' : 'webgpu'
      const smokeDtype = smokeParams?.get('smokeDtype') === 'q8' ? 'q8' : 'q4'
      const device: 'webgpu' | 'wasm' = smoke
        ? (smokeDevice as 'webgpu' | 'wasm')
        : gpu.supported && !settings.forceCpu
          ? 'webgpu'
          : 'wasm'
      const override = smoke
        ? {
            hfId: SMOKE_MODEL.hfId,
            dtype: smokeDtype as 'q8' | 'q4f16',
            sizeMb: smokeDtype === 'q8' ? 137 : 182,
          }
        : undefined
      setProgress({
        percent: 0,
        loadedMb: 0,
        totalMb: override?.sizeMb ?? (device === 'wasm' ? spec.wasmDownloadMb : spec.downloadMb),
        file: '준비',
        phase: 'init',
      })
      try {
        await loadModel(spec, { device, onProgress: setProgress, override })
        setLoadedKey(key)
        setSettings((prev) => ({ ...prev, model: key }))
        showToast(`${spec.label}를 켰습니다. 이제 대화가 기기 안 모델로 처리돼요.`)
      } catch (firstError) {
        const message = firstError instanceof Error ? firstError.message : String(firstError)
        if (device === 'webgpu' && !gpu.mobile) {
          try {
            setProgress({
              percent: 0,
              loadedMb: 0,
              totalMb: spec.wasmDownloadMb,
              file: 'CPU로 재시도',
              phase: 'init',
            })
            await loadModel(spec, { device: 'wasm', onProgress: setProgress })
            setLoadedKey(key)
            setSettings((prev) => ({ ...prev, model: key }))
            showToast('WebGPU 실행에 실패해 CPU 모드로 켰습니다. 느릴 수 있어요.')
            return
          } catch (secondError) {
            const detail = secondError instanceof Error ? secondError.message : String(secondError)
            setEngineError(`모델을 켜지 못했습니다: ${detail.slice(0, 160)}`)
          }
        } else {
          setEngineError(`모델을 켜지 못했습니다: ${message.slice(0, 160)}`)
        }
      } finally {
        setLoadingModel(null)
        setProgress(null)
        await refreshCacheState()
      }
    },
    [gpu.mobile, gpu.supported, refreshCacheState, settings.allowWasm, settings.forceCpu, showToast],
  )

  const deleteCache = useCallback(async () => {
    setDeleting(true)
    try {
      const result = await clearModelCache()
      await unloadModel()
      setLoadedKey(null)
      setSettings((prev) => ({ ...prev, model: 'rules' }))
      showToast(`모델 캐시를 지웠습니다 (캐시 ${result.caches}개, DB ${result.dbs}개)`)
    } finally {
      setDeleting(false)
      await refreshCacheState()
    }
  }, [refreshCacheState, showToast])

  const exportChat = useCallback(
    (format: 'md' | 'txt') => {
      if (messages.length === 0) {
        showToast('내보낼 대화가 없어요')
        return
      }
      downloadText(exportFilename(format), exportConversation(messages, format), format === 'md' ? 'text/markdown' : 'text/plain')
      showToast(`${format.toUpperCase()} 파일로 저장했어요`)
    },
    [messages, showToast],
  )

  const engineLabel = loadedKey && settings.model !== 'rules' ? modelName(loadedKey) : '규칙 엔진 · 0MB'
  const gpuBadge =
    gpu.state === 'webgpu'
      ? `WebGPU · ${gpu.name}`
      : gpu.state === 'checking'
        ? 'GPU 확인 중'
        : 'WebGPU 없음 · 규칙 모드'

  return (
    <div>
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="relative mx-auto w-full max-w-[1180px] px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div className="animate-fade-up">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/[0.07] px-3 py-1.5 text-[10.5px] font-black uppercase tracking-[0.14em] text-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-dot" />
                local only · no upload
              </span>
              <span className="chip !py-1.5 !text-[10.5px]">설치·로그인 없음</span>
            </div>
            <h1 className="mt-5 text-[clamp(30px,5.2vw,52px)] font-black leading-[1.08] tracking-[-0.03em] text-cream">
              민감한 이야기는
              <br />
              <span className="text-lime">내 브라우저에서</span> 끝내세요.
            </h1>
            <p className="mt-4 max-w-[560px] text-[13.5px] leading-[1.8] text-mist sm:text-[14.5px]">
              회의록, 고객 문의, 계약 메모, SQL. 클라우드 AI에 올리기 찜찜한 글을 내 기기 안에서만
              요약하고 가립니다. 대화는 전송하지 않고, 서버 비용은 0원입니다.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={() => runSample('mask')} className="btn-lime !px-5 !py-3">
                예시로 바로 체험
                <span aria-hidden>→</span>
              </button>
              <a href="#engine" className="btn-ghost !px-5 !py-3">
                내 GPU로 AI 켜기
              </a>
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-dim">
              체험은 모델 다운로드 없이 0MB로 시작합니다. AI 모델은 원할 때만 490MB부터(가중치 483MB).
            </p>

            <dl className="mt-7 grid max-w-[520px] grid-cols-3 gap-2">
              {[
                { value: '0 MB', label: '초기 다운로드' },
                { value: '0 B', label: '입력 전송' },
                { value: '0 원', label: '서버 비용' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
                  <dt className="mono text-[17px] font-black text-lime">{stat.value}</dt>
                  <dd className="mt-0.5 text-[10px] font-semibold text-dim">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="panel relative overflow-hidden p-4 sm:p-5">
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-lime/10 blur-3xl" aria-hidden />
              <div className="flex items-center justify-between gap-2">
                <span className="label-xs">이 기기 진단</span>
                <span className="mono rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[9.5px] font-bold text-mist">
                  {gpu.mobile ? 'MOBILE' : 'DESKTOP'}
                </span>
              </div>
              <p className="mt-2 break-words text-[15px] font-black leading-snug text-cream">{gpu.name}</p>
              <p className="mt-1 text-[11px] text-dim">{gpuBadge}</p>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[11.5px] font-bold text-mist">
                    <span aria-hidden>🕶️</span> 개인정보 가리기
                  </span>
                  <span className="mono text-[10px] font-bold text-lime">0MB · 즉시</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[11.5px] font-bold text-mist">
                    <span aria-hidden>🧠</span> 로컬 AI 요약·문장
                  </span>
                  <span className="mono text-[10px] font-bold text-mist">
                    {gpu.supported ? 'WebGPU 준비됨' : '원할 때 설치'}
                  </span>
                </div>
                <PrivacyMonitor compact />
              </div>
              <p className="mt-3 text-[9.5px] leading-relaxed text-dim/80">
                GPU 메모리 총량은 웹 표준이 알려 주지 않아 표시하지 않습니다. 확인 가능한 값만 보여 줍니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── WORKSPACE ─────────────────────────────────────────── */}
      <section id="workspace" ref={workspaceRef} className="mx-auto w-full max-w-[1180px] scroll-mt-20 px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="label-xs">WORKSPACE</p>
            <h2 className="mt-1 text-[22px] font-black tracking-tight text-cream sm:text-[26px]">
              지금 여기서, 로컬로 처리하세요
            </h2>
          </div>
          <p className="text-[10.5px] text-dim">
            칩을 고르면 예시가 채워집니다 · Enter 전송 / Shift+Enter 줄바꿈
          </p>
        </div>

        <div className="grid min-w-0 gap-3 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <EnginePanel
              gpu={gpu}
              settings={settings}
              progress={progress}
              loading={loadingModel}
              cached={cached}
              storage={storage}
              deleting={deleting}
              error={engineError}
              loadedKey={loadedKey}
              onSelect={(key) => {
                setSettings((prev) => ({ ...prev, model: key }))
                if (key === 'rules') setEngineError(null)
              }}
              onDownload={downloadModel}
              onDelete={deleteCache}
              onToggleWasm={() => setSettings((prev) => ({ ...prev, allowWasm: !prev.allowWasm }))}
              onToggleCpu={() => setSettings((prev) => ({ ...prev, forceCpu: !prev.forceCpu }))}
              onRecheck={() => {
                setGpu(INITIAL_GPU)
                diagnoseGpu().then(setGpu)
              }}
            />
            <div className="hidden lg:block">
              <PrivacyMonitor />
            </div>
          </div>

          <div ref={chatRef} className="min-w-0 space-y-3">
            <ChatPanel
              messages={messages}
              preset={preset}
              settings={settings}
              busy={busy}
              engineLabel={busy === 'model' ? '기기 안 모델 · 생성 중' : engineLabel}
              onPreset={setPreset}
              onSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onSend={(text) => void send(text)}
              onStop={() => {
                stopRef.current = true
              }}
              onNew={() => {
                setMessages([])
                showToast('대화를 지웠습니다. 기록은 이 브라우저에만 있었어요.')
              }}
              onExport={exportChat}
              onRunSample={runSample}
            />
            <div className="lg:hidden">
              <PrivacyMonitor />
            </div>
          </div>
        </div>
      </section>

      {/* AD — mid */}
      <section className="mx-auto w-full max-w-[1180px] px-4 pt-8 sm:px-6">
        <AdSlot />
      </section>

      {/* ── USES ──────────────────────────────────────────────── */}
      <section id="uses" className="mx-auto w-full max-w-[1180px] scroll-mt-20 px-4 pt-14 sm:px-6">
        <p className="label-xs">WHAT IT DOES</p>
        <h2 className="mt-1 text-[22px] font-black tracking-tight sm:text-[28px]">
          클라우드에 올리기 애매한 일, 여섯 가지
        </h2>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {USES.map((use) => (
            <article key={use.title} className="panel p-4 transition hover:border-white/15">
              <span className="text-[20px]" aria-hidden>{use.emoji}</span>
              <h3 className="mt-2 text-[13.5px] font-black text-cream">{use.title}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-dim">{use.body}</p>
            </article>
          ))}
        </div>
        <AdSlot className="mt-4" />
      </section>

      {/* ── HOW ───────────────────────────────────────────────── */}
      <section id="how" className="mx-auto w-full max-w-[1180px] scroll-mt-20 px-4 pt-14 sm:px-6">
        <p className="label-xs">HOW IT WORKS</p>
        <h2 className="mt-1 text-[22px] font-black tracking-tight sm:text-[28px]">서버가 없는 구조</h2>
        <div className="mt-5 grid gap-2.5 md:grid-cols-3">
          {HOW.map((item) => (
            <article key={item.step} className="panel relative overflow-hidden p-5">
              <span className="mono absolute right-4 top-3 text-[34px] font-black leading-none text-white/[0.05]">
                {item.step}
              </span>
              <h3 className="text-[13.5px] font-black text-cream">{item.title}</h3>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-dim">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── HONEST LIMITS ─────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1180px] px-4 pt-14 sm:px-6">
        <div className="rounded-[22px] border border-amber/20 bg-amber/[0.035] p-5 sm:p-6">
          <p className="label-xs !text-amber/80">HONEST LIMITS</p>
          <h2 className="mt-1 text-[20px] font-black text-cream sm:text-[24px]">
            과장하지 않습니다. 안 되는 것도 적어 둡니다.
          </h2>
          <ul className="mt-4 grid gap-2.5 text-[11.5px] leading-relaxed text-mist sm:grid-cols-2">
            {LIMITS.map((limit) => (
              <li key={limit} className="flex gap-2">
                <span aria-hidden className="mt-[2px] text-amber">—</span>
                <span>{limit}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────── */}
      <section id="faq" className="mx-auto w-full max-w-[820px] scroll-mt-20 px-4 pt-14 sm:px-6">
        <p className="label-xs">FAQ</p>
        <h2 className="mt-1 text-[22px] font-black tracking-tight sm:text-[28px]">자주 묻는 질문</h2>
        <div className="mt-4 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {FAQ.map((item) => (
            <details key={item.q} className="group py-3.5">
              <summary className="flex items-start justify-between gap-3 text-[13px] font-bold text-cream">
                <span>{item.q}</span>
                <span className="mt-0.5 shrink-0 text-lime transition group-open:rotate-45" aria-hidden>＋</span>
              </summary>
              <p className="mt-2 pr-6 text-[11.5px] leading-[1.85] text-dim">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── FINAL CTA ─────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1180px] px-4 pt-14 sm:px-6">
        <div className="panel relative overflow-hidden px-5 py-8 text-center sm:px-8 sm:py-10">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime/50 to-transparent" aria-hidden />
          <p className="label-xs">TRY IT</p>
          <h2 className="mt-2 text-[24px] font-black leading-tight sm:text-[30px]">
            가입하지 마세요. 그냥 붙여 넣으세요.
          </h2>
          <p className="mx-auto mt-2 max-w-[460px] text-[12px] leading-relaxed text-dim">
            체험은 0MB로 즉시. 문장을 새로 쓰는 AI가 필요할 때만 엔진을 한 번 받으면 됩니다.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => runSample('mask')} className="btn-lime !px-5 !py-3">
              개인정보 가리기 체험
            </button>
            <a href="#workspace" className="btn-ghost !px-5 !py-3">작업실로 돌아가기</a>
          </div>
          <p className="mono mt-5 text-[9.5px] text-dim/70">
            {PRESET_ORDER.length} tools · {MODELS.qwen05.short}/{MODELS.qwen15.short} local models · 0 uploads
          </p>
        </div>
      </section>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-lime/30 bg-[#0d1509]/95 px-4 py-2.5 text-[11.5px] font-bold text-lime shadow-2xl backdrop-blur"
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}
