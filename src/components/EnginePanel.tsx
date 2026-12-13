import { useState } from 'react'
import type { GpuReport } from '../lib/gpu'
import {
  MODELS,
  MODEL_ORDER,
  downloadSizeLabel,
  formatMb,
  type LoadProgress,
  type ModelKey,
} from '../lib/models'
import type { Settings } from '../lib/chat'

interface Props {
  gpu: GpuReport
  settings: Settings
  progress: LoadProgress | null
  loading: ModelKey | null
  cached: Record<string, boolean>
  storage: { usageMb: number; quotaMb: number } | null
  deleting: boolean
  error: string | null
  loadedKey: ModelKey | null
  onSelect: (key: ModelKey) => void
  onDownload: (key: ModelKey) => void
  onDelete: () => void
  onToggleWasm: () => void
  onToggleCpu: () => void
  onRecheck: () => void
}

function gpuLabel(gpu: GpuReport): { text: string; tone: string } {
  if (gpu.state === 'checking') return { text: 'GPU 확인 중', tone: 'text-mist' }
  if (gpu.state === 'webgpu') return { text: 'WebGPU 지원', tone: 'text-lime' }
  if (gpu.state === 'no-adapter') return { text: 'GPU 어댑터 없음', tone: 'text-amber' }
  return { text: 'WebGPU 미지원', tone: 'text-amber' }
}

export default function EnginePanel(props: Props) {
  const { gpu, settings, progress, loading, cached, storage, deleting, error, loadedKey } = props
  const [open, setOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 1024px)').matches,
  )
  const [confirmDelete, setConfirmDelete] = useState(false)
  const badge = gpuLabel(gpu)
  const cpuMode = settings.forceCpu || (!gpu.supported && (settings.allowWasm || gpu.mobile))
  // 라디오·버튼·진행 게이지 모두 '실제 내려받기 합계'로 같은 숫자를 쓴다.
  const sizeLabel = (key: ModelKey) => {
    const spec = MODELS[key]
    if (spec.key === 'rules') return spec.short
    return downloadSizeLabel(spec, cpuMode)
  }
  const loadingSpec = loading ? MODELS[loading] : null

  const selectDisabled = (key: ModelKey): { disabled: boolean; note?: string } => {
    if (key === 'rules') return { disabled: false }
    if (loading) return { disabled: key !== loading, note: '다른 모델을 받는 중' }
    if (!gpu.supported) {
      if (gpu.mobile) return { disabled: true, note: '모바일은 WebGPU가 필요해요' }
      if (!settings.allowWasm && !settings.forceCpu) return { disabled: true, note: '아래 CPU 모드를 켜면 실행할 수 있어요' }
    }
    if (gpu.supported && !gpu.supportsF16 && gpu.mobile) {
      return { disabled: true, note: '이 브라우저 GPU는 f16을 지원하지 않아요' }
    }
    if (key === 'qwen15' && (gpu.deviceMemoryGb ?? 8) < 6) {
      return { disabled: true, note: '기기 메모리가 부족할 수 있어요' }
    }
    if (gpu.deviceMemoryGb && gpu.deviceMemoryGb < 4) {
      return { disabled: false, note: '기기 메모리 4GB 미만 — 실행이 중단될 수 있어요' }
    }
    return { disabled: false }
  }

  return (
    <section className="panel overflow-hidden" aria-label="엔진 설정" id="engine">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left lg:cursor-default"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <span className="label-xs">ENGINE</span>
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${badge.tone}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-dot" />
            {badge.text}
          </span>
        </span>
        <span className="text-[11px] font-semibold text-dim lg:hidden">{open ? '접기' : '설정'}</span>
      </button>

      <div className={open ? 'block border-t border-white/[0.06]' : 'hidden lg:block lg:border-t lg:border-white/[0.06]'}>
        <div className="space-y-3 px-4 py-4">
          <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-bold text-cream">{gpu.name}</p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-dim">
                  {gpu.state === 'webgpu'
                    ? 'GPU에서 모델을 직접 실행합니다.'
                    : gpu.state === 'checking'
                      ? '브라우저에 GPU 사용 권한을 묻는 중…'
                      : '모델 실행은 CPU로만 가능합니다. 규칙 모드는 그대로 동작해요.'}
                </p>
              </div>
              <button type="button" onClick={props.onRecheck} className="btn-quiet shrink-0 !px-2">
                다시 확인
              </button>
            </div>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10.5px]">
              <div className="flex justify-between gap-2">
                <dt className="text-dim">백엔드</dt>
                <dd className="mono font-bold text-mist">{gpu.supported ? 'WebGPU' : 'WASM'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-dim">기기 RAM</dt>
                <dd className="mono font-bold text-mist">
                  {gpu.deviceMemoryGb ? `${gpu.deviceMemoryGb}GB` : '비공개'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-dim">버퍼 한도</dt>
                <dd className="mono font-bold text-mist">
                  {gpu.maxBufferGb ? `${gpu.maxBufferGb}GB` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-dim">GPU 메모리</dt>
                <dd className="font-bold text-mist" title="WebGPU 표준은 VRAM 총량을 노출하지 않습니다">
                  비공개*
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-[9.5px] leading-relaxed text-dim/80">
              * WebGPU는 그래픽 메모리 총량을 웹에 알려 주지 않습니다. 추정치를 지어내지 않습니다.
            </p>
          </div>

          <div className="space-y-1.5" role="radiogroup" aria-label="엔진 선택">
            {MODEL_ORDER.map((key) => {
              const spec = MODELS[key]
              const disabled = selectDisabled(key)
              const selected = settings.model === key
              const isLoaded = loadedKey === key
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled.disabled}
                  onClick={() => props.onSelect(key)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? 'border-lime/50 bg-lime/[0.07]'
                      : 'border-white/[0.06] bg-white/[0.015] hover:border-white/15'
                  } ${disabled.disabled ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <span
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                          selected ? 'border-lime' : 'border-white/25'
                        }`}
                      >
                        {selected ? <span className="h-1.5 w-1.5 rounded-full bg-lime" /> : null}
                      </span>
                      <span className="text-[12.5px] font-bold text-cream">{spec.label}</span>
                      <span className="mono text-[10px] text-dim">{spec.params}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      {spec.key !== 'rules' && cached[spec.key] ? (
                        <span className="rounded-full bg-teal/15 px-1.5 py-0.5 text-[9px] font-bold text-teal">
                          저장됨
                        </span>
                      ) : null}
                      <span className="mono rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-bold text-mist">
                        {sizeLabel(key)}
                      </span>
                    </span>
                  </div>
                  <p className="mt-1 pl-5 text-[10.5px] leading-relaxed text-dim">{spec.tagline}</p>
                  {disabled.note ? (
                    <p className="mt-1 pl-5 text-[10px] font-semibold text-amber/85">{disabled.note}</p>
                  ) : null}
                  {isLoaded ? (
                    <p className="mt-1 pl-5 text-[10px] font-bold text-lime">● 지금 대화에 연결됨</p>
                  ) : null}
                </button>
              )
            })}
          </div>

          {settings.model !== 'rules' && loadedKey !== settings.model && !loading ? (
            <button
              type="button"
              onClick={() => props.onDownload(settings.model)}
              disabled={selectDisabled(settings.model).disabled}
              className="btn-lime w-full"
            >
              {cached[settings.model] ? '저장된 모델 켜기' : `받아서 켜기 · ${sizeLabel(settings.model)}`}
            </button>
          ) : null}

          {gpu.supported && !gpu.mobile ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
              <input
                type="checkbox"
                checked={settings.forceCpu}
                onChange={props.onToggleCpu}
                className="mt-0.5 h-3.5 w-3.5 accent-[#c6f75a]"
              />
              <span className="text-[10.5px] leading-relaxed text-mist">
                GPU 대신 CPU로 실행 <span className="text-dim">— 그래픽 드라이버 오류·f16 미지원 GPU의 우회로. 매우 느립니다.</span>
              </span>
            </label>
          ) : null}

          {gpu.supported && !gpu.supportsF16 && !settings.forceCpu ? (
            <p className="rounded-xl border border-amber/25 bg-amber/[0.06] px-3 py-2 text-[10px] leading-relaxed text-amber/90">
              이 GPU는 shader-f16을 지원하지 않습니다.{gpu.mobile ? ' 규칙 모드를 권장합니다.' : ' 모델 실행이 실패하면 CPU 모드를 켜세요.'}
            </p>
          ) : null}

          {!gpu.supported && gpu.state !== 'checking' && !gpu.mobile ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
              <input
                type="checkbox"
                checked={settings.allowWasm}
                onChange={props.onToggleWasm}
                className="mt-0.5 h-3.5 w-3.5 accent-[#c6f75a]"
              />
              <span className="text-[10.5px] leading-relaxed text-mist">
                WebGPU 없이 CPU(WASM)로 실행 <span className="text-dim">— 매우 느립니다. 짧은 작업만 권장.</span>
              </span>
            </label>
          ) : null}

          {loading && progress ? (
            <div className="rounded-xl border border-lime/25 bg-lime/[0.05] px-3 py-3">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-lime">
                  모델 내려받는 중
                  {loadingSpec ? (
                    <span className="ml-1.5 font-normal text-dim">가중치 {formatMb(loadingSpec.sizeMb)}</span>
                  ) : null}
                </span>
                <span className="mono text-mist">
                  {progress.percent}% · {progress.loadedMb.toFixed(0)}MB
                  {progress.totalMb > 0 ? ` / ${progress.totalMb.toFixed(0)}MB` : ''}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-lime transition-[width] duration-300"
                  style={{ width: `${Math.max(2, progress.percent)}%` }}
                />
              </div>
              <p className="mt-2 text-[9.5px] leading-relaxed text-dim">
                창을 닫지 마세요. 내려받는 동안에도 규칙 도구는 계속 쓸 수 있어요.
              </p>
              <p className="mt-1.5 text-[9.5px] leading-relaxed text-dim/80">
                오른쪽 MB는 지금까지 받은 양이고, 전체({formatMb(progress.totalMb)})에는
                가중치 외 토크나이저·설정 파일(약 7MB)이 더해집니다. 같은 파일을 다시 세지 않고
                파일이 새로 확인되면 전체가 늘어나 퍼센트가 잠시 내려갈 수 있어요. 1MB =
                1,000,000바이트 기준입니다.
              </p>
            </div>
          ) : null}

          {error ? (
            <p className="rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-[10.5px] leading-relaxed text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2 text-[10px] text-dim">
            <span title="브라우저가 집계하는 이 사이트의 저장소 사용량입니다. 내려받는 동안에는 몇 초 늦게 반영됩니다.">
              저장소{' '}
              {loading ? (
                <>
                  {storage ? `${storage.usageMb}MB` : '집계 중…'}
                  {storage ? ` / ${formatMb(storage.quotaMb)}` : ''}
                  <span className="text-dim/70"> · 집계 지연</span>
                </>
              ) : (
                <>
                  {storage ? `${storage.usageMb}MB` : '—'}
                  {storage ? ` / ${formatMb(storage.quotaMb)}` : ''}
                </>
              )}
            </span>
            {confirmDelete ? (
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false)
                    props.onDelete()
                  }}
                  className="rounded-md bg-danger/15 px-2 py-1 font-bold text-danger"
                >
                  {deleting ? '지우는 중…' : '정말 지우기'}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="px-1.5 py-1 text-mist">
                  취소
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-md px-2 py-1 font-semibold text-mist hover:bg-white/[0.06] hover:text-cream"
              >
                캐시 삭제
              </button>
            )}
          </div>

          <p className="text-[9.5px] leading-relaxed text-dim/75">
            모델 파일은 huggingface.co에서 한 번만 받아 브라우저 Cache API에 저장합니다. 대화 내용은
            어디로도 보내지 않습니다. 저장소 숫자는 브라우저가 집계를 갱신할 때만 바뀌어, 내려받는
            동안에는 0MB로 멈춰 보일 수 있어요(완료 후 실제 사용량으로 바뀝니다).
          </p>
        </div>
      </div>
    </section>
  )
}
