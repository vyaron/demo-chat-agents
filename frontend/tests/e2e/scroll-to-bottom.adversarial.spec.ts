import { test, expect, type Page } from "@playwright/test"

// QA adversarial pass for plan 009 (scroll-to-bottom button).
// The list and the message history are stubbed so the thread deterministically
// overflows and these tests do not depend on seeded data.

const BASE = "http://localhost:5173"
const THRESHOLD = 120

const conversation = {
  id: "33333333-3333-3333-3333-333333333333",
  name: "Long Thread",
  avatar_url: "https://i.pravatar.cc/150?u=long",
  last_message: "message 39",
  last_message_at: "2026-11-30T09:39:00.000Z",
  unread_count: 0,
}

const history = Array.from({ length: 40 }, (_, i) => ({
  id: `qa-m${i}`,
  conversation_id: conversation.id,
  sender_id: i % 2 ? "demo-user" : "alice",
  sender_name: i % 2 ? "You" : "Alice",
  content: `message ${i}`,
  created_at: new Date(Date.UTC(2026, 10, 30, 9, i)).toISOString(),
}))

async function openLongThread(page: Page) {
  await page.route(/\/api\/conversations(\?.*)?$/, (route) =>
    route.fulfill({ json: [conversation] })
  )
  await page.route(/\/api\/conversations\/[^/]+\/messages(\?.*)?$/, (route) =>
    route.fulfill({ json: history })
  )
  await page.route(/\/api\/conversations\/[^/]+\/messages\/search.*/, (route) => {
    const q = new URL(route.request().url()).searchParams.get("q") || ""
    route.fulfill({ json: history.filter((m) => m.content.includes(q)) })
  })
  await page.goto(BASE)
  await page.getByTestId("conversation-item").first().click()
  await expect(page.getByTestId("message-bubble")).toHaveCount(40)
}

const distance = (page: Page) =>
  page.getByTestId("message-list").evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)

async function scrollListTo(page: Page, top: number) {
  await page.getByTestId("message-list").evaluate((el, t) => {
    el.scrollTop = t
    el.dispatchEvent(new Event("scroll"))
  }, top)
}

test.describe("Scroll-to-bottom — adversarial", () => {
  test("opening a long conversation lands at the latest message with the button hidden", async ({ page }) => {
    await openLongThread(page)
    await expect.poll(() => distance(page)).toBeLessThanOrEqual(THRESHOLD)
    await expect(page.getByTestId("scroll-to-bottom")).toHaveCount(0)
  })

  test("threshold edge: exactly 120px from the bottom is hidden, 121px is visible", async ({ page }) => {
    await openLongThread(page)
    const max = await page.getByTestId("message-list").evaluate((el) => el.scrollHeight - el.clientHeight)
    await scrollListTo(page, max - THRESHOLD)
    await expect(page.getByTestId("scroll-to-bottom")).toHaveCount(0)
    await scrollListTo(page, max - THRESHOLD - 1)
    await expect(page.getByTestId("scroll-to-bottom")).toBeVisible()
  })

  test("search toggled while scrolled up hides the button, and clearing search does not leave a stale one", async ({ page }) => {
    await openLongThread(page)
    await scrollListTo(page, 0)
    await expect(page.getByTestId("scroll-to-bottom")).toBeVisible()

    await page.getByTestId("search-input").fill("message 3")
    await expect(page.getByTestId("message-input")).toHaveCount(0)
    await expect(page.getByTestId("scroll-to-bottom")).toHaveCount(0)

    await page.getByTestId("search-input").fill("")
    await expect(page.getByTestId("message-input")).toBeVisible()
    await expect(page.getByTestId("message-bubble")).toHaveCount(40)
    // Whatever the list position is now, the button must agree with it.
    await expect
      .poll(async () => {
        const d = await distance(page)
        const shown = (await page.getByTestId("scroll-to-bottom").count()) > 0
        return shown === d > THRESHOLD
      })
      .toBe(true)
  })

  test("a new message arriving while scrolled up keeps the button and does not yank the user down", async ({ page }) => {
    await openLongThread(page)
    await scrollListTo(page, 0)
    await expect(page.getByTestId("scroll-to-bottom")).toBeVisible()

    // The send path appends an optimistic message: same render path as new_message.
    await page.getByTestId("message-input").fill("arrived while scrolled up")
    await page.getByTestId("send-button").click()
    await expect(page.getByTestId("message-bubble")).toHaveCount(41)

    expect(await page.getByTestId("message-list").evaluate((el) => el.scrollTop)).toBeLessThan(50)
    await expect(page.getByTestId("scroll-to-bottom")).toBeVisible()
  })

  test("sending while at the bottom keeps the user at the bottom with no button", async ({ page }) => {
    await openLongThread(page)
    await page.getByTestId("message-list").evaluate((el) => { el.scrollTop = el.scrollHeight })
    for (let i = 0; i < 4; i++) {
      await page.getByTestId("message-input").fill(`at-bottom ${i} — a slightly longer line to add height`)
      await page.getByTestId("send-button").click()
    }
    await expect(page.getByTestId("message-bubble")).toHaveCount(44)
    await expect.poll(() => distance(page)).toBeLessThanOrEqual(THRESHOLD)
    await expect(page.getByTestId("scroll-to-bottom")).toHaveCount(0)
  })

  test("rapid repeated clicks still land at the bottom and hide the button", async ({ page }) => {
    await openLongThread(page)
    await scrollListTo(page, 0)
    const button = page.getByTestId("scroll-to-bottom")
    await expect(button).toBeVisible()
    await button.click()
    await button.click({ force: true, trial: false }).catch(() => {})
    await button.click({ force: true }).catch(() => {})
    await expect.poll(() => distance(page)).toBeLessThan(THRESHOLD)
    await expect(button).toHaveCount(0)
  })

  for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    test(`layout at ${viewport.width}px: the button sits inside the list, above the input, clear of send`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await openLongThread(page)
      await scrollListTo(page, 0)
      const button = page.getByTestId("scroll-to-bottom")
      await expect(button).toBeVisible()

      const b = (await button.boundingBox())!
      const list = (await page.getByTestId("message-list").boundingBox())!
      const input = (await page.getByTestId("message-input").boundingBox())!
      const send = (await page.getByTestId("send-button").boundingBox())!

      // Round and 40px.
      expect(Math.round(b.width)).toBe(40)
      expect(Math.round(b.height)).toBe(40)
      expect(await button.evaluate((el) => getComputedStyle(el).borderRadius)).not.toBe("0px")

      // Inside the message list (and so inside the phone frame).
      expect(b.x).toBeGreaterThanOrEqual(list.x)
      expect(b.x + b.width).toBeLessThanOrEqual(list.x + list.width + 0.5)
      expect(b.y).toBeGreaterThanOrEqual(list.y)
      expect(b.y + b.height).toBeLessThanOrEqual(list.y + list.height + 0.5)
      // Inside the viewport, no horizontal overflow.
      expect(b.x + b.width).toBeLessThanOrEqual(viewport.width)

      // Above the input row and not overlapping the send button.
      expect(b.y + b.height).toBeLessThanOrEqual(input.y)
      expect(b.y + b.height).toBeLessThanOrEqual(send.y)

      // The send button stays clickable (not covered).
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid]")?.getAttribute("data-testid"),
        { x: send.x + send.width / 2, y: send.y + send.height / 2 })
      expect(hit).toBe("send-button")

      await page.screenshot({ path: `test-results/qa-scroll-button-${viewport.width}.png` })
    })
  }
})
