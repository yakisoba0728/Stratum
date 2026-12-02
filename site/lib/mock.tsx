import { tr } from "./i18n";

// Stand-ins for the landing-page demos (TopNav, Footer, 랜딩 블록, Reveal …): a screenshot drawn with tokens, a brand
// mark and customer logos. Nothing here is part of Stratum; real pages put their own images in these places.

/** An app window drawn with utility classes: a sidebar and rows. Fills its frame (a .media box, say). */
export function Screen() {
  return (
    <div className="grid h-full w-full grid-cols-4 bg-surface" aria-hidden>
      <div className="grid content-start gap-2 border-r bg-surface-1 p-3">
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-4 rounded-sm ${i === 1 ? "bg-accent-soft" : "bg-surface-3"}`} />)}
      </div>
      <div className="col-span-3 grid content-start gap-3 p-4">
        <span className="h-5 w-full max-w-xs rounded-sm bg-surface-3" />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-8 rounded-md border bg-surface-1" />)}
      </div>
    </div>
  );
}

/** The demo brand's mark (two stacked layers). */
export const Mark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" />
  </svg>
);

/** An arrow for "시작하기 →" buttons. */
export const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
  </svg>
);

export const LOGOS = tr(["누리랩", "한빛", "온다", "모아", "가람", "바로"], ["Lumen", "Arbor", "Onda", "Kite", "Fernway", "Atlas"]);

/** A customer logo: a dot and the name, drawn in currentColor (the logo cloud's hint colour). */
export const Logo = ({ name }: { name: string }) => (
  <svg viewBox="0 0 120 28" role="img" aria-label={name}>
    <circle cx="14" cy="14" r="10" fill="currentColor" />
    <text x="32" y="20" fontSize="16" fontWeight="700" fill="currentColor">{name}</text>
  </svg>
);
