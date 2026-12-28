import { indexablePath, publicOrigin } from "./seo"

/** Google Analytics for the public site. Nothing loads from Google until a visitor accepts its cookies. */

/** The SpawnKit stream's ID in Google Analytics. Every page that counts visits carries it, so it isn't a secret. */
const measurementId = "G-L02YBN6LG2"

/** Google's script sends nothing and sets no cookies while this is true on the page. */
const disabled = `ga-disable-${measurementId}` as const
const storageKey = "spawn:analytics-cookies"
const choices = ["accepted", "declined"] as const
type Choice = (typeof choices)[number]

declare global {
  interface Window {
    dataLayer?: unknown[]
    [disabled]?: boolean
  }
}

/** Visits count on public pages of the live site, never on staging, the dashboard, sign-in or invitations. */
export function countsVisits({ origin, pathname }: Pick<Location, "origin" | "pathname">) {
  return origin === publicOrigin && indexablePath(pathname)
}

/** Where a visitor came from. A page of ours is cut to its origin, because its address can hold an invitation token. */
export function trafficSource(referrer: string, origin: string) {
  return referrer === origin || referrer.startsWith(`${origin}/`) ? origin : referrer
}

/** Lines that expire Google's cookies, which it sets on the site's domain. */
export function expiredCookies(cookies: string, host: string) {
  return cookies.split(";").flatMap((cookie) => {
    const name = cookie.split("=")[0]!.trim()
    return name === "_ga" || name.startsWith("_ga_")
      ? [`${name}=; Max-Age=0; Path=/`, `${name}=; Max-Age=0; Path=/; Domain=${host}`]
      : []
  })
}

let answered: Choice | undefined
const listeners = new Set<() => void>()

export function subscribeToCookieChoice(listener: () => void) {
  // The visitor may answer in another tab, or on a later page before they come back to this one.
  function followSavedChoice() {
    answered = undefined
    const choice = cookieChoice()
    if (choice === "declined" || choice === "ask") stopAnalytics()
    listener()
  }
  function onStorage({ key }: StorageEvent) {
    if (key === storageKey || key === null) followSavedChoice()
  }
  function onPageShow({ persisted }: PageTransitionEvent) {
    if (persisted) followSavedChoice()
  }
  listeners.add(listener)
  window.addEventListener("storage", onStorage)
  window.addEventListener("pageshow", onPageShow)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
    window.removeEventListener("pageshow", onPageShow)
  }
}

/** The visitor's answer: "ask" until they give one, and "off" where nothing is counted. */
export function cookieChoice(): Choice | "ask" | "off" {
  if (!countsVisits(window.location)) return "off"
  if (answered) return answered
  try {
    const saved = localStorage.getItem(storageKey)
    return choices.find((choice) => choice === saved) ?? "ask"
  } catch {
    return "ask"
  }
}

export function answerCookies(choice: Choice) {
  answered = choice
  try {
    localStorage.setItem(storageKey, choice)
  } catch {
    // Without storage the answer lasts until the visitor leaves the page.
  }
  if (choice === "declined") stopAnalytics()
  for (const listener of listeners) listener()
}

/** Loads Google Analytics and counts this page. Calling it again only lifts an earlier decline. */
export function startAnalytics() {
  const loaded = window[disabled] !== undefined
  window[disabled] = false
  if (loaded) return

  const layer = (window.dataLayer ??= [])
  // Google's script only reads commands that arrive as an `arguments` object.
  function gtag(..._command: unknown[]) {
    // oxlint-disable-next-line prefer-rest-params
    layer.push(arguments)
  }
  gtag("set", "allow_google_signals", false)
  gtag("set", "allow_ad_personalization_signals", false)
  gtag("set", "page_referrer", trafficSource(document.referrer, window.location.origin))
  gtag("js", new Date())
  gtag("config", measurementId)

  const script = document.createElement("script")
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.append(script)
}

function stopAnalytics() {
  if (window[disabled] !== undefined) window[disabled] = true
  for (const cookie of expiredCookies(document.cookie, window.location.hostname)) document.cookie = cookie
}
