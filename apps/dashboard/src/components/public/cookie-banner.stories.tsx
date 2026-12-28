import type { Meta, StoryObj } from "@storybook/react-vite"
import { ContentPage } from "./content-page"
import { CookieBanner } from "./cookie-banner"

const meta = {
  title: "Public site/Cookie banner",
  component: CookieBanner,
  parameters: { layout: "fullscreen" },
  args: { reopened: true, onClose: () => {} },
  render: (args) => (
    <>
      <ContentPage title="Privacy policy" layout="article">
        <p>The banner stays in the corner while the page scrolls.</p>
      </ContentPage>
      <div className="public-site">
        <CookieBanner {...args} />
      </div>
    </>
  )
} satisfies Meta<typeof CookieBanner>
export default meta

export const Asking: StoryObj<typeof meta> = {}
