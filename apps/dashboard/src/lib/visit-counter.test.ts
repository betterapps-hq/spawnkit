import { afterEach, expect, it, vi } from "vitest"
import { addVisitCounter, countsVisitor, visitCounter } from "./visit-counter"

const nonce = "11111111-2222-3333-4444-555555555555"
const visit = (url: string, country?: string) =>
  Object.assign(new Request(url), country === undefined ? {} : { cf: { country } })

afterEach(() => vi.unstubAllGlobals())

it("counts visits to the live site, except from the EEA, the United Kingdom and Switzerland", () => {
  for (const country of ["US", "CA", "JP", "BR"])
    expect(countsVisitor(visit("https://spawnkit.cloud/", country))).toBe(true)
  for (const country of ["DE", "FR", "IE", "NO", "IS", "LI", "GB", "CH"])
    expect(countsVisitor(visit("https://spawnkit.cloud/", country))).toBe(false)
})

it("doesn't count a visitor from an unknown place, or visits to staging and local copies", () => {
  expect(countsVisitor(visit("https://spawnkit.cloud/"))).toBe(false)
  for (const origin of [
    "https://staging.spawnkit.cloud",
    "https://preview-pr-1.spawnkit.cloud",
    "http://localhost:3000"
  ])
    expect(countsVisitor(visit(`${origin}/`, "US"))).toBe(false)
})

it("loads Cloudflare's script only after the page has loaded", () => {
  const added: { src?: string; type?: string; dataset: Record<string, string> }[] = []
  let load: (() => void) | undefined
  vi.stubGlobal("addEventListener", (event: string, listener: () => void) => {
    if (event === "load") load = listener
  })
  vi.stubGlobal("document", {
    createElement: () => ({ dataset: {} }),
    body: { append: (script: (typeof added)[number]) => added.push(script) }
  })
  const [, code] = /^<script nonce="11111111-2222-3333-4444-555555555555">(.*)<\/script>$/.exec(visitCounter(nonce))!
  // oxlint-disable-next-line no-new-func -- runs the page's inline script
  new Function(code!)()
  expect(added).toEqual([])
  load!()
  expect(added).toMatchObject([{ src: "https://static.cloudflareinsights.com/beacon.min.js", type: "module" }])
  expect(JSON.parse(added[0]!.dataset.cfBeacon!)).toEqual({ token: "7aa49f0872134a899e082b0919d96f3c" })
})

it("adds the counter to the end of the page for counted visitors only", () => {
  const append = vi.fn<(html: string, options: object) => void>()
  const counted = new Response("counted")
  vi.stubGlobal(
    "HTMLRewriter",
    class {
      on(selector: string, handlers: { element: (element: { append: typeof append }) => void }) {
        expect(selector).toBe("body")
        handlers.element({ append })
        return this
      }
      transform = () => counted
    }
  )
  const page = new Response("page")
  expect(addVisitCounter(visit("https://spawnkit.cloud/", "FR"), page, nonce)).toBe(page)
  expect(append).not.toHaveBeenCalled()
  expect(addVisitCounter(visit("https://spawnkit.cloud/", "US"), page, nonce)).toBe(counted)
  expect(append).toHaveBeenCalledExactlyOnceWith(visitCounter(nonce), { html: true })
})
