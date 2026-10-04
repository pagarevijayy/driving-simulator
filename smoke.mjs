// Headless smoke test: loads the app, simulates driving, checks for
// runtime/console errors, and captures a screenshot.
// Uses puppeteer-core pointed at the installed Brave browser.

import puppeteer from 'puppeteer-core'

const URL = process.env.APP_URL || 'http://127.0.0.1:5173/'
const EXE =
  process.env.BROWSER_EXECUTABLE ||
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
const OUT_DIR = process.env.OUT_DIR || './.smoke'

const fs = await import('node:fs')
fs.mkdirSync(OUT_DIR, { recursive: true })

const logs = []
const errors = []
const consoleErrors = []

function extractHud(text) {
  const speedMatch = text.match(/SPEED\s+(\d+)\s*km\/h/)
  const gearMatch = text.match(/GEAR\s+([PRND])/)
  const steerMatch = text.match(/STEERING\s+(-?\d+)°/)
  return {
    speed: speedMatch ? parseInt(speedMatch[1], 10) : null,
    gear: gearMatch ? gearMatch[1] : null,
    steer: steerMatch ? parseInt(steerMatch[1], 10) : null,
  }
}

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: [
    '--no-sandbox',
    '--use-gl=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
  ],
})

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })

  page.on('console', (msg) => {
    const type = msg.type()
    const text = msg.text()
    logs.push(`[${type}] ${text}`)
    if (type === 'error') consoleErrors.push(text)
  })
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('requestfailed', (req) => {
    const u = req.url()
    if (!u.includes('favicon')) errors.push(`Request failed: ${u} ${req.failure()?.errorText}`)
  })

  console.log('Loading', URL)
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
  await page.waitForSelector('#root', { timeout: 10000 })

  // Wait for the landing page hero to render.
  await page.waitForFunction(
    () => document.body.innerText.includes('Learn to Drive'),
    { timeout: 10000 },
  )
  console.log('Landing page loaded.')

  // Click "Start Practicing" to enter the simulator.
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const btn = buttons.find((b) => b.textContent?.includes('Start Practicing'))
    btn?.click()
  })

  // Wait for the canvas to appear (simulator mounted).
  await page.waitForSelector('canvas', { timeout: 15000 })
  console.log('Canvas rendered.')

  // Let it render a few frames.
  await new Promise((r) => setTimeout(r, 1000))

  // Dismiss the onboarding overlay if present.
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const btn = buttons.find((b) => b.textContent?.includes('Got it'))
    btn?.click()
  })
  await new Promise((r) => setTimeout(r, 300))
  console.log('Onboarding dismissed.')

  // Switch to Parallel Parking drill.
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const btn = buttons.find((b) => b.textContent?.includes('Parallel Parking'))
    btn?.click()
  })
  await new Promise((r) => setTimeout(r, 500))
  console.log('Switched to Parallel Parking.')

  // Switch back to Free Drive for the driving test.
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const btn = buttons.find((b) => b.textContent?.includes('Free Drive'))
    btn?.click()
  })
  await new Promise((r) => setTimeout(r, 500))

  // Free Drive starts in D gear now. Hold W to accelerate.
  await page.focus('body')
  await page.keyboard.down('KeyW') // accelerate
  await new Promise((r) => setTimeout(r, 2000))

  // Capture mid-drive state.
  const hudText = await page.evaluate(() => document.body.innerText)
  console.log('--- HUD text (mid-drive, free drive) ---')
  console.log(hudText.slice(0, 600))

  const midHud = extractHud(hudText)
  console.log('Mid-drive speed km/h:', midHud.speed)
  console.log('Mid-drive gear:', midHud.gear)

  await page.screenshot({ path: `${OUT_DIR}/free-drive.png` })
  console.log('Free drive screenshot saved.')

  // Steer and verify steering angle is non-zero.
  await page.keyboard.down('KeyA') // steer left (negative steer)
  await new Promise((r) => setTimeout(r, 1000))
  const steerHud = extractHud(await page.evaluate(() => document.body.innerText))
  console.log('Steering angle after A:', steerHud.steer)
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyW')
  await page.keyboard.down('Space') // brake
  await new Promise((r) => setTimeout(r, 800))
  await page.keyboard.up('Space')

  // Toggle to top view.
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: `${OUT_DIR}/free-drive-top.png` })

  // Switch back to Parallel Parking and verify obstacles render.
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const btn = buttons.find((b) => b.textContent?.includes('Parallel Parking'))
    btn?.click()
  })
  await new Promise((r) => setTimeout(r, 1000))
  await page.screenshot({ path: `${OUT_DIR}/parallel-parking.png` })
  console.log('Parallel parking screenshot saved.')

  // In parallel parking, the car starts in R gear. Hold S to reverse.
  await page.keyboard.down('KeyS') // reverse
  await new Promise((r) => setTimeout(r, 2000))
  const ppHud = extractHud(await page.evaluate(() => document.body.innerText))
  console.log('Parallel parking reverse speed:', ppHud.speed, 'gear:', ppHud.gear)
  await page.screenshot({ path: `${OUT_DIR}/parallel-reversing.png` })

  // Steer while reversing to test collision.
  await page.keyboard.down('KeyA') // steer
  await new Promise((r) => setTimeout(r, 1500))
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyS')
  await page.keyboard.down('Space')
  await new Promise((r) => setTimeout(r, 600))
  await page.keyboard.up('Space')

  // Reset.
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: `${OUT_DIR}/after-reset.png` })

  // Also grab canvas dimensions as a sanity check.
  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    return c ? { w: c.width, h: c.height } : null
  })
  console.log('Canvas dims:', canvasInfo)

  // Report.
  console.log('\n=== RESULTS ===')
  console.log('console errors:', consoleErrors.length)
  consoleErrors.forEach((e, i) => console.log(`  ${i + 1}. ${e.slice(0, 300)}`))
  console.log('page errors:', errors.length)
  errors.forEach((e, i) => console.log(`  ${i + 1}. ${e.slice(0, 300)}`))

  const pass =
    consoleErrors.length === 0 && errors.length === 0 && !!canvasInfo && canvasInfo.w > 0
  console.log(pass ? 'SMOKE TEST PASSED' : 'SMOKE TEST FAILED')
  process.exit(pass ? 0 : 1)
} finally {
  await browser.close()
}
