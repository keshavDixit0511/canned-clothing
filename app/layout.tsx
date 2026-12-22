import type { Metadata, Viewport } from "next"
import type { CSSProperties } from "react"
import { ClerkProvider } from "@clerk/nextjs"
import { LayoutShell } from "@/components/layout/LayoutShell"
import { ToastProvider } from "@/components/ui/Toast"
import { APP_NAME, APP_SEO_DESCRIPTION, APP_TAGLINE, APP_URL, SOCIAL_LINKS } from "@/lib/constants"
import "@fontsource/anton/latin-400.css"
import "@fontsource-variable/manrope"
import "./globals.css"
import "./storefront.css"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} | ${APP_TAGLINE}`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_SEO_DESCRIPTION,
  metadataBase: new URL(APP_URL),
  authors: [{ name: APP_NAME }],
  category: "Fashion",
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#071410",
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const fontVars: CSSProperties = {
    "--font-bebas": "Anton, Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
    "--font-dm": "Manrope Variable, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  } as CSSProperties

  return (
    <html lang="en" style={fontVars} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: APP_NAME,
                url: APP_URL,
                description: APP_SEO_DESCRIPTION,
                slogan: APP_TAGLINE,
                sameAs: SOCIAL_LINKS.map(link => link.url),
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: APP_NAME,
                url: APP_URL,
                description: APP_SEO_DESCRIPTION,
                potentialAction: {
                  "@type": "SearchAction",
                  target: `${APP_URL}/products?search={search_term_string}`,
                  "query-input": "required name=search_term_string",
                },
              },
            ]).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="bg-[#060a06] text-white antialiased font-sans" suppressHydrationWarning>
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/callback"
          signUpFallbackRedirectUrl="/callback"
        >
          <ToastProvider>
            <LayoutShell>{children}</LayoutShell>
          </ToastProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
