const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const PORT = Number(process.env.LOCALAI_PORT || 4199)
const BASE = `http://127.0.0.1:${PORT}`
const OUT = path.resolve(__dirname, '../screenshots')
fs.mkdirSync(OUT, { recursive: true })

const NODE_BIN = '/workspace/.tools/node-v22.14.0-linux-x64/bin'
const CHROME =
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
const LIB_PATH = [
  '/workspace/.local/chromelibs/usr/lib/x86_64-linux-gnu',
  '/workspace/.local/chromelibs/lib/x86_64-linux-gnu',
  '/workspace/.local/lib',
  '/workspace/.tools/chromium/sysroot_extract/usr/lib/x86_64-linux-gnu',
  '/workspace/.tools/chromium/sysroot_extract/lib/x86_64-linux-gnu',
].join(':')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForServer(url, timeout = 40000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await sleep(500)
  }
  throw new Error('preview server did not start')
}

;(async () => {
  const server = spawn(
    `${NODE_BIN}/npm`,
    ['run', 'preview', '--', '--port', String(PORT), '--host', '127.0.0.1'],
    {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, PATH: `${NODE_BIN}:${process.env.PATH}` },
      stdio: 'ignore',
    },
  )
  let browser
  try {
    await waitForServer(`${BASE}/`)
    browser = await chromium.launch({
      executablePath: CHROME,
      env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH },
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        '--enable-unsafe-webgpu',
        '--enable-features=Vulkan',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
      ],
    })
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'ko-KR',
      acceptDownloads: true,
    })
    const page = await context.newPage()
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 400))
    })
    page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 400)}`))
    page.on('requestfailed', (request) => {
      console.log('REQFAIL', request.url().slice(0, 200), request.failure()?.errorText)
    })
    page.on('response', (response) => {
      if (response.url().includes('/ort/')) console.log('ORT', response.status(), response.url().slice(0, 160))
    })

    await page.goto(`${BASE}/?smoke=1&smokeDevice=wasm&smokeDtype=q8`, { waitUntil: 'networkidle', timeout: 90000 })
    const diag = await page.evaluate(async () => {
      const adapter = await navigator.gpu?.requestAdapter?.()
      return {
        webgpu: Boolean(navigator.gpu),
        adapter: Boolean(adapter),
        f16: adapter ? adapter.features.has('shader-f16') : false,
        ram: navigator.deviceMemory ?? null,
      }
    })
    console.log('device:', diag)

    // 1) 초경량 모델 선택 + CPU 모드(검수 환경은 f16 미지원 소프트웨어 GPU)
    await page.getByRole('radio', { name: /초경량 AI/ }).click()
    await sleep(300)
    // smoke 플래그가 device를 정한다(기본 webgpu).

    const start = Date.now()
    await page.getByRole('button', { name: /받아서 켜기/ }).click()
    await page.getByText('모델 내려받는 중').waitFor({ timeout: 30000 })
    console.log('download started')

    // 진행률이 실제로 오르는지 확인
    let lastPercent = -1
    let progressShot = false
    for (let i = 0; i < 400; i += 1) {
      const panel = await page.locator('#engine').innerText()
      const match = panel.match(/(\d+)% · (\d+)MB(?: \/ (\d+)MB)?/)
      if (match) {
        const percent = Number(match[1])
        if (percent !== lastPercent && percent % 20 < 5) {
          console.log(`progress: ${match[0]} (${((Date.now() - start) / 1000).toFixed(0)}s)`)
        }
        lastPercent = percent
        if (!progressShot && percent >= 20) {
          progressShot = true
          await page.screenshot({ path: `${OUT}/desktop-10-model-progress.png` })
        }
      }
      if (panel.includes('지금 대화에 연결됨')) break
      if (await page.getByText('모델을 켜지 못했습니다').count()) {
        throw new Error(`model load failed: ${await page.getByText('모델을 켜지 못했습니다').first().innerText()}`)
      }
      await sleep(1000)
    }
    const ready = await page.getByText('지금 대화에 연결됨').isVisible()
    console.log('model ready:', ready, 'after', ((Date.now() - start) / 1000).toFixed(0), 's')
    if (!ready) {
      console.log('engine text:', (await page.locator('#engine').innerText()).replace(/\n/g, ' | '))
      throw new Error('model did not finish loading')
    }
    await page.screenshot({ path: `${OUT}/desktop-11-model-ready.png` })

    // 2) 규칙 모드가 아닌 실제 로컬 모델로 대화
    const textarea = page.getByRole('textbox', { name: '메시지 입력' })
    await textarea.fill('한 문장으로 자기소개 해 주세요.')
    const genStart = Date.now()
    try {
      // WASM 추론은 첫 토큰 전까지 메인 스레드를 오래 붙잡는다. 클릭 응답 대기는 길게 잡는다.
      await page.getByRole('button', { name: '보내기' }).click({ timeout: 60000 })
    } catch (error) {
      console.log('send click ack delayed:', String(error).slice(0, 120))
    }

    let answer = ''
    let stable = 0
    for (let i = 0; i < 150; i += 1) {
      const articles = await page.locator('article[data-mid]').all()
      if (articles.length >= 2) {
        const last = articles[articles.length - 1]
        const body = last.locator('.md-body')
        if (await body.count()) {
          const text = (await body.first().innerText()).trim()
          if (text && text.length > 4 && !text.includes('규칙 엔진')) {
            answer = text
            const pending = await page.getByText('중지', { exact: true }).count()
            stable = answer.length > 20 && pending === 0 ? stable + 1 : 0
            if (stable >= 2) break
          }
        }
      }
      await sleep(1000)
    }
    console.log('generation seconds:', ((Date.now() - genStart) / 1000).toFixed(0))
    console.log('model answer:', JSON.stringify(answer.slice(0, 400)))
    await page.screenshot({ path: `${OUT}/desktop-12-model-answer.png` })

    // 3) 대화 내보내기에 모델 답변이 들어가는지
    const downloadPromise = page.waitForEvent('download', { timeout: 15000 })
    await page.getByText('내보내기', { exact: true }).click()
    await sleep(250)
    await page.getByText('텍스트 (.txt)', { exact: true }).click()
    const download = await downloadPromise
    const txtPath = path.join(OUT, 'export-model.txt')
    await download.saveAs(txtPath)
    const exported = fs.readFileSync(txtPath, 'utf8')
    console.log('export contains answer:', answer.length > 3 ? exported.includes(answer.slice(0, 12)) : 'n/a')
    console.log('export header:', exported.split('\n').slice(0, 2).join(' / '))

    // 4) 캐시 삭제 → 규칙 모드로 복귀
    await page.locator('#engine').scrollIntoViewIfNeeded()
    await page.getByText('캐시 삭제', { exact: true }).click()
    await sleep(250)
    await page.getByText('정말 지우기', { exact: true }).click()
    await sleep(2500)
    const afterDelete = await page.locator('#engine').innerText()
    console.log('cache delete:', {
      resetToRules: afterDelete.includes('규칙 모드') && !afterDelete.includes('지금 대화에 연결됨'),
      storage: (afterDelete.match(/저장소 [^\n]+/) || [])[0] ?? null,
      modelGone: !afterDelete.includes('지금 대화에 연결됨'),
    })
    await page.screenshot({ path: `${OUT}/desktop-15-cache-deleted.png` })

    console.log('console errors:', errors.length ? errors : 'none')
    await context.close()
    if (!answer) process.exitCode = 1
  } finally {
    if (browser) await browser.close()
    server.kill()
  }
})()
