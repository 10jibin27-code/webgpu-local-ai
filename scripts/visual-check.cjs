const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const PORT = Number(process.env.LOCALAI_PORT || 4196)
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

async function waitForServer(url, timeout = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await sleep(400)
  }
  throw new Error('preview server did not start')
}

async function centerClick(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await sleep(150)
  await locator.click({ timeout: 8000 })
}

async function sendCurrent(page) {
  await page.getByRole('button', { name: '보내기' }).click()
}

async function frame(page) {
  await page.evaluate(() => {
    const workspace = document.querySelector('#workspace')
    if (workspace) window.scrollTo({ top: workspace.getBoundingClientRect().top + window.scrollY - 74 })
  })
  await sleep(350)
}

async function runDesktop(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    acceptDownloads: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`))

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/desktop-01-home.png` })

  const gpu = await page.evaluate(async () => {
    const nav = navigator
    if (!('gpu' in nav)) return { webgpu: false, adapter: false }
    try {
      const adapter = await nav.gpu.requestAdapter()
      return {
        webgpu: true,
        adapter: Boolean(adapter),
        info: adapter?.info ?? null,
        maxBufferSize: adapter?.limits?.maxBufferSize ?? null,
      }
    } catch (error) {
      return { webgpu: true, adapter: false, error: String(error) }
    }
  })
  console.log('GPU diagnose:', JSON.stringify(gpu))

  const heroBadge = await page.locator('section').first().innerText()
  console.log('hero mentions WebGPU state:', /WebGPU|GPU 확인/.test(heroBadge))

  // 1) 개인정보 가리기 체험
  await centerClick(page.getByRole('button', { name: '예시로 바로 체험' }))
  await page.getByText('안전 점수').first().waitFor({ timeout: 15000 })
  await sleep(600)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-02-mask.png` })
  const maskText = await page.locator('section[aria-label="대화"]').innerText()
  console.log('mask result:', {
    hasResident: maskText.includes('[주민등록번호]'),
    hasCard: maskText.includes('[카드번호]'),
    hasPhone: maskText.includes('[휴대폰 번호]'),
    score100: /안전 점수 \d+\/100/.test(maskText),
  })

  const monitor = await page.locator('section[aria-label="네트워크 전송 모니터"]').first().innerText()
  console.log('network monitor:', monitor.replace(/\n/g, ' | '))

  // 2) 요약
  await centerClick(page.getByRole('button', { name: '요약', exact: true }).first())
  await sleep(450)
  await sendCurrent(page)
  await page.getByText('핵심 3~6줄').first().waitFor({ timeout: 15000 })
  await sleep(500)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-03-summary.png` })

  // 3) 답장 다듬기
  await centerClick(page.getByRole('button', { name: '답장 다듬기' }).first())
  await sleep(400)
  await sendCurrent(page)
  await page.getByText('제목 후보').first().waitFor({ timeout: 15000 })
  await sleep(500)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-04-email.png` })

  // 4) SQL 점검
  await centerClick(page.getByRole('button', { name: 'SQL·코드' }).first())
  await sleep(400)
  await sendCurrent(page)
  await page.getByText('SQL 점검 결과').first().waitFor({ timeout: 15000 })
  await sleep(500)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-05-sql.png` })

  // 5) 회의록
  await centerClick(page.getByRole('button', { name: '회의록', exact: true }).first())
  await sleep(400)
  await sendCurrent(page)
  await page.getByText('액션 아이템').first().waitFor({ timeout: 15000 })
  await sleep(500)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-06-meeting.png` })

  // 6) 내보내기
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 })
  await centerClick(page.getByText('내보내기', { exact: true }).first())
  await sleep(300)
  await centerClick(page.getByText('Markdown (.md)', { exact: true }))
  const download = await downloadPromise
  const exportPath = path.join(OUT, 'export-sample.md')
  await download.saveAs(exportPath)
  const exported = fs.readFileSync(exportPath, 'utf8')
  console.log('export:', {
    filename: download.suggestedFilename(),
    bytes: exported.length,
    hasHeader: exported.includes('# 로컬비서 대화 기록'),
    hasMessages: exported.includes('## 나'),
  })

  // 7) 새 대화
  await centerClick(page.getByText('새 대화', { exact: true }))
  await sleep(250)
  await centerClick(page.getByText('지우기', { exact: true }))
  await sleep(400)
  const empty = await page.getByText('붙여 넣는 순간,').isVisible()
  console.log('new chat cleared:', empty)
  await frame(page)
  await page.screenshot({ path: `${OUT}/desktop-07-empty.png` })
  await page.evaluate(() => document.querySelectorAll('details[open]').forEach((d) => d.removeAttribute('open')))

  // 8) 엔진 패널 확대
  await page.locator('#engine').scrollIntoViewIfNeeded()
  await sleep(400)
  await page.screenshot({ path: `${OUT}/desktop-08-engine.png` })
  const engineText = await page.locator('#engine').innerText()
  console.log('engine panel:', engineText.replace(/\n/g, ' | ').slice(0, 420))

  // 9) 소개 섹션들
  await sleep(2800) // 토스트가 사라질 때까지
  for (const [name, selector] of [
    ['uses', '#uses'],
    ['how', '#how'],
    ['faq', '#faq'],
  ]) {
    await page.evaluate((sel) => {
      const el = document.querySelector(sel)
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 74 })
    }, selector)
    await sleep(450)
    if (name === 'faq') {
      await page.locator('#faq details').first().locator('summary').click()
      await sleep(300)
    }
    await page.screenshot({ path: `${OUT}/desktop-13-${name}.png` })
  }
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.addStyleTag({ content: 'header{position:relative !important}' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await sleep(800)
  await page.screenshot({ path: `${OUT}/desktop-14-full.png`, fullPage: true, animations: 'disabled' })

  // 10) 정책 페이지
  for (const [name, slug] of [
    ['privacy', '/privacy'],
    ['about', '/about'],
    ['terms', '/terms'],
  ]) {
    await page.goto(`${BASE}${slug}`, { waitUntil: 'networkidle' })
    await page.screenshot({ path: `${OUT}/desktop-09-${name}.png` })
  }

  console.log('desktop console errors:', errors.length ? errors : 'none')
  await context.close()
  return errors
}

async function runOffline(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' })
  const page = await context.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
  })
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.ready, null, { timeout: 20000 })
  await sleep(1800)
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    let count = 0
    for (const name of names) {
      if (!name.startsWith('localbiseo-')) continue
      const cache = await caches.open(name)
      count += (await cache.keys()).length
    }
    return { names, count }
  })
  console.log('service worker cache:', cached)
  await context.setOffline(true)
  let offlineOk = false
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 })
    offlineOk = await page.getByRole('heading', { level: 1 }).first().isVisible()
    await page.screenshot({ path: `${OUT}/desktop-17-offline.png` })
  } catch (error) {
    console.log('offline reload failed:', String(error).slice(0, 160))
  }
  await context.setOffline(false)
  console.log('offline reload served app:', offlineOk)
  await context.close()
  return errors
}

async function runMobile(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    acceptDownloads: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`))

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${OUT}/mobile-01-home.png` })
  await page.addStyleTag({ content: 'header{position:relative !important}' })
  await sleep(1200)
  console.log('h1 count:', await page.locator('h1').count())

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  console.log('mobile width:', overflow)

  await page.locator('#workspace').scrollIntoViewIfNeeded()
  await sleep(500)
  await page.screenshot({ path: `${OUT}/mobile-03-workspace.png` })

  // 엔진 접기/펼치기
  await centerClick(page.locator('#engine button[aria-expanded]').first())
  await sleep(500)
  await page.screenshot({ path: `${OUT}/mobile-04-engine.png` })
  await centerClick(page.locator('#engine button[aria-expanded]').first())
  await sleep(300)

  await centerClick(page.getByRole('button', { name: '예시로 바로 체험' }).first())
  await page.getByText('안전 점수').first().waitFor({ timeout: 15000 })
  await sleep(700)
  await page.screenshot({ path: `${OUT}/mobile-05-mask.png` })

  console.log('mobile console errors:', errors.length ? errors : 'none')
  await context.close()
  return errors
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
  try {
    await waitForServer(`${BASE}/`)
    const browser = await chromium.launch({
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
    const desktopErrors = await runDesktop(browser)
    const offlineErrors = await runOffline(browser)
    const mobileErrors = await runMobile(browser)
    await browser.close()
    const total = desktopErrors.length + offlineErrors.length + mobileErrors.length
    console.log(`TOTAL console errors: ${total}`)
    if (total) process.exitCode = 1
  } finally {
    server.kill()
  }
})()
