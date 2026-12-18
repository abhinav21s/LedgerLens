import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="LedgerLens home">
      <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#154438" />
        <g
          fill="none"
          stroke="#c9ef92"
          strokeWidth="2.1"
          strokeLinejoin="round"
        >
          <path d="m6 14 12-7 12 7-12 7z" />
          <path d="m6 19 12 7 12-7M6 24l12 7 12-7" />
        </g>
      </svg>
      <span>LedgerLens</span>
    </Link>
  );
}
