import { assertRelease } from "../server/release"

assertRelease(process.env, true)
console.log("Hosted waitlist configuration passed static checks.")
