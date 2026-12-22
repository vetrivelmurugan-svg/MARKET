import { TrendingUp, TrendingDown, Minus, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { formatINR } from '../utils/format.js';

export function MovementBadge({ movement, compact = false }) {
  const { t } = useApp();
  const dir = movement?.direction || 'unavailable';

  if (dir === 'up') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-800 ring-1 ring-green-300">
        <TrendingUp className="h-4 w-4 shrink-0" />
        <span>▲ +{formatINR(Math.abs(movement.diff)).replace('₹', '₹')}</span>
        {!compact && movement.percentChange !== null && (
          <span className="text-xs">({Math.abs(movement.percentChange)}%)</span>
        )}
      </span>
    );
  }

  if (dir === 'down') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-red-800 ring-1 ring-red-300">
        <TrendingDown className="h-4 w-4 shrink-0" />
        <span>▼ -{formatINR(Math.abs(movement.diff)).replace('₹', '₹')}</span>
        {!compact && movement.percentChange !== null && (
          <span className="text-xs">({Math.abs(movement.percentChange)}%)</span>
        )}
      </span>
    );
  }

  if (dir === 'unchanged') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-700 ring-1 ring-slate-300">
        <Minus className="h-4 w-4 shrink-0" />
        <span>{t.priceUnchanged}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{dir === 'no_previous_data' ? t.noPreviousData : t.dataUnavailableShort}</span>
    </span>
  );
}

