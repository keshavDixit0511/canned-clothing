import { beforeEach, describe, expect, it, vi } from "vitest"
import sharp from "sharp"
import { POST } from "@/app/api/upload/route"

const { authorize, save } = vi.hoisted(() => ({ authorize: vi.fn(), save: vi.fn() }))
vi.mock("@/lib/auth", () => ({
  requireAdminSession: authorize,
  isAuthError: (error: { status?: number }) => error.status === 403,
}))
vi.mock("@/services/storage/local", () => ({ saveLocalUpload: save }))
vi.mock("@/services/storage/s3", () => ({ uploadFile: save }))

function request(bytes: Uint8Array, type = "image/png") {
  const form = new FormData()
  form.append("file", new File([Uint8Array.from(bytes)], "untrusted.png", { type }))
  return new Request("http://localhost/api/upload", { method: "POST", body: form })
}

describe("public catalogue media", () => {
  beforeEach(() => {
    authorize.mockResolvedValue({ role: "ADMIN" })
    save.mockResolvedValue("/uploads/product.webp")
  })

  it("denies non-admin uploads before processing the file", async () => {
    authorize.mockRejectedValueOnce({ status: 403, message: "Forbidden" })
    expect((await POST(request(new Uint8Array([1])))).status).toBe(403)
    expect(save).not.toHaveBeenCalled()
  })

  it("rejects fake images and mismatched file types", async () => {
    const invalid = new TextEncoder().encode("not an image")
    expect((await POST(request(invalid))).status).toBe(400)
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "green" } }).png().toBuffer()
    expect((await POST(request(png, "image/jpeg"))).status).toBe(400)
    expect(save).not.toHaveBeenCalled()
  })

  it("decodes, strips metadata and stores only the re-encoded product image", async () => {
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "green" } }).png().withMetadata().toBuffer()
    expect((await POST(request(png))).status).toBe(200)
    const image = save.mock.calls[0][0]
    expect(image).toMatchObject({ type: "image/webp", filename: "product.webp", folder: "products" })
    const metadata = await sharp(image.buffer).metadata()
    expect(metadata.format).toBe("webp")
    expect(metadata.exif).toBeUndefined()
  })
})
