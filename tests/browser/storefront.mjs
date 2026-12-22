import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { readFileSync, readdirSync } from "node:fs"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { setTimeout as delay } from "node:timers/promises"
import assert from "node:assert/strict"

const db = new PGlite()
await db.waitReady
const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
for (const name of migrations) {
  await db.exec(readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"))
}
const items = [
  ["Essential Tee – Forest", "daily", "Basil"], ["Performance Tee – Stone", "gym", "Mint"],
  ["Boardroom Polo – Slate", "work", "Lavender"], ["Trail Tee – Earth", "outdoor", "Succulent"],
  ["Flow Tee – Mist", "yoga", "Chamomile"], ["Everyday Jogger – Cinder", "daily", "Aloe"],
  ["Training Hoodie – Midnight", "gym", "Rosemary"], ["Limited Tin Set – Sand", "work", "Marigold"],
]
for (const [index, [name, activity, seed]] of items.entries()) {
  await db.query(`INSERT INTO "Product"
    (id,name,slug,description,stock,price,"seedType",activity,"availabilityStatus","updatedAt","createdAt")
    VALUES ($1,$2,$3,$4,0,$5,$6,$7,'COMING_SOON',NOW(),TIMESTAMP '2020-01-01' + $1::text::int * INTERVAL '1 day')`,
    [String(index), name, "sample-" + index, "Packed in a reusable tin with " + seed.toLowerCase() +
      " seeds for your first desk garden.", 2499 + index * 100, seed, activity])
}
await db.exec(`INSERT INTO "Product" (id,name,slug,description,stock,price,"seedType",activity,"updatedAt")
  VALUES ('hold','Hidden Sample','private-sample','Unapproved',0,1,'Basil','daily',now())`)
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 })
await server.start()
const origin = "http://localhost:3060"
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3060"], {
  stdio: "ignore", windowsHide: true,
  env: {
    ...process.env, DATABASE_URL: "postgres://postgres@" + server.getServerConn() + "/postgres",
    DATABASE_POOL_SIZE: "1", TIN_REGISTRY_ENABLED: "false", WAITLIST_PRODUCT_SLUGS: items.map((_, i) => "sample-" + i).join(","),
    NEXT_PUBLIC_APP_URL: origin, NEXT_PUBLIC_STOREFRONT_MODE: "waitlist",
  },
})
try {
  let ready = false
  for (let attempt = 0; attempt < 36; attempt++) {
    await delay(400)
    assert.equal(app.exitCode, null, "Next failed to start. Build the app and check port 3060.")
    const response = await fetch(origin + "/api/products", { signal: AbortSignal.timeout(4000) }).catch(() => null)
    if (!response) continue
    const catalogue = await response.json()
    assert.equal(catalogue.length, items.length, "Unexpected test catalogue")
    assert.equal(catalogue[0].slug, "sample-7")
    ready = true
    break
  }
  assert.ok(ready, "The local storefront failed to start")
  const browser = spawn("python", ["tests/browser/storefront.py", origin], {
    windowsHide: true, stdio: "inherit", timeout: 180000,
  })
  const [status] = await once(browser, "exit")
  assert.equal(status, 0, "Storefront browser checks failed")
  const leads = await db.query('SELECT email, phone, "productId" FROM "ProductInterestLead"')
  assert.deepEqual(leads.rows, [{ email: "storefront@example.test", phone: "9876543210", productId: "0" }])
  console.log("Verified the waitlist entry and duplicate prevention.")
} finally {
  app.kill()
  await server.stop()
  await db.close()
}
