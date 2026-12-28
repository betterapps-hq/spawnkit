import { definePreview } from "@spawn/storybook-config/preview"
import { createElement } from "react"
import { ThemeProvider } from "../src/components/theme-provider"
import { configureQueryFocus } from "../src/lib/query-focus"
import "../src/style.css"
configureQueryFocus()

// Buttons and links that are a whole card, row or account summary, with several pieces of text under one shorter name.
// label-content-name-mismatch reads those pieces as one run-on word, so it fails them whatever their name says.
const composed = [
  '[aria-label="Open user menu"]',
  '[aria-label^="Create with "]',
  ".notification-row",
  ".safety-case",
  ".manage-game-identity",
  ".an-issue-title",
  ".an-span-row",
  ".an-event-bar",
  ".submission-game-link",
  ".p-podium-game"
].join(", ")

export default definePreview({
  decorators: [(Story) => createElement(ThemeProvider, null, createElement(Story))],
  parameters: {
    layout: "padded",
    // An accessibility problem fails the story's test (vitest.config.ts).
    a11y: {
      test: "error",
      config: { rules: [{ id: "label-content-name-mismatch", selector: `:not(${composed})` }] }
    },
    options: {
      storySort: {
        order: [
          "Project dashboard",
          [
            "Projects",
            "Create project",
            "Overview",
            "Deployments",
            "PR previews",
            "Domains",
            "Analytics",
            "Management"
          ],
          "Dashboard"
        ]
      }
    }
  }
})
