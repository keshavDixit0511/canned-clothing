import Link from "next/link"
import { APP_NAME, SUPPORT_EMAIL, SOCIAL_LINKS } from "@/lib/constants"
import { Brand } from "./Brand"

export function Footer() {
  return <footer className="store-footer">
    <div className="store-width">
      <Brand />
      <nav aria-label="Footer">
        <Link href="/products">Collection</Link>
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        {SUPPORT_EMAIL && <a href={"mailto:" + SUPPORT_EMAIL}>Contact us</a>}
        {SOCIAL_LINKS.map(({ name, url }) => <a key={name} href={url} rel="noopener noreferrer">{name}</a>)}
      </nav>
      <small>© {new Date().getFullYear()} {APP_NAME}</small>
    </div>
  </footer>
}
