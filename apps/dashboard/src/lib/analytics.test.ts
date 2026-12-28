import { expect, it } from "vitest"
import { countsVisits, expiredCookies, trafficSource } from "./analytics"

const live = "https://spawnkit.cloud"

it("counts visits only on public pages of the live site", () => {
  for (const pathname of ["/", "/browse", "/kits/pixi", "/docs/getting-started", "/play/abc123", "/privacy"])
    expect(countsVisits({ origin: live, pathname })).toBe(true)
  for (const pathname of [
    "/dashboard",
    "/dashboard/projects/abc123",
    "/sign-in",
    "/sso-callback",
    "/session-tasks",
    "/team/invitation",
    "/cli/authorize"
  ])
    expect(countsVisits({ origin: live, pathname })).toBe(false)
  for (const origin of ["https://staging.spawnkit.cloud", "https://spawnkit.localhost"])
    expect(countsVisits({ origin, pathname: "/" })).toBe(false)
})

it("never passes on an address of ours, which can hold a token", () => {
  expect(trafficSource(`${live}/team/invitation?token=secret`, live)).toBe(live)
  expect(trafficSource("https://spawnkit.cloud.example/page", live)).toBe("https://spawnkit.cloud.example/page")
  expect(trafficSource("https://www.google.com/", live)).toBe("https://www.google.com/")
  expect(trafficSource("", live)).toBe("")
})

it("expires only Google's cookies, on the host and the domain", () => {
  expect(expiredCookies("_ga=GA1.1; __session=abc; _ga_ABC=GS2; _gallery=1", "spawnkit.cloud")).toEqual([
    "_ga=; Max-Age=0; Path=/",
    "_ga=; Max-Age=0; Path=/; Domain=spawnkit.cloud",
    "_ga_ABC=; Max-Age=0; Path=/",
    "_ga_ABC=; Max-Age=0; Path=/; Domain=spawnkit.cloud"
  ])
})
