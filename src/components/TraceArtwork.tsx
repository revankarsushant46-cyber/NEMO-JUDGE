import { ArtMotion } from "./ArtMotion";

/** Separate path illustration: pin, inspect, review. */
export function ReviewPath() {
  const path="M66 125H148C177 125 177 61 207 61H289C319 61 319 177 349 177H426C456 177 456 125 486 125H550";
  return <ArtMotion className="review-path">
    <svg viewBox="0 0 620 235" fill="none" role="presentation">
      <defs><linearGradient id="path-puck" x2="0" y2="1"><stop stopColor="#263329"/><stop offset="1" stopColor="#0a110c"/></linearGradient></defs>
      <g stroke="#607565" strokeOpacity=".26" strokeDasharray="3 8"><path d="M60 61H570M60 125H570M60 177H570"/><path d="M66 30V211M289 30V211M550 30V211"/></g>
      <path d={path} stroke="#33483a" strokeWidth="12" strokeLinecap="round"/>
      <path d={path} stroke="#7caa6e" strokeWidth="1.4" strokeLinecap="round"/>
      <path d={path} className="review-signal" pathLength="100" stroke="#b9ff67" strokeWidth="3" strokeLinecap="round"/>
      {[[66,125],[289,61],[550,125]].map(([cx,cy],i)=><g key={i} className={`review-checkpoint checkpoint-${i}`} transform={`translate(${cx} ${cy})`}><circle className="checkpoint-halo" r="32" stroke="#b4ff36" strokeWidth="2" fill="#b4ff3620"/><circle cy="5" r="29" fill="#101511" stroke="#606e60"/><circle className="checkpoint-face" r="29" fill="url(#path-puck)" stroke="#9bc689" strokeWidth="1.2"/>{i===0?<path d="M-12-5 0-11 12-5 0 1-12-5ZM-12-5V7L0 13 12 7V-5M0 1V13" stroke="#d0ff99" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>:i===1?<g stroke="#d0ff99" strokeWidth="2.1"><path d="M-12-6v-6h6m18 6v-6H6M-12 6v6h6m18-6v6H6"/><circle r="6"/><path d="M0-9V-5M0 5V9M-9 0h4m10 0h4"/></g>:<path d="M0-13 11-7V7L0 13-11 7V-7Z M-6 0-1 5 7-4" stroke="#d0ff99" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}<text className="checkpoint-label" x="0" y={i===1?-41:47} textAnchor="middle" fontSize="12" fill="#b9cabc">{["Pin source","Check evidence","Human review"][i]}</text></g>)}
    </svg>
  </ArtMotion>
}

const motifs=[
  {d:"M28 62V28H74V62M51 12V28M12 62H91M51 28L119 16L158 43",nodes:[[51,12],[119,16],[158,43]]},
  {d:"M26 62L26 14H68L86 32V62ZM37 27H59M37 39H72M37 51H72M86 45H126V17H179",nodes:[[86,45],[126,17],[179,17]]},
  {d:"M23 50H46L60 31 76 64 100 9 120 45H173M115 45V64H170",nodes:[[60,31],[100,9],[173,45]]}
];
export function ProfileArtwork({index}:{index:number}) {
  const art=motifs[index]!;
  return <ArtMotion className="workflow-circuit"><svg viewBox="0 0 190 80" fill="none"><path d={art.d} stroke="#99cb83" strokeOpacity=".57" strokeWidth="1.2"/><path d={art.d} className="trace-loop" pathLength="100" stroke="#d0ff9c" strokeWidth="2"/>{art.nodes.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.5" fill="#c0ff6b" stroke="#243528"/>)}</svg></ArtMotion>;
}
