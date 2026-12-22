"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { createProductInterestLeadSchema } from "@/lib/validators"
import { shopRequest } from "@/lib/shop-request"
import {
  LEAD_LIKED_CONCEPT_OPTIONS,
  LEAD_WILLING_TO_PAY_RANGE_OPTIONS,
  LEAD_WOULD_RECOMMEND_OPTIONS,
} from "@/lib/commerce"

const contacts = [
  { name: "name", label: "Name", type: "text", autoComplete: "name", maxLength: 100 },
  { name: "email", label: "Email", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", maxLength: 24 },
  { name: "city", label: "City (optional)", type: "text", autoComplete: "address-level2", maxLength: 100 },
]
const questions = [
  { name: "likedConcept", label: "Do you like the concept?", options: LEAD_LIKED_CONCEPT_OPTIONS },
  { name: "wouldRecommend", label: "Would you recommend it?", options: LEAD_WOULD_RECOMMEND_OPTIONS },
  { name: "willingToPayRange", label: "What would you pay?", options: LEAD_WILLING_TO_PAY_RANGE_OPTIONS },
]

type InterestFormProps = {
  productId: string
  productName: string
  title?: string
  subtitle?: string
}

export function InterestForm({
  productId, productName, title = "Join the waitlist",
  subtitle = "Get a launch update for this style. Joining is free and doesn’t reserve a product.",
}: InterestFormProps) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")
  const confirmation = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (success) confirmation.current?.focus()
  }, [success])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const parsed = createProductInterestLeadSchema.safeParse({
      ...Object.fromEntries(fields), productId, consent: fields.has("consent"),
    })
    setError("")
    if (!parsed.success) {
      const messages: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0])
        messages[key] ??= questions.some(q => q.name === key) ? "Choose one answer." : issue.message
      }
      if (messages.productId) setError("Please reload the product and try again.")
      setErrors(messages)
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setErrors({})
    setLoading(true)
    try {
      await shopRequest("/api/leads", "POST", { ...parsed.data, website: fields.get("website") })
      setSuccess(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn’t save your details. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  function validation(name: string) {
    return {
      "aria-invalid": !!errors[name],
      "aria-describedby": errors[name] ? name + "-error" : name === "phone" ? "phone-hint" : undefined,
    }
  }

  function message(name: string) {
    return errors[name] && <p className="field-error" id={name + "-error"}>{errors[name]}</p>
  }

  if (success) return <div ref={confirmation} tabIndex={-1} className="waitlist-success" role="status">
    <CheckCircle2 size={32} aria-hidden="true" />
    <h2>You’re on the waitlist</h2>
    <p>Thanks, we saved your interest in {productName}.</p>
    <Link className="store-link" href="/products">Explore other products</Link>
  </div>

  return <form className="waitlist-form" onSubmit={handleSubmit} noValidate onChange={event => {
    const name = event.target.name
    if (errors[name]) setErrors(current => ({ ...current, [name]: "" }))
  }}>
    <h2>{title}</h2>
    <p>{subtitle}</p>
    <fieldset disabled={loading}>
      <legend className="sr-only">Contact details and feedback</legend>
      <div className="waitlist-fields">
        <div className="contact-grid">
          {contacts.map(({ name, label, ...props }) => <div key={name}>
            <label htmlFor={name}>{label}</label>
            <input id={name} name={name} {...props} {...validation(name)} required={name !== "city"} />
            {name === "phone" && <small id="phone-hint">10-digit Indian mobile number</small>}
            {message(name)}
          </div>)}
        </div>
        {questions.map(({ name, label, options }) => <fieldset key={name}>
          <legend>{label}</legend>
          <div className="survey-options">
            {options.map(option => <label key={option.value}>
              <input type="radio" name={name} value={option.value} required {...validation(name)} />
              {option.label}
            </label>)}
          </div>
          {message(name)}
        </fieldset>)}
        <div>
          <label htmlFor="comment">Comment (optional)</label>
          <textarea id="comment" name="comment" maxLength={1000} rows={3} {...validation("comment")} />
          {message("comment")}
        </div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" hidden aria-hidden="true" />
        <div>
          <label className="waitlist-consent">
            <input type="checkbox" name="consent" required {...validation("consent")} />
            I agree to receive email or phone updates from ESTHETIQUE about this product.
          </label>
          {message("consent")}
          <Link className="store-link" href="/privacy">How we use your details</Link>
        </div>
      </div>
    </fieldset>
    {error && <p role="alert" className="field-error">{error}</p>}
    <button type="submit" className="store-primary" aria-disabled={loading}>{loading ? "Joining…" : "Join waitlist"}</button>
  </form>
}

export default InterestForm
