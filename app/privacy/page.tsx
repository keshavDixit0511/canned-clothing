import { SUPPORT_EMAIL } from "@/lib/constants"

export const metadata = { title: "Privacy", alternates: { canonical: "/privacy" } }

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-5 px-6 py-16 leading-7 text-white/80">
      <h1 className="text-4xl font-semibold text-white">Privacy</h1>
      <h2 className="text-xl font-semibold text-white">Product waitlist</h2>
      <p>When you join a waitlist, ESTHETIQUE stores your name, email, phone number, chosen product and survey answers. Your city and comments are optional. We use these details to understand interest and contact you by email or phone about that product.</p>
      <p>Store administrators can review requests and record follow-up notes. Repeat requests for the same product and email keep your original answers. Joining does not subscribe you to a newsletter.</p>
      <h2 className="text-xl font-semibold text-white">Accounts and storage</h2>
      <p>You can join without an account. If you sign in, Clerk manages authentication and session cookies. Our database on Neon stores waitlist entries and shop profiles, including any delivery details you save. We temporarily count requests to limit spam.</p>
      <h2 className="text-xl font-semibold text-white">Tin garden</h2>
      <p>Keep the QR label inside your tin private until you claim it. Anyone with the code can see the product, seed type and whether the tin has been claimed. Once claimed, the current plant stage is visible too.</p>
      <p>Only your signed-in account can open your journal and watering reminders through the garden. Reminders appear in the app. The leaderboard displays ranks, points and plant counts under numbered grower labels. Community totals count registrations and stages without displaying names.</p>
      <h2 className="text-xl font-semibold text-white">Removing your details</h2>
      <p>We keep waitlist details for launch follow-up. You can ask us to stop contacting you, correct a request or remove your entry by replying to a launch message{SUPPORT_EMAIL && <> or emailing <a className="text-emerald-300 underline" href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a></>}.</p>
    </article>
  )
}
