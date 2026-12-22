import { TinArt } from "@/components/visual/TinArt"

const colours: Record<string, string> = {
  basil: "#bbdf9c", mint: "#96efd1", lavender: "#cfbdf1", succulent: "#f2b399",
  chamomile: "#efe5b9", aloe: "#90d4bf", rosemary: "#a8c9eb", marigold: "#ffcf82",
}

export function PhotoPending({ seed = "" }: { seed?: string }) {
  const paper = colours[seed.toLowerCase()] ?? "#b9eacf"
  return <div className="tin-preview" style={{ backgroundColor: paper }}>
    <TinArt paper={paper} ink="#142d27" seed={seed}/>
    <span>Photo coming soon</span>
  </div>
}
