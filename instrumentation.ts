export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertRelease } = await import("./server/release")
    assertRelease(process.env)
  }
}
