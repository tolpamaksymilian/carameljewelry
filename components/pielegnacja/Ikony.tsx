/**
 * Ikony pielęgnacji - liniowe, w stylu ikonek z rolki „Pielęgnacja biżuterii”.
 * Kolor = currentColor. Bez stanu, więc działają i na serwerze, i w komponentach klienckich.
 */
export type IkonaPielegnacji =
  | "prysznic"
  | "plaza"
  | "na-co-dzien"
  | "kosmetyki"
  | "trening"
  | "sen"
  | "regulacja"
  | "pudelko"
  | "blask"
  | "tak"
  | "nie";

const base = {
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  focusable: false,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const KSZTALTY: Record<IkonaPielegnacji, React.ReactNode> = {
  // słuchawka prysznica z kroplami
  prysznic: (
    <>
      <path d="M18 21V8.6a4.6 4.6 0 0 0-9.2 0v.4" />
      <path d="M5.6 9h6.4l-1 2.3H6.6Z" />
      <path d="M6.8 13.6 6.3 15M9.3 13.6 8.8 15M11.8 13.6l-.5 1.4M8 17l-.5 1.4M10.5 17l-.5 1.4" />
    </>
  ),
  // kropla nad falami
  plaza: (
    <>
      <path d="M12 2.8c-2.6 3.3-4.1 5.6-4.1 7.5a4.1 4.1 0 0 0 8.2 0c0-1.9-1.5-4.2-4.1-7.5Z" />
      <path d="M3.5 17.6c1.4-1 2.8-1 4.2 0s2.8 1 4.3 0 2.8-1 4.3 0 2.8 1 4.2 0" />
      <path d="M3.5 20.8c1.4-1 2.8-1 4.2 0s2.8 1 4.3 0 2.8-1 4.3 0 2.8 1 4.2 0" />
    </>
  ),
  // oszlifowany kamień
  "na-co-dzien": (
    <>
      <path d="M6.6 4.5h10.8L21 9.4 12 20 3 9.4Z" />
      <path d="M3 9.4h18M9.6 4.5 8.2 9.4 12 20l3.8-10.6-1.4-4.9" />
    </>
  ),
  // szminka
  kosmetyki: (
    <>
      <path d="M8.5 13.2h7V21h-7Z" />
      <path d="M9.6 13.2v-3h4.8v3" />
      <path d="M10.4 10.2V6.6L13.6 4v6.2" />
    </>
  ),
  // hantla
  trening: (
    <>
      <rect x="5" y="7.2" width="2.8" height="9.6" rx="1" />
      <rect x="16.2" y="7.2" width="2.8" height="9.6" rx="1" />
      <path d="M7.8 12h8.4M5 10v4M2.8 10.2v3.6M21.2 10.2v3.6" />
    </>
  ),
  // łóżko i „zzz”
  sen: (
    <>
      <path d="M3 20V8.5M3 16h18v4M21 16v-2.6A2.9 2.9 0 0 0 18.1 10.5H11V16" />
      <rect x="5" y="11.6" width="4" height="2.6" rx="1.3" />
      <path d="M14.4 3.6h2.4l-2.4 3h2.4M18.6 2h1.6L18.6 4h1.6" />
    </>
  ),
  // bransoletka ze strzałkami regulacji
  regulacja: (
    <>
      <path d="M20 12a8 8 0 0 1-13.7 5.6" />
      <path d="M4 12a8 8 0 0 1 13.7-5.6" />
      <path d="M17.9 3.6v2.9H15M6.1 20.4v-2.9H9" />
      <circle cx="15.6" cy="12" r="1.1" />
      <circle cx="13.8" cy="15.1" r="1.1" />
      <circle cx="10.2" cy="15.1" r="1.1" />
      <circle cx="8.4" cy="12" r="1.1" />
      <circle cx="10.2" cy="8.9" r="1.1" />
      <circle cx="13.8" cy="8.9" r="1.1" />
    </>
  ),
  // pudełko z kokardą
  pudelko: (
    <>
      <path d="M3.8 9.8h16.4v3.8H3.8Z" />
      <path d="M5 13.6V21h14v-7.4M12 9.8V21" />
      <path d="M12 9.8C10.6 6.4 7 6.2 7 8.2c0 1.2 1.7 1.6 5 1.6ZM12 9.8c1.4-3.4 5-3.6 5-1.6 0 1.2-1.7 1.6-5 1.6Z" />
    </>
  ),
  // iskierka
  blask: (
    <>
      <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" />
      <path d="M18.5 15.5c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5Z" />
    </>
  ),
  tak: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  nie: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
};

export function Ikona({ id, className }: { id: IkonaPielegnacji; className?: string }) {
  return (
    <svg {...base} className={className}>
      {KSZTALTY[id]}
    </svg>
  );
}
