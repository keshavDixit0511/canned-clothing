import { expect, it } from "vitest"
import { safeNextPath } from "@/lib/auth/redirect"

it.each([null, "", "https://example.org", "//example.org", "/\\example.org", "/login?next=/", "/onboarding", "/callback", "/api/profile", "/a/..//example.org"])(
  "rejects unsafe or looping navigation %s", input => expect(safeNextPath(input)).toBe("/dashboard")
)
it.each(["/checkout", "/products/tee?size=S#buy", "/scan/code", "/admin/customers"])(
  "retains the original destination %s", input => expect(safeNextPath(input)).toBe(input)
)
