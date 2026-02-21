const VERDICTS: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  TRUE:        { label: 'True',        color: '#16a34a', bg: '#dcfce7', icon: '✓' },
  FALSE:       { label: 'False',       color: '#dc2626', bg: '#fee2e2', icon: '✗' },
  MISLEADING:  { label: 'Misleading',  color: '#d97706', bg: '#fef3c7', icon: '⚠' },
  UNVERIFIED:  { label: 'Unverified',  color: '#2563eb', bg: '#dbeafe', icon: '?' },
  SATIRE:      { label: 'Satire',      color: '#7c3aed', bg: '#ede9fe', icon: '☺' },
};

interface Props {
  verdict: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function VerdictBadge({ verdict, size = 'md' }: Props) {
  const v = VERDICTS[verdict] || VERDICTS.UNVERIFIED;
  const s = {
    sm: 'px-3 py-1 text-xs gap-1.5',
    md: 'px-5 py-2 text-sm gap-2',
    lg: 'px-8 py-3 text-xl gap-2',
  }[size];

  return (
    <span
      className={`inline-flex items-center rounded-full font-extrabold tracking-wide ${s}`}
      style={{ background: v.bg, color: v.color, border: `2px solid ${v.color}20` }}
    >
      <span>{v.icon}</span>
      {v.label}
    </span>
  );
}
