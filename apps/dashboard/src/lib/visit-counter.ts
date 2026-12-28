import { publicOrigin } from "./seo"

/**
 * Cloudflare Web Analytics for the live site. Cloudflare can add its script by itself, but then the script downloads
 * before the page shows and delays the first game cover. This adds it once the page has loaded.
 */

/** Part of the Workers runtime. Declared here to keep its other globals out of browser code. */
declare const HTMLRewriter: new () => {
  on(
    selector: string,
    handlers: { element(element: { append(html: string, options: { html: boolean }): void }): void }
  ): InstanceType<typeof HTMLRewriter>
  transform(response: Response): Response
}

/** The site's ID in Cloudflare Web Analytics. Every page carries it, so it isn't a secret. */
const token = "7aa49f0872134a899e082b0919d96f3c"

/** The European Economic Area, the United Kingdom and Switzerland: the visitors Cloudflare's own EU option leaves out. */
const uncounted = new Set(
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH GB".split(" ")
)

/** Visits count on the live site only, and never when Cloudflare can't tell where the visitor is. */
export function countsVisitor(request: Request) {
  const country = (request as Request & { cf?: { country?: string } }).cf?.country
  return new URL(request.url).origin === publicOrigin && Boolean(country) && !uncounted.has(country!)
}

export function visitCounter(nonce: string) {
  const beacon = JSON.stringify({ token })
  return `<script nonce="${nonce}">addEventListener("load",()=>{const s=document.createElement("script");s.type="module";s.src="https://static.cloudflareinsights.com/beacon.min.js";s.dataset.cfBeacon='${beacon}';document.body.append(s)})</script>`
}

/** Adds the counter at the end of a page, where Cloudflare would have put it, without holding up the stream. */
export function addVisitCounter(request: Request, response: Response, nonce: string) {
  if (!countsVisitor(request)) return response
  return new HTMLRewriter()
    .on("body", { element: (body) => void body.append(visitCounter(nonce), { html: true }) })
    .transform(response)
}
