import { useId } from "react"

// Projected label and brushed-metal rims are also available before hydration.
export function TinArt({ ink = "#0b392b", paper = "#adf3cb", seed = "GROW KIT" }: {
  ink?: string, paper?: string, seed?: string
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const url = (name: string) => "url(#" + id + name + ")"
  return <svg viewBox="0 0 400 500" className="tin-art" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id+"metal"}>
        {["#353b38","#dde6da","#7f9087","#bac5bf","#fff","#9aa59e","#65766a","#37423c","#9ba7a3","#fff","#5b635e"].map((c,i) =>
          <stop key={i} offset={[0,.027,.07,.16,.25,.42,.61,.83,.92,.97,1][i]} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+"shade"}>
        <stop stopColor="#071708" stopOpacity=".54"/>
        <stop offset=".09" stopColor="#fff" stopOpacity=".02"/>
        <stop offset=".23" stopColor="#fff" stopOpacity=".22"/>
        <stop offset=".48" stopColor="#fff" stopOpacity="0"/>
        <stop offset=".8" stopColor="#021b10" stopOpacity=".3"/>
        <stop offset=".93" stopColor="#021810" stopOpacity=".49"/>
        <stop offset=".99" stopColor="#fff" stopOpacity=".12"/>
        <stop offset="1" stopColor="#fff" stopOpacity=".39"/>
      </linearGradient>
      <linearGradient id={id+"lid"} x2=".3" y2="1">
        <stop stopColor="#525e56"/><stop offset=".4" stopColor="#f7faf8"/>
        <stop offset=".74" stopColor="#9da7a1"/><stop offset="1" stopColor="#4d5b53"/>
      </linearGradient>
      <path id={id+"wrap"} d="M51 93 Q200 144 349 93V427Q200 483 51 427Z"/>
      <path id={id+"word"} d="M75 184 Q200 218 325 184"/>
      <path id={id+"edge"} d="M47 0C47 48 353 48 353 0"/>
      <path id={id+"leaf"} d="M0 0Q-59-26-1-108Q41-48 0 0M0 0Q-8-38-1-108"/>
      <pattern id={id+"grain"} width="3" height="3" patternUnits="userSpaceOnUse">
        <path d="M0 0H3" stroke="#fff" strokeOpacity=".15" strokeWidth=".6"/>
      </pattern>
    </defs>
    <path d="M51 61Q200 11 349 61V431Q200 487 51 431Z" fill={url("metal")}/>
    <use href={"#"+id+"wrap"} fill={paper}/>
    <g fill={ink} fontFamily="Arial,sans-serif" textAnchor="middle">
      <text fontFamily="Anton,Impact,sans-serif" fontSize="52" textLength="246" lengthAdjust="spacingAndGlyphs">
        <textPath href={"#"+id+"word"} startOffset="50%">ESTHETIQUE</textPath>
      </text>
      <path d="M55 199Q200 244 345 199M55 382Q200 427 345 382" fill="none" stroke={ink} strokeWidth="1.6"/>
      <g transform="translate(200 310)" fill="none" stroke={ink} strokeWidth="1.2">
        {Array.from({length:24},(_,i) =>
          <use href={"#"+id+"leaf"} key={i} transform={"rotate("+(i*15)+") scale("+ (i%2 ? .72 : .83) +")"} />)}
        <circle r="39" fill={ink}/>
        <path d="M0 23V3Q-26 7-26-18Q-4-19 0 1Q1-24 26-24Q24-1 0 3" stroke={paper} fill={paper} strokeWidth="3" />
        <path d="M-15 23H15" stroke={paper} strokeWidth="3"/>
      </g>
      <g fontSize="10" fontWeight="bold" letterSpacing="2">
        <text x="95" y="303">WEAR</text><text x="306" y="303">PLANT</text>
      </g>
      <text x="200" y="438" fontWeight="bold" fontSize="13" letterSpacing="3">{seed.toUpperCase().slice(0,18)}</text>
    </g>
    <use href={"#"+id+"wrap"} fill={url("shade")}/>
    <use href={"#"+id+"wrap"} fill={url("grain")}/>
    {[60,427].map(y => <g key={y} transform={"translate(0 "+y+")"}>
      <path d="M47 0V10C47 58 353 58 353 10V0C353 48 47 48 47 0" fill={url("metal")} />
      {[0,3,9,11].map((dy,i) => <use key={i} href={"#"+id+"edge"} y={dy} stroke={i%2 ? "#121f1b" : "#fff"} strokeOpacity=".65" fill="none"/>)}
    </g>)}
    <ellipse cx="200" cy="60" rx="153" ry="36" fill={url("lid")} stroke={url("metal")} strokeWidth="3"/>
    <ellipse cx="200" cy="60" rx="145" ry="30" fill="none" stroke="#34443b" strokeWidth="3"/>
    <ellipse cx="200" cy="62" rx="142" ry="29" fill={url("lid")} stroke="#f4fff8" strokeWidth="1.5"/>
    {[122,108,70,58].map(r=><ellipse key={r} cx="200" cy="61" rx={r} ry={r*.19}
      fill="none" stroke={url("lid")} strokeWidth="4"/>)}
    <g transform="rotate(-8 200 61)">
      <ellipse cx="209" cy="63" rx="46" ry="11" fill="#29322f"/>
      <ellipse cx="209" cy="60" rx="43" ry="10" fill="none" stroke={url("metal")} strokeWidth="8"/>
      <ellipse cx="176" cy="61" rx="18" ry="6" fill={url("lid")}/>
    </g>
  </svg>
}
