// Temporary store. No Prisma commands or SQL ever run against the configured DATABASE_URL.
import { randomBytes } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"
import { spawn } from "node:child_process"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"

if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_") ||
    !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_")) {
  throw new Error("Use a Clerk development instance for this local checkout.")
}
if (process.env.RAZORPAY_KEY && !process.env.RAZORPAY_KEY.startsWith("rzp_test_")) {
  throw new Error("Only Razorpay test credentials are accepted.")
}

const db = new PGlite()
await db.waitReady
const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
for (const name of migrations) {
  await db.exec(readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"))
}
await db.exec(`
  INSERT INTO "Product" (id, name, slug, description, stock, price, "seedType", activity, "availabilityStatus", "updatedAt")
  VALUES ('sample', 'Forest Tee', 'forest-tee', 'Test garment for checkout practice.', 0, 1000, 'Mint', 'gym', 'IN_STOCK', NOW());
  INSERT INTO "ProductVariant" (id, "productId", sku, size, colour, measurements, stock)
  VALUES ('fern-m', 'sample', 'TEST-FERN-M', 'M', 'Fern', 'Chest 100 cm, length 70 cm', 3),
         ('ink-s', 'sample', 'TEST-INK-S', 'S', 'Ink', 'Chest 90 cm, length 66 cm', 1);
`)

const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 })
await server.start()
await db.exec(`INSERT INTO "IssuedTin" (code, serial, "productId", "seedType")
  VALUES ('local-forest', 'DEMO-001', 'sample', 'Mint')`)
const origin = "http://localhost:3056"
const secret = randomBytes(32).toString("hex")
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", "-p", "3056"], {
  stdio: "inherit", windowsHide: true,
  env: {
    ...process.env,
    DATABASE_URL: "postgres://postgres@" + server.getServerConn() + "/postgres",
    DATABASE_POOL_SIZE: "1",
    TIN_REGISTRY_ENABLED: "true",
    NEXT_PUBLIC_APP_URL: origin,
    NEXT_PUBLIC_STOREFRONT_MODE: "razorpay_test",
    WAITLIST_PRODUCT_SLUGS: "forest-tee",
    ORDER_EXPIRY_SECRET: secret,
  },
})
console.log("Temporary store at " + origin + "/products/forest-tee · All local orders disappear on exit.")
console.log("Disposable tin at " + origin + "/scan/local-forest")
const timer = setInterval(async () => {
  try {
    const res = await fetch(origin + "/api/orders/expire", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { Authorization: "Bearer " + secret },
    })
    if (!res.ok) console.warn("Reservation cleanup returned HTTP " + res.status)
  } catch { console.warn("Reservation cleanup unavailable. Retrying next minute.") }
}, 60000)
process.once("SIGINT", () => child.kill())
process.once("SIGTERM", () => child.kill())
child.once("exit", async code => {
  clearInterval(timer)
  await server.stop()
  await db.close()
  process.exitCode = code ?? 0
})
