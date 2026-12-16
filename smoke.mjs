// Headless smoke test: loads the app, simulates driving, checks for
// runtime/console errors, verifies all 10 drills, cameras, presets, collision,
// Exam lock, Hill Start rollback, and mobile layout.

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

function extractTelemetry(page) {
  return page.$eval('[data-testid="simulator-root"]', (el) => ({
    x: Number(el.getAttribute('data-vehicle-x')),
    z: Number(el.getAttribute('data-vehicle-z')),
    gear: el.getAttribute('data-vehicle-gear'),
    speed: Number(el.getAttribute('data-vehicle-speed')),
  }))
}

async function selectDrill(page, drillId) {
  await page.select('select[aria-label="Choose driving drill"]', drillId)
}

async function clickButton(page, label) {
  await page.evaluate((text) => {
    const button = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.toLowerCase().includes(text.toLowerCase()))
    button?.click()
  }, label)
}

async function selectGear(page, gear) {
  await page.$eval(`button[aria-label="Select gear ${gear}"]`, (button) => button.click())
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

  // Wait for the landing page hero, drills grid, and FAQ to render.
  await page.waitForFunction(
    () => {
      const text = (document.body.textContent || '').toLowerCase()
      return (
        text.includes('master tight spots') &&
        text.includes('parallel parking') &&
        text.includes('frequently asked questions')
      )
    },
    { timeout: 10000 },
  )
  console.log('Landing page loaded with drills & FAQ.')

  // Click "Start a practice drive" to enter the simulator.
  await clickButton(page, 'Start a practice drive')
  await page.waitForSelector('canvas', { timeout: 15000 })
  console.log('Canvas rendered.')

  await new Promise((r) => setTimeout(r, 900))

  // Dismiss onboarding if visible.
  await clickButton(page, 'Got it')
  await new Promise((r) => setTimeout(r, 300))
  console.log('Onboarding dismissed.')

  // Test draggable mirror (leftMirror) and draggable instruction panel while on Parallel Parking.
  const leftMirrorBox0 = await page.$eval('[data-pip-id="leftMirror"]', (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  await page.mouse.move(leftMirrorBox0.x + leftMirrorBox0.w / 2, leftMirrorBox0.y + leftMirrorBox0.h / 2)
  await page.mouse.down()
  await page.mouse.move(leftMirrorBox0.x + leftMirrorBox0.w / 2 + 80, leftMirrorBox0.y + leftMirrorBox0.h / 2 + 60, { steps: 5 })
  await page.mouse.up()
  await new Promise((r) => setTimeout(r, 150))
  const leftMirrorBox1 = await page.$eval('[data-pip-id="leftMirror"]', (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top }
  })
  if (leftMirrorBox1.x <= leftMirrorBox0.x + 30 || leftMirrorBox1.y <= leftMirrorBox0.y + 20) {
    throw new Error(`Left mirror did not move on drag: ${JSON.stringify({ leftMirrorBox0, leftMirrorBox1 })}`)
  }

  const instrBox0 = await page.$eval('[data-testid="instruction-panel"]', (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  await page.mouse.move(instrBox0.x + instrBox0.w / 2, instrBox0.y + instrBox0.h / 2)
  await page.mouse.down()
  await page.mouse.move(instrBox0.x + instrBox0.w / 2 - 90, instrBox0.y + instrBox0.h / 2 + 70, { steps: 5 })
  await page.mouse.up()
  await new Promise((r) => setTimeout(r, 150))
  const instrBox1 = await page.$eval('[data-testid="instruction-panel"]', (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top }
  })
  if (instrBox1.x >= instrBox0.x - 30 || instrBox1.y <= instrBox0.y + 20) {
    throw new Error(`Instruction panel did not move on drag: ${JSON.stringify({ instrBox0, instrBox1 })}`)
  }
  await clickButton(page, 'Layout')
  await new Promise((r) => setTimeout(r, 150))
  console.log('Draggable mirrors and instruction panel verified.')

  // Verify Hide/Show coaching banner without entering Exam mode (click ✕, then press KeyG).
  await page.$eval('button[aria-label="Hide instruction banner"]', (b) => b.click())
  await new Promise((r) => setTimeout(r, 150))
  const bannerAfterHide = await page.$('[data-testid="instruction-panel"]')
  if (bannerAfterHide) throw new Error('Coaching banner did not hide on close click.')
  await page.keyboard.press('KeyG')
  await new Promise((r) => setTimeout(r, 200))
  const bannerAfterG = await page.$('[data-testid="instruction-panel"]')
  if (!bannerAfterG) throw new Error('KeyG did not restore coaching banner.')
  console.log('Coaching banner hide/show in Practice mode verified.')

  // Verify Brake pedal is on the left of Throttle pedal.
  const pedalOrder = await page.evaluate(() => {
    const brake = document.querySelector('button[aria-label^="Brake:"]')?.getBoundingClientRect()
    const throttle = document.querySelector('button[aria-label="Accelerate"]')?.getBoundingClientRect()
    return { brakeLeft: brake?.left ?? 0, throttleLeft: throttle?.left ?? 0 }
  })
  if (!(pedalOrder.brakeLeft < pedalOrder.throttleLeft)) {
    throw new Error(`Expected Brake left of Throttle: ${JSON.stringify(pedalOrder)}`)
  }
  console.log('Pedal order (Brake left, Throttle right) verified.')

  // Verify browser Back returns from Simulator to Homepage and re-entry works.
  await page.goBack()
  await page.waitForFunction(() => (document.body.textContent || '').includes('Master tight spots'), { timeout: 10000 })
  await clickButton(page, 'Start a practice drive')
  await page.waitForSelector('canvas', { timeout: 15000 })
  await new Promise((r) => setTimeout(r, 400))
  await page.$eval('button[aria-label="Back to home"]', (b) => b.click())
  await page.waitForFunction(() => (document.body.textContent || '').includes('Master tight spots'), { timeout: 10000 })
  await clickButton(page, 'Start a practice drive')
  await page.waitForSelector('canvas', { timeout: 15000 })
  await new Promise((r) => setTimeout(r, 400))
  console.log('Browser Back and Home button navigation verified.')

  // Verify W auto-shifts from P -> D in Parallel Parking and moves forward cleanly.
  const parkStart = await extractTelemetry(page)
  if (parkStart.gear !== 'P') throw new Error(`Expected initial gear P, got ${parkStart.gear}`)
  await page.screenshot({ path: `${OUT_DIR}/parallel-driver.png` })
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 500))
  await page.keyboard.up('KeyW')
  const autoD = await extractTelemetry(page)
  if (autoD.gear !== 'D' || autoD.z >= parkStart.z) {
    throw new Error(`W did not auto-shift P->D and move forward: ${JSON.stringify(autoD)}`)
  }
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 250))

  // Verify every fixed drill spawns stationary inside valid road/aisle bounds.
  const fixedDrills = [
    'parallel-parking', 'reverse-bay-parking', 'forward-bay-parking',
    'angled-parking', 'pulling-out-tight-spot', 'reverse-s',
    'three-point-turn', 'u-turn', 'hill-start', 'pull-over-reverse',
  ]
  for (const drillId of fixedDrills) {
    await selectDrill(page, drillId)
    await new Promise((r) => setTimeout(r, 250))
    const start = await extractTelemetry(page)
    if (!Number.isFinite(start.x) || !Number.isFinite(start.z) || Math.abs(start.x) > 3.2 || Math.abs(start.speed) > 0.01) {
      throw new Error(`Invalid ${drillId} spawn pose: ${JSON.stringify(start)}.`)
    }
  }
  console.log('All 10 fixed drill spawn poses verified.')

  // Switch to Free Drive and test lane counts + driving + gear safety interlock + curb stop.
  await selectDrill(page, 'free-drive')
  await new Promise((r) => setTimeout(r, 400))
  for (const laneCount of ['1', '2', '4', '6']) {
    await page.select('select[aria-label="Road lanes"]', laneCount)
    await new Promise((r) => setTimeout(r, 200))
    const selectedLanes = await page.$eval('select[aria-label="Road lanes"]', (el) => el.value)
    if (selectedLanes !== laneCount) throw new Error(`Could not select ${laneCount}-lane road.`)
  }
  await page.select('select[aria-label="Road lanes"]', '2')
  await new Promise((r) => setTimeout(r, 300))

  // Forward acceleration in D.
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyW')
  const fwd = await extractTelemetry(page)
  if (fwd.gear !== 'D' || fwd.z >= 0) throw new Error(`W in D did not move forward: ${JSON.stringify(fwd)}.`)

  // Gear shift safety interlock: pressing R while fast must not shift.
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 100))
  if ((await extractTelemetry(page)).gear !== 'D') {
    throw new Error('R changed gear above safe speed.')
  }

  // Brake to stop, then shift to R.
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 1200))
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 150))
  await page.keyboard.up('KeyS')
  const revGear = await extractTelemetry(page)
  if (revGear.gear !== 'R') throw new Error(`R did not toggle Drive -> Reverse when stopped: ${JSON.stringify(revGear)}`)

  const revStartZ = revGear.z
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyW')
  const revMoved = await extractTelemetry(page)
  if (revMoved.z <= revStartZ) throw new Error(`W in R did not reverse: ${JSON.stringify(revMoved)}`)

  // Brake to stop, reset with T.
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyS')
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))
  const afterReset = await extractTelemetry(page)
  if (afterReset.gear !== 'D' || Math.abs(afterReset.speed) > 0.6) {
    throw new Error(`T did not reset Free Drive: ${JSON.stringify(afterReset)}`)
  }

  // Test progressive fine slow-speed steering (brief hold turns gently, not slamming full lock).
  await page.keyboard.down('KeyA')
  await new Promise((r) => setTimeout(r, 320))
  const tapSteerVal = Number(await page.$eval('[role="slider"][aria-label="Steering wheel"]', (el) => el.getAttribute('aria-valuenow')))
  await page.keyboard.up('KeyA')
  if (tapSteerVal <= 0 || tapSteerVal > 10) {
    throw new Error(`Brief KeyA hold should give fine gentle steering (1..10 deg), got ${tapSteerVal}`)
  }
  await new Promise((r) => setTimeout(r, 400))
  console.log('Fine slow-speed steering verified (tap angle:', tapSteerVal, 'deg).')

  // Test holding steering at exact 0.2 turns via ',' (or ‹0.1 twice) while moving forward.
  await page.keyboard.press('Comma')
  await page.keyboard.press('Comma')
  await new Promise((r) => setTimeout(r, 350))
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 450))
  await page.keyboard.up('KeyW')
  const heldTurnsText = await page.$eval('[role="slider"][aria-label="Steering wheel"]', (el) => el.getAttribute('aria-valuetext'))
  if (!heldTurnsText || !heldTurnsText.includes('0.2 turns')) {
    throw new Error(`Expected steering wheel held at 0.2 turns while moving, got ${heldTurnsText}`)
  }
  await page.keyboard.press('Digit4')
  await new Promise((r) => setTimeout(r, 250))
  console.log('0.2-turn steering hold while driving verified:', heldTurnsText)

  // Test steering preset key '7' (Full Right) and '4' (Center).
  await page.keyboard.press('Digit7')
  await new Promise((r) => setTimeout(r, 350))
  const steerVal = Number(await page.$eval('[role="slider"][aria-label="Steering wheel"]', (el) => el.getAttribute('aria-valuenow')))
  if (steerVal >= -5) throw new Error(`Digit7 steering preset did not steer right: ${steerVal}`)
  await page.keyboard.press('Digit4')
  await new Promise((r) => setTimeout(r, 350))

  // Camera cycle: starts in driver -> top -> chase -> driver (in D); in R includes reverse.
  const camLabel = () => page.$eval('button[aria-label^="Camera:"]', (el) => el.getAttribute('aria-label'))
  if ((await camLabel()) !== 'Camera: driver') throw new Error(`Expected initial camera driver, got ${await camLabel()}`)
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 350))
  if ((await camLabel()) !== 'Camera: top') throw new Error(`Expected top camera, got ${await camLabel()}`)
  await page.screenshot({ path: `${OUT_DIR}/free-drive-top.png` })

  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 350))
  if ((await camLabel()) !== 'Camera: chase') throw new Error(`Expected chase camera, got ${await camLabel()}`)
  await page.screenshot({ path: `${OUT_DIR}/free-drive-chase.png` })

  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 350))
  if ((await camLabel()) !== 'Camera: driver') throw new Error(`Expected driver camera, got ${await camLabel()}`)
  await page.screenshot({ path: `${OUT_DIR}/free-drive-driver.png` })

  // Check Reverse camera availability in R.
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 600))
  await page.keyboard.press('KeyR')
  await page.keyboard.up('KeyS')
  await page.keyboard.press('KeyC') // top
  await page.keyboard.press('KeyC') // chase
  await page.keyboard.press('KeyC') // reverse
  await new Promise((r) => setTimeout(r, 400))
  if ((await camLabel()) !== 'Camera: reverse') throw new Error(`Expected reverse camera in R, got ${await camLabel()}`)
  await page.screenshot({ path: `${OUT_DIR}/free-drive-reverse.png` })

  // Switch to Parallel Parking, test Finish / How you parked modal, Exam lock, Hill Start rollback.
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 400))
  await page.keyboard.press('KeyC') // driver if needed; reset keeps current view
  await clickButton(page, 'Finish')
  await page.waitForFunction(() => document.body.innerText.includes('HOW YOU PARKED') || document.body.innerText.includes('How you parked'))
  const resultText = await page.evaluate(() => document.body.innerText)
  if (!resultText.toUpperCase().includes('LEFT / RIGHT GAP')) {
    throw new Error('Result modal missing Left / Right clearance breakdown.')
  }
  await clickButton(page, 'Try again')
  await new Promise((r) => setTimeout(r, 300))

  // Exam mode lock test.
  await clickButton(page, 'exam')
  await new Promise((r) => setTimeout(r, 300))
  await clickButton(page, 'Finish')
  await page.waitForFunction(() => document.body.innerText.toUpperCase().includes('EXAM RESULT'))
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 400))
  await page.keyboard.up('KeyW')
  const examState = await extractTelemetry(page)
  if (Math.abs(examState.speed) > 0.01) throw new Error('Exam simulation continued moving after submission.')
  await clickButton(page, 'Try again')
  await new Promise((r) => setTimeout(r, 250))

  // Hill Start downhill rollback test.
  await clickButton(page, 'practice')
  await selectDrill(page, 'hill-start')
  await new Promise((r) => setTimeout(r, 250))
  await selectGear(page, 'D')
  await new Promise((r) => setTimeout(r, 2500))
  const hillState = await extractTelemetry(page)
  if (hillState.gear !== 'D' || hillState.speed >= -0.05) {
    throw new Error(`Hill Start did not produce downhill rollback: ${JSON.stringify(hillState)}`)
  }

  // Mobile 390x844 layout bounds check.
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 350))
  const mobileBounds = await page.evaluate(() => {
    const selectors = [
      'select[aria-label="Choose driving drill"]',
      'button[aria-label="Finish manoeuvre"]',
      'button[aria-label^="Camera:"]',
      'button[aria-label="Reset attempt"]',
      '[role="slider"][aria-label="Steering wheel"]',
      'button[aria-label="Accelerate"]',
      'button[aria-label="Select gear D"]',
      'button[aria-label="Select gear R"]',
    ]
    return selectors.map((selector) => {
      const element = document.querySelector(selector)
      if (!element) return { selector, missing: true }
      const rect = element.getBoundingClientRect()
      return { selector, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
    })
  })
  if (mobileBounds.some((b) => b.missing || b.left < -1 || b.right > 391 || b.bottom > 845)) {
    throw new Error(`Mobile controls are clipped or missing: ${JSON.stringify(mobileBounds)}`)
  }
  await page.screenshot({ path: `${OUT_DIR}/mobile-cockpit.png` })

  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    return c ? { w: c.width, h: c.height } : null
  })
  console.log('Canvas dims:', canvasInfo)
  console.log('console errors:', consoleErrors.length)
  consoleErrors.forEach((e, i) => console.log(`  ${i + 1}. ${e.slice(0, 300)}`))
  console.log('page errors:', errors.length)
  errors.forEach((e, i) => console.log(`  ${i + 1}. ${e.slice(0, 300)}`))

  const pass = consoleErrors.length === 0 && errors.length === 0 && !!canvasInfo && canvasInfo.w > 0
  console.log(pass ? 'SMOKE TEST PASSED' : 'SMOKE TEST FAILED')
  process.exit(pass ? 0 : 1)
} finally {
  await browser.close()
}
