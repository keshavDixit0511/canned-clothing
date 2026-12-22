import { PGlite } from "@electric-sql/pglite"
import { readdirSync, readFileSync } from "node:fs"
import { expect, it } from "vitest"

it("restores a legacy snapshot, upgrades it and retains the original account and password", async () => {
  const names = readdirSync("prisma/migrations", { withFileTypes: true })
    .filter(d => d.isDirectory()).map(d => d.name).sort()
  const read = (name: string) => readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8")
  const split = names.indexOf("20261217000100_clerk_profiles")
  expect(split).toBeGreaterThan(0)
  const legacy = new PGlite()
  await legacy.waitReady
  for (const name of names.slice(0, split)) await legacy.exec(read(name))
  await legacy.exec(`INSERT INTO "User" ("id","email","password","updatedAt")
    VALUES ('legacy','legacy@example.test','unchanged',now())`)
  const snapshot = await legacy.dumpDataDir()
  await legacy.close()

  const restored = new PGlite({ loadDataDir: snapshot })
  try {
    await restored.waitReady
    for (const name of names.slice(split)) await restored.exec(read(name))
    const { rows } = await restored.query('SELECT id,password,"clerkUserId",role FROM "User"')
    expect(rows).toEqual([{ id: "legacy", password: "unchanged", clerkUserId: null, role: "USER" }])
    await restored.exec('SELECT "expiresAt" FROM "WaitlistLimit" LIMIT 0')
  } finally { await restored.close() }
}, 60000)
