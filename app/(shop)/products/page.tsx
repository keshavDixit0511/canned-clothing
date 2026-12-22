"use client"

import { useEffect, useRef, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { ProductCard, type StoreProduct } from "@/components/product/ProductCard"

const activities = [
  ["all", "All styles"], ["daily", "Daily wear"], ["gym", "Gym"],
  ["work", "Work"], ["outdoor", "Outdoor"], ["yoga", "Yoga"],
]
const sorts = [
  ["newest", "Newest"], ["price_asc", "Price low to high"], ["price_desc", "Price high to low"], ["name_asc", "Name A–Z"],
]

function Collection() {
  const params = useSearchParams()
  const search = params.get("search")?.slice(0,120) ?? ""
  const activity = params.get("activity") || "all"
  const seed = params.get("seedType") || ""
  const sort = params.get("sort") || "newest"
  const n = Number(params.get("page"))
  const page = Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 1
  const input = useRef<HTMLInputElement>(null)
  const summary = useRef<HTMLParagraphElement>(null)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{ query: string, items: StoreProduct[], more: boolean, failed?: boolean }>()
  const filtered = !!(search || activity !== "all" || seed || sort !== "newest")
  const query = new URLSearchParams({ search, activity, seedType: seed, sort, page: String(page) }).toString()
  const loading = query !== result?.query

  useEffect(() => {
    if (window.location.hash === "#search") input.current?.focus()
  }, [])

  // Restore URL state on back/forward and internal links without interrupting typing.
  useEffect(() => {
    const term = new URLSearchParams(window.location.search).get("search")?.slice(0,120) ?? ""
    if (input.current && input.current.value !== term) input.current.value = term
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch("/api/products?" + query, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const items = await response.json()
        if (!Array.isArray(items)) throw new Error()
        if (!controller.signal.aborted) setResult({ query, items, more: response.headers.get("X-Has-More") === "true" })
      } catch {
        if (!controller.signal.aborted) setResult({ query, items: [], more: false, failed: true })
      }
    }
    const timer = window.setTimeout(load, 180)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, retry])

  function change(key: string, value: string) {
    const next = new URLSearchParams(window.location.search)
    next.delete("page")
    if (!value || (key === "activity" && value === "all") || (key === "sort" && value === "newest") || (key === "page" && value === "1")) next.delete(key)
    else next.set(key, value)
    const path = next.size ? "/products?" + next : "/products"
    if (key === "page") {
      window.history.pushState(null, "", path)
      summary.current?.focus()
      summary.current?.scrollIntoView({ block: "start" })
    } else window.history.replaceState(null, "", path)
  }

  function reset() {
    if (input.current) input.current.value = ""
    window.history.replaceState(null, "", "/products")
    input.current?.focus()
  }

  return <div className="store-width collection-page">
    <h1 className="display-type">The collection</h1>
    <p className="collection-intro">{WAITLIST_ONLY ? "Pick a style to join its waitlist. Prices are estimates." : "Test store · Choose a style to see sizes and colours."}</p>
    <div className="collection-controls">
      <div role="search" className="collection-search">
        <Search aria-hidden="true" size={19} />
        <input ref={input} id="search" aria-label="Search products" maxLength={120} defaultValue={search}
          onChange={e => change("search", e.target.value)} placeholder="Search products" type="search" />
        {search && <button type="button" aria-label="Clear search" onClick={() => { if (input.current) input.current.value = ""; change("search",""); input.current?.focus() }}>
          <X size={19} aria-hidden="true" />
        </button>}
      </div>
      <select aria-label="Filter by activity" value={activity} onChange={e => change("activity", e.target.value)}>
        {activities.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
        {!activities.some(([key]) => key === activity) && <option value={activity}>{activity}</option>}
      </select>
      <select value={sort} aria-label="Sort products" onChange={e => change("sort", e.target.value)}>
        {sorts.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </div>
    <div className="result-row">
      <p role="status" aria-atomic="true" ref={summary} tabIndex={-1}>
        {loading ? "Loading styles…" : result.failed ? "Collection unavailable" :
          result.items.length + (result.items.length === 1 ? " style" : " styles") + (page > 1 || result.more ? " on page " + page : "")}
      </p>
      {seed && <button onClick={() => { change("seedType",""); input.current?.focus() }} aria-label={"Remove seed filter " + seed}>{seed} <X size={16} aria-hidden="true"/></button>}
      {filtered && <button onClick={reset}>Clear filters</button>}
    </div>
    <div aria-busy={loading}>
      {loading ? <div aria-hidden="true" className="product-grid">{[1,2,3,4].map(i => <div className="card-media" key={i} />)}</div>
        : result.failed ? <div className="store-empty">
          <h2>We couldn’t load the collection.</h2>
          <button className="store-primary" onClick={() => { summary.current?.focus(); setResult(undefined); setRetry(r => r + 1) }}>Try again</button>
        </div> : result.items.length ? <div className="product-grid">
          {result.items.map(product => <ProductCard product={product} key={product.id}/>)}
        </div> : <div className="store-empty">
          <h2>{filtered || page > 1 ? "No matching styles" : "New styles are coming soon"}</h2>
          {(filtered || page > 1) && <button className="store-primary" onClick={reset}>Show all styles</button>}
        </div>}
    </div>
    {!loading && !result.failed && (page > 1 || result.more) && <nav aria-label="Collection pages" className="page-links">
      <button className="store-link" disabled={page === 1} onClick={() => change("page",String(page - 1))}><ArrowLeft aria-hidden="true" size={18}/> Previous</button>
      <span>Page {page}</span>
      <button className="store-link" disabled={!result.more} onClick={() => change("page",String(page + 1))}>Next <ArrowRight aria-hidden="true" size={18}/></button>
    </nav>}
  </div>
}

export default function ProductsPage() {
  return <Suspense fallback={<p className="store-width collection-page" role="status">Loading collection…</p>}><Collection /></Suspense>
}
