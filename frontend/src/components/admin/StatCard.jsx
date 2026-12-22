import { Link } from 'react-router-dom';

export default function StatCard({ label, value, sub, to }) {
  const content = (
    <>
      <p className="font-mono text-xs uppercase tracking-wideish text-char/50">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold text-char">{value}</p>
      {sub && <p className="mt-1 font-mono text-xs text-char/50">{sub}</p>}
      {to && (
        <span className="mt-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-wideish text-char/45 transition-colors group-hover:text-ember">
          Open section <span aria-hidden="true">&gt;</span>
        </span>
      )}
    </>
  );

  const className = `rounded-2xl border border-graphite/10 bg-mist p-5 ${
    to ? 'group block transition duration-200 hover:-translate-y-0.5 hover:border-ember/30 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember' : ''
  }`;

  return to ? (
    <Link to={to} aria-label={`View ${label.toLowerCase()}`} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
