const { chromium } = require('/workspace/.tools/pw/node_modules/playwright-core')
const { spawn } = require('child_process')
const path = require('path')

const PORT = 4204
const ROOT = path.resolve(__dirname, '../public')
const OUT = path.join(ROOT, 'og-cover.png')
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

;(async () => {
  const server = spawn(
    'python3',
    ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', ROOT],
    { stdio: 'ignore' },
  )
  try {
    for (let i = 0; i < 30; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/fonts/Pretendard-Black.woff2`)
        if (res.ok) break
      } catch {
        /* retry */
      }
      await sleep(300)
    }
    // og.html은 public 밖에 있으니 잠시 복사해 서빙한다.
    const fs = require('fs')
    fs.copyFileSync(path.join(__dirname, 'og.html'), path.join(ROOT, '_og.html'))
    const browser = await chromium.launch({
      executablePath: CHROME,
      env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH },
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb'],
    })
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
    await page.goto(`http://127.0.0.1:${PORT}/_og.html`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await sleep(400)
    await page.screenshot({ path: OUT })
    const box = await page.evaluate(() => ({
      w: document.body.scrollWidth,
      h: document.body.scrollHeight,
    }))
    console.log('og image:', OUT, box)
    await browser.close()
    fs.unlinkSync(path.join(ROOT, '_og.html'))
  } finally {
    server.kill()
  }
})()
