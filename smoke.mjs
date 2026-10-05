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

async function selectDrill(page, drillId) {
  await page.select('select[aria-label="Choose driving drill"]', drillId)
}

async function clickButton(page, label) {
  await page.evaluate((text) => {
    const button = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.includes(text))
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

  // Every fixed drill must reset to a stationary pose fully inside the road.
  // This catches regressions where a scenario is authored in a different
  // coordinate convention or starts with its body beyond a curb.
  const fixedDrills = [
    'parallel-parking', 'reverse-bay-parking', 'forward-bay-parking',
    'angled-parking', 'reverse-s', 'three-point-turn', 'u-turn',
    'hill-start', 'pull-over-reverse',
  ]
  for (const drillId of fixedDrills) {
    await selectDrill(page, drillId)
    await new Promise((r) => setTimeout(r, 350))
    const start = await page.$eval('[data-testid="simulator-root"]', (element) => ({
      x: Number(element.getAttribute('data-vehicle-x')),
      z: Number(element.getAttribute('data-vehicle-z')),
      speed: Number(element.getAttribute('data-vehicle-speed')),
    }))
    if (!Number.isFinite(start.x) || !Number.isFinite(start.z) || Math.abs(start.x) > 2.6 || Math.abs(start.speed) > 0.01) {
      throw new Error(`Invalid ${drillId} spawn pose: ${JSON.stringify(start)}.`)
    }
  }
  console.log('All fixed drill spawn poses are inside the road and stationary.')

  // Switch to Parallel Parking drill.
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 500))
  console.log('Switched to Parallel Parking.')

  // Switch back to Free Drive for the driving test.
  await selectDrill(page, 'free-drive')
  await new Promise((r) => setTimeout(r, 500))
  for (const laneCount of ['1', '2', '4', '6']) {
    await page.select('select[aria-label="Road lanes"]', laneCount)
    await new Promise((r) => setTimeout(r, 250))
    const selectedLanes = await page.$eval('select[aria-label="Road lanes"]', (element) => element.value)
    if (selectedLanes !== laneCount) throw new Error(`Could not select ${laneCount}-lane road.`)
  }
  await page.select('select[aria-label="Road lanes"]', '2')
  await new Promise((r) => setTimeout(r, 350))

  // W accelerates in the selected gear; WASD steering/braking keys never shift.
  await page.keyboard.down('KeyD')
  await new Promise((r) => setTimeout(r, 150))
  await page.keyboard.up('KeyD')
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyW')
  const forwardState = await page.$eval('[data-testid="simulator-root"]', (element) => ({
    gear: element.getAttribute('data-vehicle-gear'),
    z: Number(element.getAttribute('data-vehicle-z')),
  }))
  if (forwardState.gear !== 'D' || forwardState.z >= 0) throw new Error(`W in D did not move forward: ${JSON.stringify(forwardState)}.`)
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 150))
  const movingShift = await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-gear'))
  if (movingShift !== 'D') throw new Error('R changed gear above the safe shift speed.')
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyS')
  await new Promise((r) => setTimeout(r, 250))
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 150))
  const reverseGearHud = extractHud(await page.evaluate(() => document.body.innerText))
  if (reverseGearHud.gear !== 'R') throw new Error('R did not toggle Drive to Reverse at safe speed.')
  const reverseStartZ = Number(await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-z')))
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyW')
  const reverseState = await page.$eval('[data-testid="simulator-root"]', (element) => ({
    gear: element.getAttribute('data-vehicle-gear'),
    z: Number(element.getAttribute('data-vehicle-z')),
  }))
  if (reverseState.gear !== 'R' || reverseState.z <= reverseStartZ) throw new Error(`W in R did not move backward: ${JSON.stringify(reverseState)}.`)
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 150))
  if (await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-gear')) !== 'R') {
    throw new Error('R changed gear above the safe shift speed while reversing.')
  }
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyS')
  await new Promise((r) => setTimeout(r, 250))
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 150))
  const driveAgainHud = extractHud(await page.evaluate(() => document.body.innerText))
  if (driveAgainHud.gear !== 'D') throw new Error('R did not toggle Reverse to Drive at safe speed.')
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 500))
  const resetKeyHud = extractHud(await page.evaluate(() => document.body.innerText))
  if (resetKeyHud.gear !== 'D' || resetKeyHud.speed !== 0) throw new Error('T did not reset Free Drive.')

  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyD')
  await new Promise((r) => setTimeout(r, 550))
  await page.keyboard.up('KeyD')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyW')
  await new Promise((r) => setTimeout(r, 250))
  const laneChangeHud = await page.evaluate(() => document.body.innerText)
  const laneChangeContacts = Number(laneChangeHud.match(/contacts\s*(?:·\s*)?(\d+)/i)?.[1] ?? 0)
  const laneChangeX = Number(await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-x')))
  const laneChangeGear = await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-gear'))
  if (laneChangeContacts !== 0 || Math.abs(laneChangeX) <= 0.05 || laneChangeGear !== 'D') {
    throw new Error(`Painted centerline crossing or steering key changed gear: x=${laneChangeX}, gear=${laneChangeGear}, contacts=${laneChangeContacts}.`)
  }
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))

  // Travel several streamed tiles to catch finite world edges or tile seams.
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 20000))
  await page.keyboard.up('KeyW')
  await new Promise((r) => setTimeout(r, 250))
  const longDriveText = await page.evaluate(() => document.body.innerText)
  const longDriveZ = Number(await page.$eval('[data-testid="simulator-root"]', (element) => element.getAttribute('data-vehicle-z')))
  const longDriveContacts = Number(longDriveText.match(/contacts\s*(?:·\s*)?(\d+)/i)?.[1] ?? 0)
  // Rendering quality can reduce wall-clock simulation distance on slower
  // SwiftShader runs; crossing two streamed tiles is sufficient for this
  // boundary assertion while contacts must remain zero.
  if (longDriveZ > -180 || longDriveContacts !== 0) {
    throw new Error(`Long drive hit a boundary or obstacle: z=${longDriveZ}, contacts=${longDriveContacts}.`)
  }
  await page.screenshot({ path: `${OUT_DIR}/long-drive.png` })
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))

  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyA')
  // Steering now ramps progressively, so allow enough time to reach the
  // road edge before asserting collision response.
  await new Promise((r) => setTimeout(r, 20000))
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyW')
  await new Promise((r) => setTimeout(r, 250))
  const freeDriveContactHud = await page.evaluate(() => document.body.innerText)
  const freeDriveContacts = Number(freeDriveContactHud.match(/contacts\s*(?:·\s*)?(\d+)/i)?.[1] ?? 0)
  const freeDriveSpeed = extractHud(freeDriveContactHud).speed
  if (freeDriveContacts < 1 || freeDriveSpeed !== 0) {
    throw new Error(`Free Drive environment collision failed: contacts=${freeDriveContacts}, speed=${freeDriveSpeed}.`)
  }
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))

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

  // Capture normal Driver, Top and Chase views and inspect dynamic guides.
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))
  // New sessions start in Top view. Cycle through Chase and Driver back to
  // Top so this assertion remains explicit and deterministic.
  await page.keyboard.press('KeyC')
  await page.keyboard.press('KeyC')
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 800))
  const topViewText = await page.evaluate(() => document.body.innerText)
  if (!topViewText.includes('📷 Top')) throw new Error('Camera cycle did not enter Top view.')
  await page.screenshot({ path: `${OUT_DIR}/free-drive-top.png` })
  await page.keyboard.down('KeyA')
  await new Promise((r) => setTimeout(r, 600))
  if ((extractHud(await page.evaluate(() => document.body.innerText)).steer ?? 0) <= 0) {
    throw new Error('Steering input did not update the state used by the parking path.')
  }
  await page.screenshot({ path: `${OUT_DIR}/free-drive-top-steered.png` })
  await page.keyboard.up('KeyA')
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 800))
  const chaseViewText = await page.evaluate(() => document.body.innerText)
  if (!chaseViewText.includes('📷 Chase')) throw new Error('Camera cycle did not enter Chase view.')
  await page.screenshot({ path: `${OUT_DIR}/free-drive-chase.png` })
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 500))
  if (!(await page.evaluate(() => document.body.innerText)).includes('📷 Driver')) throw new Error('Camera cycle did not return to Driver view.')

  // Reverse camera is available only while Reverse is selected.
  await page.keyboard.press('KeyR')
  await page.keyboard.press('KeyC')
  await page.keyboard.press('KeyC')
  await page.keyboard.press('KeyC')
  await new Promise((r) => setTimeout(r, 800))
  const reverseViewText = await page.evaluate(() => document.body.innerText)
  if (!reverseViewText.includes('📷 Reverse')) throw new Error('Reverse camera was not available while reversing.')
  await page.screenshot({ path: `${OUT_DIR}/free-drive-reverse-camera.png` })
  await page.keyboard.down('KeyA')
  await new Promise((r) => setTimeout(r, 600))
  if ((extractHud(await page.evaluate(() => document.body.innerText)).steer ?? 0) <= 0) {
    throw new Error('Reverse steering did not update the canonical steering state.')
  }
  await page.screenshot({ path: `${OUT_DIR}/free-drive-reverse-steered.png` })
  await page.keyboard.up('KeyA')
  await page.keyboard.press('KeyR')
  await new Promise((r) => setTimeout(r, 250))
  await new Promise((r) => setTimeout(r, 800))
  const driverViewText = await page.evaluate(() => document.body.innerText)
  if (!driverViewText.includes('📷 Driver')) throw new Error('Camera cycle did not return to Driver view.')
  await page.screenshot({ path: `${OUT_DIR}/free-drive-driver.png` })

  // Switch back to Parallel Parking and verify obstacles render.
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 1000))
  await page.screenshot({ path: `${OUT_DIR}/parallel-parking.png` })
  console.log('Parallel parking screenshot saved.')

  const drillIds = [
    'free-drive', 'parallel-parking', 'reverse-bay-parking',
    'forward-bay-parking', 'angled-parking', 'reverse-s',
    'three-point-turn', 'u-turn', 'hill-start', 'pull-over-reverse',
  ]
  for (const drillId of drillIds) {
    await selectDrill(page, drillId)
    const selected = await page.$eval('select[aria-label="Choose driving drill"]', (el) => el.value)
    if (selected !== drillId) throw new Error(`Could not select drill ${drillId}.`)
  }
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 250))

  // In parallel parking, the car starts in R gear. W accelerates backward.
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 2000))
  await page.keyboard.up('KeyW')
  await new Promise((r) => setTimeout(r, 250))
  const ppText = await page.evaluate(() => document.body.innerText)
  const ppHud = extractHud(ppText)
  console.log('Parallel parking reverse speed:', ppHud.speed, 'gear:', ppHud.gear)
  if (ppHud.gear !== 'R') throw new Error('Parallel Parking did not start in Reverse.')
  if (Number(ppText.match(/contacts\s*(?:·\s*)?(\d+)/i)?.[1] ?? 0) !== 0) {
    throw new Error('Straight reverse approach into the parking space was blocked by unexpected geometry.')
  }
  await page.screenshot({ path: `${OUT_DIR}/parallel-reversing.png` })

  // Steer while reversing to test collision.
  await page.keyboard.down('KeyA') // steer
  await new Promise((r) => setTimeout(r, 1500))
  await page.keyboard.up('KeyA')
  await page.keyboard.down('Space')
  await new Promise((r) => setTimeout(r, 600))
  await page.keyboard.up('Space')

  await clickButton(page, 'Finish')
  await page.waitForFunction(() => document.body.innerText.includes('PRACTICE RESULT'))
  const resultText = await page.evaluate(() => document.body.innerText)
  if (!resultText.includes('CONTACTS') || !resultText.includes('CLOSEST CURB')) {
    throw new Error('Submitted result is missing live simulation measurements.')
  }
  const historyCount = await page.evaluate(() => {
    const attempts = JSON.parse(localStorage.getItem('practice-parking-attempts-v1') || '[]')
    return attempts.length
  })
  if (historyCount < 1) throw new Error('Submitted attempt was not saved.')
  await clickButton(page, 'Retry')
  await new Promise((r) => setTimeout(r, 300))

  await selectDrill(page, 'reverse-bay-parking')
  await new Promise((r) => setTimeout(r, 150))
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 300))
  await page.keyboard.down('KeyD')
  await new Promise((r) => setTimeout(r, 600))
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 5800))
  await page.keyboard.up('KeyW')
  await page.keyboard.up('KeyD')
  await new Promise((r) => setTimeout(r, 250))
  const contactHud = await page.evaluate(() => document.body.innerText)
  const contacts = Number(contactHud.match(/contacts\s*(?:·\s*)?(\d+)/i)?.[1] ?? 0)
  const stoppedSpeed = extractHud(contactHud).speed
  if (contacts < 1 || stoppedSpeed !== 0) {
    throw new Error(`Collision response failed: contacts=${contacts}, speed=${stoppedSpeed}, state=${contactHud.match(/SPEED[\s\S]{0,160}/)?.[0]}.`)
  }

  await clickButton(page, 'exam')
  await new Promise((r) => setTimeout(r, 350))
  await clickButton(page, 'Finish')
  await page.waitForFunction(() => document.body.innerText.includes('EXAM RESULT'))
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 500))
  await page.keyboard.up('KeyS')
  const examHud = extractHud(await page.evaluate(() => document.body.innerText))
  if (examHud.speed !== 0) throw new Error('Exam simulation continued moving after submission.')
  await clickButton(page, 'Retry')
  await new Promise((r) => setTimeout(r, 300))

  await clickButton(page, 'practice')
  await selectDrill(page, 'hill-start')
  await selectGear(page, 'D')
  await new Promise((r) => setTimeout(r, 3500))
  const hillText = await page.evaluate(() => document.body.innerText)
  const hillHud = extractHud(hillText)
  if (hillHud.gear !== 'D' || hillHud.speed === 0) {
    throw new Error(`Hill Start did not produce downhill rollback: ${hillText.match(/SPEED[\s\S]{0,100}/)?.[0]}.`)
  }

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
  await selectDrill(page, 'parallel-parking')
  await new Promise((r) => setTimeout(r, 350))
  const mobileBounds = await page.evaluate(() => {
    const selectors = [
      'button[aria-label="Back to home"]',
      'select[aria-label="Choose driving drill"]',
      'button[aria-label="Finish manoeuvre"]',
      'button[aria-label^="Camera:"]',
      'button[aria-label="Reset attempt"]',
      '[role="slider"][aria-label="Steering wheel"]',
      'button[aria-label="Accelerate"]',
      'button[aria-label="Brake"]',
      'button[aria-label="Select gear D"]',
      'button[aria-label="Select gear R"]',
    ]
    return selectors.map((selector) => {
      const element = document.querySelector(selector)
      if (!element) return { selector, missing: true }
      const rect = element.getBoundingClientRect()
      return { selector, right: rect.right, bottom: rect.bottom }
    })
  })
  if (mobileBounds.some((bounds) => bounds.missing || bounds.right > 391 || bounds.bottom > 845)) {
    throw new Error(`Mobile controls are clipped: ${JSON.stringify(mobileBounds)}`)
  }
  const steeringWheelRect = await page.$eval('[role="slider"][aria-label="Steering wheel"]', (element) => {
    const rect = element.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })
  await page.mouse.move(steeringWheelRect.x, steeringWheelRect.y)
  await page.mouse.down()
  await page.mouse.move(steeringWheelRect.x + 45, steeringWheelRect.y, { steps: 5 })
  await new Promise((r) => setTimeout(r, 350))
  const draggedSteering = Number(await page.$eval('[role="slider"][aria-label="Steering wheel"]', (element) => element.getAttribute('aria-valuenow')))
  await page.mouse.up()
  if (draggedSteering <= 0) throw new Error(`Steering wheel drag did not produce a positive steering angle: ${draggedSteering}`)
  await page.keyboard.press('KeyT')
  await new Promise((r) => setTimeout(r, 350))
  const mobileDrill = await page.$eval('select[aria-label="Choose driving drill"]', (element) => element.value)
  if (mobileDrill !== 'parallel-parking') throw new Error(`Mobile drill selection was ${mobileDrill}.`)
  await selectGear(page, 'D')
  await new Promise((r) => setTimeout(r, 150))
  const mobileDriveState = await page.$eval('[data-testid="simulator-root"]', (element) => ({
    gear: element.getAttribute('data-vehicle-gear'),
    speed: element.getAttribute('data-vehicle-speed'),
    pressed: document.querySelector('button[aria-label="Select gear D"]')?.getAttribute('aria-pressed'),
  }))
  if (mobileDriveState.gear !== 'D') {
    throw new Error(`Touch gear selector did not select Drive: ${JSON.stringify(mobileDriveState)}.`)
  }
  await selectGear(page, 'R')
  await new Promise((r) => setTimeout(r, 150))
  const mobileReverseState = await page.$eval('[data-testid="simulator-root"]', (element) => ({
    gear: element.getAttribute('data-vehicle-gear'),
    speed: element.getAttribute('data-vehicle-speed'),
  }))
  if (mobileReverseState.gear !== 'R') {
    throw new Error(`Touch gear selector did not select Reverse: ${JSON.stringify(mobileReverseState)}.`)
  }
  const reverseBounds = await page.$eval('button[aria-label="Accelerate"]', (element) => {
    const rect = element.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })
  await page.mouse.move(reverseBounds.x, reverseBounds.y)
  await page.mouse.down()
  await new Promise((r) => setTimeout(r, 1200))
  await page.mouse.up()
  await new Promise((r) => setTimeout(r, 250))
  const touchSpeed = Number((await page.evaluate(() => document.body.innerText)).match(/(\d+) km\/h ·/)?.[1] ?? 0)
  if (touchSpeed <= 0) throw new Error('Touch accelerator did not move the vehicle in the selected gear.')
  await page.screenshot({ path: `${OUT_DIR}/mobile-parking.png` })

  // Reset.
  await page.keyboard.press('KeyT')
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
