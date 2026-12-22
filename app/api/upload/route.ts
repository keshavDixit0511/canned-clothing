// app/api/upload/route.ts

import sharp from "sharp"
import { NextResponse } from "next/server"
import { requireAdminSession, isAuthError } from "@/lib/auth"
import { uploadFile } from "@/services/storage/s3"
import { saveLocalUpload } from "@/services/storage/local"

function isPermanentRedirect(error: unknown) {
  return (
    error instanceof Error &&
    (error.name === "PermanentRedirect" ||
      (error as { Code?: string }).Code === "PermanentRedirect")
  )
}

export async function POST(req: Request) {
  try {
    // Only catalogue images may go through this public storage path.
    await requireAdminSession(req)
    const file = (await req.formData()).get("file")
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Choose an image up to 5 MB." }, { status: 400 })
    }

    let buffer: Buffer
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000 })
      const { format, pages } = await image.metadata()
      if (!format || !["jpeg", "png", "webp"].includes(format) || file.type !== "image/" + format || (pages ?? 1) > 1) {
        throw new Error("Unsupported image")
      }
      // Decode completely, normalize orientation and discard metadata and original filenames.
      buffer = await image.rotate().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer()
    } catch {
      return NextResponse.json({ error: "Choose a valid JPG, PNG or WebP image up to 24 megapixels." }, { status: 400 })
    }

    const uploadInput = { buffer, filename: "product.webp", type: "image/webp", folder: "products" }

    const shouldUseLocalUpload =
      process.env.UPLOAD_STORAGE === "local" ||
      !process.env.AWS_ACCESS_KEY_ID ||
      !process.env.AWS_SECRET_ACCESS_KEY ||
      !process.env.S3_BUCKET_NAME ||
      process.env.AWS_ACCESS_KEY_ID === "your_key" ||
      process.env.AWS_SECRET_ACCESS_KEY === "your_secret" ||
      process.env.S3_BUCKET_NAME === "your_bucket"

    let url: string
    if (shouldUseLocalUpload && process.env.NODE_ENV !== "production") {
      url = await saveLocalUpload(uploadInput)
    } else {
      try {
        url = await uploadFile(uploadInput)
      } catch (error) {
        if (
          process.env.NODE_ENV !== "production" &&
          isPermanentRedirect(error)
        ) {
          url = await saveLocalUpload(uploadInput)
        } else {
          throw error
        }
      }
    }

    return NextResponse.json({ url })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    return NextResponse.json({ error: "Upload failed" }, { status: 500 })
  }
}
