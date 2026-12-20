export default function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="brand" aria-label="Fixyee Warranty">
    <svg width="36" height="30" viewBox="0 0 46 35" fill="currentColor" aria-hidden="true">
      <path d="M12 0H46L42 9H8ZM7 12H37L33 21H15L9 35H0ZM21 24H30L25 35H16Z" />
    </svg>
    {!compact && "Fixyee"}
  </span>;
}
