/** Küçük tekil metrik kutusu (eski API korunur). Yeni kodda StatStrip tercih edilir. */
export default function EngagementCard({ icon: Icon, label, value, desc, warn }) {
  return (
    <div className="admin-card rounded-2xl border border-warm-200/70 bg-white px-4 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-warm-500">
        {Icon && <Icon size={13} className={warn ? 'text-rose-500' : 'text-warm-400'} />}
        {label}
      </div>
      <div className={`mt-0.5 text-xl font-extrabold tabular-nums ${warn ? 'text-rose-600' : 'text-charcoal-900'}`}>
        {value}
      </div>
      {desc && <div className="mt-0.5 text-[11px] text-warm-500">{desc}</div>}
    </div>
  );
}
