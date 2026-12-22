import { WAITLIST_ONLY } from "@/lib/commerce"
import { NextResponse } from "next/server"
import { clerkMiddleware } from "@clerk/nextjs/server"

// APIs enforce roles and ownership in their route handlers and return JSON errors.
// QR previews are public, but claims and private plant data require a session.
const protectedPage = /^\/(admin|dashboard|onboarding|cart|checkout|orders)(\/|$)/

export default clerkMiddleware(async (auth, request) => {
  const { pathname, search } = request.nextUrl
  if (WAITLIST_ONLY && /^\/(cart|checkout)(\/|$)/.test(pathname)) {
    return NextResponse.redirect(new URL("/products", request.url))
  }
  if (protectedPage.test(pathname) && !(await auth()).userId) {
    const login = new URL("/login", request.url)
    login.searchParams.set("redirect", pathname + search)
    return NextResponse.redirect(login)
  }
  return NextResponse.next()
}, { signInUrl: "/login", signUpUrl: "/register" })

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
