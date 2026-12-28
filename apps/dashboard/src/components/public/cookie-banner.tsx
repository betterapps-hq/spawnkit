import { Cookie } from "lucide-react"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { answerCookies, cookieChoice, startAnalytics, subscribeToCookieChoice } from "@/lib/analytics"
import { Button } from "../ui/button"
import "./cookie-banner.css"

/** Asks before Google Analytics sets cookies. "Cookie settings" in the footer opens it again to change the answer. */
export function CookieBanner({ reopened, onClose }: { reopened: boolean; onClose: () => void }) {
  const choice = useSyncExternalStore(subscribeToCookieChoice, cookieChoice, () => "off" as const)
  const banner = useRef<HTMLElement>(null)
  useEffect(() => {
    if (choice === "accepted") startAnalytics()
  }, [choice])
  useEffect(() => {
    if (reopened) banner.current?.focus()
  }, [reopened])
  if (choice !== "ask" && !reopened) return null
  function answer(next: "accepted" | "declined") {
    answerCookies(next)
    onClose()
  }
  return (
    <section ref={banner} className="p-cookies" aria-labelledby="cookie-title" tabIndex={-1}>
      <span className="p-cookies-icon" aria-hidden="true">
        <Cookie size={20} />
      </span>
      <div>
        <h2 id="cookie-title">Can we use analytics cookies?</h2>
        <p>They show us which pages people visit. We don't use them for ads.</p>
      </div>
      <div className="p-cookies-answers">
        <a href="/privacy#cookies">Privacy policy</a>
        <Button onClick={() => answer("declined")}>Decline</Button>
        <Button onClick={() => answer("accepted")}>Accept</Button>
      </div>
    </section>
  )
}
