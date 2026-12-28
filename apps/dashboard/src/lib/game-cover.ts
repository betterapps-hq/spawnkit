/**
 * Covers of published games, served from this site. Every release has its own hostname, and opening a connection to it
 * makes the first cover miss the page's first frame.
 */

const path = /^\/covers\/((?:[a-z0-9-]+\.)+spawnkit\.games)\/(spawnkit-cover-[a-f0-9]{20}\.webp)$/

/** Where this site serves a cover. Anything but a cover made by the hosted build keeps its own address. */
export function coverPath(coverUrl: string) {
  const local = coverUrl.replace(/^https:\//, "/covers")
  return path.test(local) ? local : coverUrl
}

/** Passes on a cover from its release. The game host still decides whether that release may be shown. */
export async function coverResponse(request: Request): Promise<Response | null> {
  const { pathname } = new URL(request.url)
  if (!pathname.startsWith("/covers/")) return null
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  const [, hostname, file] = path.exec(pathname) ?? []
  if (!hostname) return new Response("Cover not found", { status: 404, headers })
  if (!["GET", "HEAD"].includes(request.method))
    return new Response("Method not allowed", { status: 405, headers: { ...headers, Allow: "GET, HEAD" } })
  let cover: Response
  try {
    cover = await fetch(`https://${hostname}/${file}`, {
      method: request.method,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000)
    })
  } catch {
    return new Response("Cover is unavailable", { status: 502, headers })
  }
  if (cover.status !== 200 || cover.headers.get("Content-Type") !== "image/webp") {
    await cover.body?.cancel()
    return new Response("Cover not found", { status: 404, headers })
  }
  // Only these headers: the game host's own policies are for running games.
  const copied = ["Cache-Control", "Content-Length", "ETag"].flatMap((name) => {
    const value = cover.headers.get(name)
    return value ? [[name, value] as const] : []
  })
  return new Response(cover.body, {
    headers: { ...headers, "Content-Type": "image/webp", ...Object.fromEntries(copied) }
  })
}
