import { afterEach, expect, it, vi } from "vitest"
import { coverPath, coverResponse } from "./game-cover"

const file = "spawnkit-cover-7fa0d63ea380341f03e2.webp"
const source = `https://d-504b30af.star-catcher.spawnkit.games/${file}`
const local = `/covers/d-504b30af.star-catcher.spawnkit.games/${file}`
const ask = (path: string, init?: RequestInit) => coverResponse(new Request(`https://spawnkit.cloud${path}`, init))
const immutable = "public, max-age=31536000, immutable"

function gameHost(response: () => Response | Promise<Response>) {
  const calls = vi.fn<typeof fetch>(async () => response())
  vi.stubGlobal("fetch", calls)
  return calls
}
afterEach(() => vi.unstubAllGlobals())

it("uses this site for covers made by the hosted build and leaves other addresses alone", () => {
  expect(coverPath(source)).toBe(local)
  expect(coverPath(`https://staging.emberfall.staging.spawnkit.games/${file}`)).toBe(
    `/covers/staging.emberfall.staging.spawnkit.games/${file}`
  )
  for (const other of [
    "/examples/snake.webp",
    "https://d-b2a727d1.spawn-snake.spawnkit.games/media/cover.png",
    `https://spawnkit.games.example.com/${file}`,
    `https://example.com/spawnkit.games/${file}`,
    `http://d-504b30af.star-catcher.spawnkit.games/${file}`
  ])
    expect(coverPath(other)).toBe(other)
})

it("passes on a cover with its caching but without the game host's policies", async () => {
  const calls = gameHost(
    () =>
      new Response("cover", {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": immutable,
          ETag: '"cover"',
          "Content-Security-Policy": "sandbox",
          "Set-Cookie": "game=1"
        }
      })
  )
  const response = (await ask(local))!
  expect(calls.mock.calls[0]![0]).toBe(source)
  expect(calls.mock.calls[0]![1]).toMatchObject({ method: "GET", redirect: "manual" })
  expect(response.status).toBe(200)
  expect(await response.text()).toBe("cover")
  expect(Object.fromEntries(response.headers)).toEqual({
    "cache-control": immutable,
    "content-type": "image/webp",
    etag: '"cover"',
    "x-content-type-options": "nosniff"
  })
})

it("never fetches anything but a cover on a game's hostname", async () => {
  const calls = gameHost(() => new Response("no"))
  for (const path of [
    "/covers/",
    `/covers/example.com/${file}`,
    `/covers/spawnkit.games.example.com/${file}`,
    `/covers/user@d-504b30af.star-catcher.spawnkit.games/${file}`,
    `/covers/d-504b30af.star-catcher.spawnkit.games:8443/${file}`,
    "/covers/d-504b30af.star-catcher.spawnkit.games/index.html",
    `/covers/d-504b30af.star-catcher.spawnkit.games/media/${file}`
  ])
    expect((await ask(path))?.status).toBe(404)
  expect((await ask(local, { method: "POST" }))?.status).toBe(405)
  expect(await ask("/browse")).toBeNull()
  expect(calls).not.toHaveBeenCalled()
})

it("never stores a missing, redirected, mislabeled or unreachable cover", async () => {
  for (const [host, status] of [
    [() => new Response("Game not found", { status: 404, headers: { "Cache-Control": immutable } }), 404],
    [() => new Response(null, { status: 301, headers: { Location: "https://example.com/" } }), 404],
    [() => new Response("<script>", { headers: { "Content-Type": "text/html", "Cache-Control": immutable } }), 404],
    [() => Promise.reject(new Error("offline")), 502]
  ] as const) {
    gameHost(host)
    const response = (await ask(local))!
    expect(response.status).toBe(status)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
  }
})
