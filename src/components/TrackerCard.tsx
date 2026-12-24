import { useState } from 'react';
import { Check, Edit3, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

interface TrackerCardProps {
  title: string;
  icon: React.ReactNode;
  inputLabel: string;
  value: number;
  onSave: (amount: number) => Promise<void>;
  entriesTotal: number;
  entriesCount: number;
}

/** An amount you type in yourself, next to the all-time total of matching transactions. */
export default function TrackerCard({ title, icon, inputLabel, value, onSave, entriesTotal, entriesCount }: TrackerCardProps) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');

  const save = async () => { setEditing(false); await onSave(Number(input) || 0); };

  return (
    <div className="surface rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        {editing ? (
          <div className="flex items-center gap-1.5">
            <Input type="number" autoFocus value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && save()} className="w-28 h-7 text-xs text-center" placeholder="₹ amount" />
            <button onClick={save} className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-500"><Check className="h-3.5 w-3.5" /></button>
            <button onClick={() => setEditing(false)} className="w-7 h-7 rounded-lg bg-muted/40 flex items-center justify-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
          </div>
        ) : (
          <button onClick={() => { setInput(value ? String(value) : ''); setEditing(true); }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <Edit3 className="h-3 w-3" /> Edit
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-muted/30 rounded-xl p-3">
          <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">{inputLabel}</p>
          <p className="text-sm font-bold tabular-nums">{fmt(value)}</p>
          <p className="text-[9px] text-muted-foreground">entered by you</p>
        </div>
        <div className="bg-muted/30 rounded-xl p-3">
          <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Entries, all time</p>
          <p className="text-sm font-bold tabular-nums">{fmt(entriesTotal)}</p>
          <p className="text-[9px] text-muted-foreground">{entriesCount} transaction{entriesCount === 1 ? '' : 's'}</p>
        </div>
      </div>
    </div>
  );
}
