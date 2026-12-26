type Kind="repo"|"rules"|"source"|"verified"|"event"|"release"|"due"|"snapshot"|"safety"|"model"|"method";
export function NemoGlyph({kind,size=26}:{kind:Kind;size?:number}) {
  const strokes:Record<Kind,React.ReactNode>={
    repo:<><path d="m5 7 9-4 9 4-9 4-9-4Zm0 0v11l9 5 9-5V7M14 11v12"/><path d="m9 14 5 3 5-3"/><circle cx="14" cy="17" r="1.4" fill="currentColor" stroke="none"/></>,
    rules:<><path d="M6 5h16v18H6zM6 9h16M10 13h1m3 0h5m-9 4h1m3 0h5m-9 4h1m3 0h5"/><path d="M10 3v4m8-4v4"/></>,
    source:<><path d="M8 4H4v20h4m12-20h4v20h-4M10 10l-4 4 4 4m8-8 4 4-4 4m-2-10-4 12"/></>,
    verified:<><path d="m14 3 10 5v12l-10 5-10-5V8z"/><path d="m8 14 4 4 8-8"/><path d="M14 0v3m0 22v3M0 14h4m20 0h4" opacity=".65"/></>,
    event:<><path d="M3 23h22M7 23v-6h4v6m1-6v-7h4v13m1-7v-3h4v10M14 3v5m-4-3 4 3 4-3"/><path d="M3 11h4m14 0h4" opacity=".7"/></>,
    release:<><path d="M4 9h20v15H4zM8 9V5h12v4M4 15h20M11 15v3h6v-3"/><path d="m10 21 2 2 5-4"/></>,
    due:<><path d="M3 9V4h5m17 5V4h-5M3 19v5h5m17-5v5h-5"/><circle cx="14" cy="14" r="9"/><circle cx="14" cy="14" r="4"/><path d="M14 5v5m9 4h-5M14 23v-5M5 14h5"/></>,
    snapshot:<><path d="M3 14h5m12 0h5M8 14a6 6 0 1 0 12 0 6 6 0 1 0-12 0Zm6-10v4m0 12v4"/><circle cx="14" cy="14" r="2.5" fill="currentColor" stroke="none"/></>,
    safety:<><path d="M14 3 24 7v8c0 5-4 8-10 10C8 23 4 20 4 15V7l10-4Z"/><path d="M9 14h10m-5-5v10"/><path d="m8 8 12 12" opacity=".6"/></>,
    model:<><rect x="6" y="6" width="16" height="16" rx="3"/><path d="M10 2v4m8-4v4M10 22v4m8-4v4M2 10h4m-4 8h4m16-8h4m-4 8h4"/><path d="M10 18v-8l8 8v-8"/></>,
    method:<><path d="M11 3h6m-4 0v8L5 23h18l-8-12V3M9 17h10"/><path d="M11 20h1m4-5h1"/></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{strokes[kind]}</svg>;
}
