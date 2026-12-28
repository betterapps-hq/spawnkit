import { expect, test, type Page } from "@playwright/test"

const live = "https://spawnkit.cloud"

// In development the page is hundreds of files, and each one takes a detour through the route below.
test.slow()

// Files can still be loading when a test ends. Left alone, their routes fail the test that runs next.
test.afterEach(({ context }) => context.unrouteAll({ behavior: "ignoreErrors" }))

const ready = (page: Page) =>
  expect(page.locator(".public-site")).toHaveAttribute("data-ready", "true", { timeout: 60_000 })

/** Serves the live address from the local app, and answers for Google so no test visit is counted. */
async function openLiveSite(page: Page, local: string) {
  const google: string[] = []
  await page.context().route(/https:\/\/([\w-]+\.)*(googletagmanager|google-analytics|google)\.com\//, (route) => {
    google.push(route.request().url())
    return route.fulfill({ status: 200, contentType: "text/javascript", body: "" })
  })
  await page.context().route(`${live}/**`, async (route) => {
    const { pathname, search } = new URL(route.request().url())
    await route.fulfill({ response: await route.fetch({ url: `${local}${pathname}${search}` }) })
  })
  return google
}

test("nothing loads from Google until a visitor accepts, and declining stops it", async ({ page, baseURL }) => {
  const google = await openLiveSite(page, baseURL!)
  const banner = page.getByRole("region", { name: "Can we use analytics cookies?" })
  const settings = page.getByRole("button", { name: "Cookie settings" })
  await page.goto(`${live}/privacy`)
  await ready(page)
  await expect(banner).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await banner.getByRole("button", { name: "Decline" }).click()
  await expect(banner).toBeHidden()
  await page.reload()
  await ready(page)
  await expect(banner).toBeHidden()
  expect(google).toEqual([])

  await settings.click()
  await expect(banner).toBeFocused()
  await banner.getByRole("button", { name: "Accept" }).click()
  await expect(settings).toBeFocused()
  await expect.poll(() => google.length).toBe(1)
  expect(google[0]).toContain("https://www.googletagmanager.com/gtag/js?id=G-")

  await page.context().addCookies([{ name: "_ga", value: "GA1.1.1.1", domain: ".spawnkit.cloud", path: "/" }])
  await settings.click()
  await banner.getByRole("button", { name: "Decline" }).click()
  expect((await page.context().cookies(live)).filter((cookie) => cookie.name.startsWith("_ga"))).toEqual([])
})

test("declining in one tab stops counting in the others", async ({ page, baseURL }) => {
  await openLiveSite(page, baseURL!)
  await page.addInitScript(() => {
    if (!localStorage.getItem("spawn:analytics-cookies")) localStorage.setItem("spawn:analytics-cookies", "accepted")
  })
  await page.goto(`${live}/privacy`)
  await ready(page)
  const stopped = () =>
    page.evaluate(() => Object.entries(window).find(([name]) => name.startsWith("ga-disable-"))?.[1])
  await expect.poll(stopped).toBe(false)

  const other = await page.context().newPage()
  await other.goto(`${live}/privacy`)
  await ready(other)
  await other.getByRole("button", { name: "Cookie settings" }).click()
  await other.getByRole("button", { name: "Decline" }).click()
  await expect.poll(stopped).toBe(true)
})

test("sign-in never asks or counts", async ({ page, baseURL }) => {
  const google = await openLiveSite(page, baseURL!)
  await page.addInitScript(() => localStorage.setItem("spawn:analytics-cookies", "accepted"))
  await page.goto(`${live}/sign-in`)
  await expect(page.locator("body")).toBeVisible()
  await page.waitForTimeout(1000)
  expect(google.filter((url) => url.includes("googletagmanager"))).toEqual([])
})
