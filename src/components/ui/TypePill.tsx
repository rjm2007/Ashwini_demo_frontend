'use client';

const TYPE_MAP: Record<string, { label: string; bg: string; color: string }> = {
  warranty: { label: 'Warranty', bg: 'var(--neu-bg)', color: 'var(--text-secondary)' },
  warranty_certificate: { label: 'Warranty certificate', bg: 'var(--neu-bg)', color: 'var(--text-secondary)' },
  coverage_code_table: { label: 'Coverage codes', bg: 'var(--neu-bg)', color: 'var(--text-secondary)' },
  repair_invoice: { label: 'Invoice', bg: 'var(--neu-bg)', color: 'var(--cat-terms)' },
  generic_document: { label: 'Document', bg: 'var(--bg-raised)', color: 'var(--text-muted)' },
};

export default function TypePill({ type }: { type: string }) {
  const t = TYPE_MAP[type] || TYPE_MAP.generic_document;
  return (
    <span style={{
      fontSize: 12, fontWeight: 500,
      background: t.bg, color: t.color,
      borderRadius: 6, padding: '2px 8px',
      whiteSpace: 'nowrap',
    }}>
      {t.label}
    </span>
  );
}
