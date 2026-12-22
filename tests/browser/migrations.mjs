// Check Prisma migration history against the schema on a fresh loopback database.
// The database name is generated here and never comes from DATABASE_URL.
import { randomUUID } from "node:crypto"
import { spawnSync } from "node:child_process"
import { Client } from "pg"

const port = Number(process.env.TEST_PG_PORT)
const password = process.env.TEST_PG_PASSWORD
if (!password || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Local test PostgreSQL required")
const admin = new Client({ user: "postgres", host: "127.0.0.1", port, password, database: "postgres", ssl: false })
await admin.connect()
const name = "migrations_" + randomUUID().replaceAll("-", "")
await admin.query("CREATE DATABASE " + name)
const url = new URL("postgresql://postgres@127.0.0.1:" + port + "/" + name)
url.password = password
try {
  for (const args of [
    ["deploy"], ["status"], ["diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code"],
  ]) {
    const child = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", ...args], {
      stdio: "inherit", windowsHide: true, env: { ...process.env, DATABASE_URL: url.href },
    })
    if (child.status !== 0) throw new Error("Migration check failed during " + args[0])
  }
} finally {
  await admin.query("DROP DATABASE " + name)
  await admin.end()
}
