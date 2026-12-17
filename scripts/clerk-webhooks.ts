import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

// Keep a stable development endpoint across restarts without committing its token.
if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_") ||
    process.env.NEXT_PUBLIC_APP_URL !== "http://localhost:3000") {
  console.error("Use a development Clerk instance and http://localhost:3000 for this relay.")
  process.exit(1)
}

const file = ".clerk/webhook-relay-token"
const cli = ["x", "clerk@4.8.0", "webhooks"]
const valid = /^c_[a-zA-Z0-9]{10}$/
if (!existsSync(file)) {
  const result = spawnSync(process.execPath, [...cli, "token"], { encoding: "utf8" })
  const token = result.stdout?.trim()
  if (result.status !== 0 || !valid.test(token)) {
    console.error("Could not generate a relay token. Check that Bun can run the Clerk CLI.")
    process.exit(1)
  }
  mkdirSync(".clerk", { recursive: true })
  writeFileSync(file, token, { mode: 0o600, flag: "wx" })
}

const token = readFileSync(file, "utf8").trim()
if (!valid.test(token)) throw new Error("Invalid development webhook relay token.")

if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) {
  console.log("Add this private URL to the development instance in Clerk Dashboard → Webhooks")
  console.log("https://webhooks.clerk.com/in/" + token + "/")
  console.log("Select user.created, user.updated and user.deleted. Set CLERK_WEBHOOK_SIGNING_SECRET in .env, restart Next.js and rerun this command.")
} else {
  const listener = spawnSync(process.execPath, [
    ...cli, "listen", "--token", token, "--forward-to", "http://localhost:3000/api/webhooks/clerk",
  ], { stdio: "inherit" })
  process.exitCode = listener.status ?? 1
}
