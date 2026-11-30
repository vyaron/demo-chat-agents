import { test, expect, chromium } from "@playwright/test";

const BASE = "http://localhost:5173";

test.describe("QuickChat E2E", () => {
  test("AC-1: shows at least 2 conversations on load", async ({ page }) => {
    await page.goto(BASE);
    const items = page.getByTestId("conversation-item");
    await expect(items).toHaveCount(2);
  });

  // The list filter is server-side (plan Q1): the frontend only shapes the `?q=`
  // request, renders what the server returns, and swaps empty-state copy without a
  // reload. We intercept GET /api/conversations at the documented contract
  // (case-insensitive substring on `name`) so these assert the frontend journey
  // deterministically. The Backend Agent implements the same `?q=` contract for
  // this ticket; the other e2e tests still exercise the real backend.
  const alice = {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Alice",
    avatar_url: "https://i.pravatar.cc/150?u=alice",
    last_message: "Perfect, see you then",
    last_message_at: "2026-10-26T12:00:00.000Z",
    unread_count: 0,
  }
  const bob = {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Bob",
    avatar_url: "https://i.pravatar.cc/150?u=bob",
    last_message: "Amazing finish!",
    last_message_at: "2026-10-26T11:00:00.000Z",
    unread_count: 0,
  }

  // Matches /api/conversations and /api/conversations?q=... but not /api/conversations/:id.
  const listRoute = /\/api\/conversations(\?.*)?$/

  async function stubList(page: import("@playwright/test").Page) {
    await page.route(listRoute, (route) => {
      const q = (new URL(route.request().url()).searchParams.get("q") || "").trim().toLowerCase()
      const rows = q
        ? [alice, bob].filter((c) => c.name.toLowerCase().includes(q))
        : [alice, bob]
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(rows) })
    })
  }

  test("Conversations search: typing a name narrows the list, clearing restores it", async ({ page }) => {
    await stubList(page)
    await page.goto(BASE)
    await expect(page.getByTestId("conversation-item")).toHaveCount(2)

    const search = page.getByTestId("search-input")

    // Typing a name narrows the list to the matching row only.
    await search.fill("ali")
    await expect(page.getByTestId("conversation-item")).toHaveCount(1)
    await expect(page.getByText("Alice")).toBeVisible()
    await expect(page.getByText("Bob")).toHaveCount(0)

    // Clearing the box restores the full list — no page reload throughout.
    await search.fill("")
    await expect(page.getByTestId("conversation-item")).toHaveCount(2)
  })

  test("Search clear button: the × appears with text, clears the box, and restores the full list", async ({ page }) => {
    await stubList(page)
    await page.goto(BASE)
    await expect(page.getByTestId("conversation-item")).toHaveCount(2)

    const search = page.getByTestId("search-input")
    const clear = page.getByTestId("search-clear")

    // Empty box: no clear button.
    await expect(clear).toHaveCount(0)

    // Typing a name narrows the list and reveals the × button.
    await search.fill("ali")
    await expect(page.getByTestId("conversation-item")).toHaveCount(1)
    await expect(clear).toBeVisible()

    // Clicking × empties the box, hides itself, and restores the full list — no reload.
    await clear.click()
    await expect(search).toHaveValue("")
    await expect(clear).toHaveCount(0)
    await expect(page.getByTestId("conversation-item")).toHaveCount(2)
  })

  test("Conversations search: a non-matching term shows the empty-filter state", async ({ page }) => {
    await stubList(page)
    await page.goto(BASE)
    await page.getByTestId("search-input").fill("zzzznomatch")

    await expect(page.getByText("No conversations found")).toBeVisible()
    await expect(page.getByTestId("conversation-item")).toHaveCount(0)
  })

  test("AC-2: clicking a conversation shows message history", async ({ page }) => {
    await page.goto(BASE);
    await page.getByTestId("conversation-item").first().click();
    await expect(page.getByTestId("message-list")).toBeVisible();
  });

  test("AC-2: conversation shows the light top bar and Back returns to the list", async ({ page }) => {
    await page.goto(BASE)
    await page.getByTestId("conversation-item").first().click()

    // The light "Contact Actions" bar: contact subtitle + visual call controls.
    await expect(page.getByText("tap here for contact info")).toBeVisible()
    await expect(page.getByLabel("Video call")).toBeVisible()
    await expect(page.getByLabel("Voice call")).toBeVisible()

    // Back returns to the chat list (no page reload — AC-3 path unaffected).
    await page.getByLabel("Back").click()
    await expect(page.getByTestId("conversation-item")).toHaveCount(2)
  })

  test("Contact Info: tapping the header opens the page and Back returns to the thread", async ({ page }) => {
    await page.goto(BASE)
    await page.getByTestId("conversation-item").first().click()

    // The thread's top bar exposes the contact name in the "Contact info" control.
    const infoControl = page.getByLabel("Contact info")
    const name = (await infoControl.locator("p").first().innerText()).trim()
    await infoControl.click()

    // Contact Info screen: centered title + the contact name, no message thread.
    const page2 = page.getByTestId("contact-info")
    await expect(page2).toBeVisible()
    await expect(page.getByRole("heading", { name: "Contact Info" })).toBeVisible()
    await expect(page2.getByText(name).first()).toBeVisible()
    await expect(page.getByTestId("message-list")).toHaveCount(0)

    // Back returns to the thread (no page reload).
    await page.getByLabel("Back").click()
    await expect(page.getByTestId("message-list")).toBeVisible()
  })

  test("Date separators: opening a conversation shows a date chip above the messages", async ({ page }) => {
    await page.goto(BASE)
    await page.getByTestId("conversation-item").first().click()

    // The thread groups messages under at least one centered date chip
    // ("Today" / "Yesterday" / DD/MM/YYYY) — no page reload.
    await expect(page.getByTestId("message-list")).toBeVisible()
    const separator = page.getByTestId("date-separator").first()
    await expect(separator).toBeVisible()

    // The chip sits above the first message bubble in the list.
    const firstSeparator = page.getByTestId("date-separator").first()
    const firstBubble = page.getByTestId("message-bubble").first()
    const sepBox = await firstSeparator.boundingBox()
    const bubbleBox = await firstBubble.boundingBox()
    expect(sepBox!.y).toBeLessThanOrEqual(bubbleBox!.y)
  })

  test("Scroll-to-bottom: the button appears when scrolled up and returns to the latest message", async ({ page }) => {
    await page.goto(BASE)
    await page.getByTestId("conversation-item").first().click()

    const list = page.getByTestId("message-list")
    const button = page.getByTestId("scroll-to-bottom")
    await expect(list).toBeVisible()
    await expect(page.getByTestId("message-bubble").first()).toBeVisible()

    // Make sure the thread overflows by a clear margin so "scrolled up" is real.
    const overflow = () => list.evaluate((el) => el.scrollHeight - el.clientHeight)
    for (let i = 0; i < 20 && (await overflow()) < 400; i++) {
      await page.getByTestId("message-input").fill(`scroll filler ${i} ${Date.now()}`)
      await page.getByTestId("send-button").click()
    }
    expect(await overflow()).toBeGreaterThanOrEqual(400)

    // Scroll to the top of the thread: the button appears.
    await list.evaluate((el) => { el.scrollTop = 0 })
    await expect(button).toBeVisible()

    // Clicking it smooth-scrolls to the bottom and the button hides.
    await button.click()
    await expect
      .poll(() => list.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
      .toBeLessThan(120)
    await expect(button).toHaveCount(0)
  })

  test("AC-3: sending a message adds it without page reload", async ({ page }) => {
    await page.goto(BASE);
    await page.getByTestId("conversation-item").first().click();
    await page.getByTestId("message-input").fill("Hello from Playwright!");
    await page.getByTestId("send-button").click();
    await expect(page.getByText("Hello from Playwright!")).toBeVisible();
  });

  test("AC-5: message appears in second tab via WebSocket", async () => {
    const browser = await chromium.launch();
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    await page1.goto(BASE);
    await page2.goto(BASE);

    await page1.getByTestId("conversation-item").first().click();
    await page2.getByTestId("conversation-item").first().click();

    const uniqueMsg = `ws-test-${Date.now()}`;
    await page1.getByTestId("message-input").fill(uniqueMsg);
    await page1.getByTestId("send-button").click();

    await expect(page2.getByText(uniqueMsg)).toBeVisible({ timeout: 5000 });

    await browser.close();
  });

  test.skip("AC-6: typing indicator appears in second tab", async () => {
    const browser = await chromium.launch();
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    await page1.goto(BASE);
    await page2.goto(BASE);

    await page1.getByTestId("conversation-item").first().click();
    await page2.getByTestId("conversation-item").first().click();

    await page1.getByTestId("message-input").type("typing...", { delay: 80 });
    await expect(page2.getByTestId("typing-indicator")).toBeVisible({ timeout: 3000 });

    await browser.close();
  });
});
