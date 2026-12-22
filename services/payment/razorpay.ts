import { createHmac, timingSafeEqual } from "node:crypto"
import Razorpay from "razorpay"
import { CheckoutError } from "@/server/checkout/common"

export function testKeys() {
  const { RAZORPAY_KEY: key, RAZORPAY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: webhook } = process.env
  if (!key?.startsWith("rzp_test_") || !secret || !webhook || secret === webhook) {
    throw new CheckoutError("Checkout requires Razorpay test keys and a separate webhook secret.", 503)
  }
  return { key, secret, webhook }
}

export function gateway() {
  const { key, secret } = testKeys()
  return new Razorpay({ key_id: key, key_secret: secret })
}

export function verifySignature(body: string, signature: string | null, secret: string) {
  const mac = createHmac("sha256", secret).update(body).digest()
  if (!signature || !/^[a-f0-9]{64}$/.test(signature) || !timingSafeEqual(mac, Buffer.from(signature, "hex"))) {
    throw new CheckoutError("Invalid signature", 400)
  }
}
