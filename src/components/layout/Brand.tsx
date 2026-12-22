export default function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="brand" aria-label="Warranty AI">
    <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
      <path d="M18 1 33 6.6v10.2c0 8.8-7.7 14.7-15 18.2C10.7 31.5 3 25.6 3 16.8V6.6Z" />
      <path d="m9 11.5 4.5 11.6L18 13l4.5 10.1L27 11.5" fill="none" stroke="white" strokeWidth="3.3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
    {!compact && "Warranty AI"}
  </span>;
}
