import { randomUUID } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { Client } from "pg"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

// Never inherit an application connection string for integration tests.
// When a local test cluster is supplied, work exclusively inside a new database.
export async function disposablePostgres() {
  const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
    .map(name => readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"))
  const port = Number(process.env.TEST_PG_PORT)
  if (process.env.TEST_PG_PORT) {
    const password = process.env.TEST_PG_PASSWORD
    if (!password || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid test cluster")
    const config = { host: "127.0.0.1", port, user: "postgres", password, ssl: false }
    const admin = new Client({ ...config, database: "postgres" })
    await admin.connect()
    const database = "release_" + randomUUID().replaceAll("-", "")
    await admin.query("CREATE DATABASE " + database)
    const connection = new Client({ ...config, database })
    const close = async () => {
      try { await admin.query("DROP DATABASE " + database) }
      finally { await admin.end() }
    }
    try {
      await connection.connect()
      try { for (const migration of migrations) await connection.query(migration) }
      finally { await connection.end() }
      return {
        prisma: new PrismaClient({ adapter: new PrismaPg({ ...config, database, max: 8 }) }),
        close,
      }
    } catch (error) {
      await close()
      throw error
    }
  }

  const db = new PGlite()
  await db.waitReady
  for (const migration of migrations) await db.exec(migration)
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 })
  await server.start()
  return {
    prisma: new PrismaClient({ adapter: new PrismaPg({
      connectionString: "postgres://postgres@" + server.getServerConn() + "/postgres", max: 1,
    }) }),
    async close() { await server.stop(); await db.close() },
  }
}
