export function ProgressBar({
  percent = 0,
  color = 'var(--accent)',
  height = 8,
}: {
  percent?: number;
  color?: string;
  height?: number;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      className="progress-bar-track"
      style={{
        width: '100%',
        height: `${height}px`,
        background: 'var(--bg-surface-soft, rgba(0,0,0,0.06))',
        borderRadius: '999px',
        overflow: 'hidden',
      }}
    >
      <div
        className="progress-bar-fill"
        style={{
          width: `${clamped}%`,
          height: '100%',
          background: color,
          borderRadius: '999px',
          transition: 'width 0.3s ease',
        }}
      />
    </div>
  );
}
