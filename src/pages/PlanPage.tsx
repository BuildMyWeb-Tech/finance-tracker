/**
 * PlanPage — Payday planning, recurring bills, safe-to-spend overview
 */
import { useState, useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { useAppData } from '@/hooks/useAppData';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  CalendarClock, Plus, Trash2, Edit3, Check, X,
  Repeat, TrendingDown, Wallet, ChevronRight,
} from 'lucide-react';

const fmt = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;

function daysUntilPayday(paydayDate: number): number {
  const today = new Date();
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), paydayDate);
  if (thisMonth > today) {
    return Math.ceil((thisMonth.getTime() - today.getTime()) / 86400000);
  }
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, paydayDate);
  return Math.ceil((nextMonth.getTime() - today.getTime()) / 86400000);
}

function daysInMonth(): number {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

function dayOfMonth(): number {
  return new Date().getDate();
}

export default function PlanPage() {
  const { state, addRecurring, deleteRecurring, setPaydayDate } = useFinance();
  const { accounts, persons, incomeCategoriesByGroup, expenseCategoriesByGroup } = useAppData();
  const expenseCategories = Object.values(expenseCategoriesByGroup).flat();
  const incomeCategories  = Object.values(incomeCategoriesByGroup).flat();

  const paydayDate = state.paydayDate ?? 1;
  const [editingPayday, setEditingPayday] = useState(false);
  const [paydayInput, setPaydayInput] = useState(String(paydayDate));

  // Recurring entries split by type
  const recurringExpenses = (state.recurringEntries ?? []).filter(r => r.type === 'expense');
  const recurringIncome   = (state.recurringEntries ?? []).filter(r => r.type === 'income');

  // This month's actual expenses so far
  const today = new Date();
  const thisMonthExpenses = useMemo(() =>
    state.transactions
      .filter(t => t.type === 'expense' && t.year === today.getFullYear() && t.month === today.getMonth() + 1)
      .reduce((s, t) => s + t.amount, 0),
  [state.transactions]);

  // Budget remaining
  const totalBudget = state.overallBudget ?? 0;
  const remaining = totalBudget > 0 ? Math.max(0, totalBudget - thisMonthExpenses) : 0;

  // Safe to spend today
  const daysLeft = Math.max(1, daysUntilPayday(paydayDate));
  const safeToday = totalBudget > 0 ? Math.max(0, Math.floor(remaining / daysLeft)) : 0;

  // Bills due this month (day >= today)
  const billsDue = recurringExpenses
    .filter(r => r.dayOfMonth >= dayOfMonth())
    .sort((a, b) => a.dayOfMonth - b.dayOfMonth);

  // Add form state
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    type: 'expense' as 'expense' | 'income',
    category: '',
    amount: '',
    dayOfMonth: String(dayOfMonth()),
    notes: '',
    person: persons[0] ?? 'Ajai',
  });
  const [editId, setEditId] = useState<string | null>(null);

  const savePayday = async () => {
    const d = Math.max(1, Math.min(31, Number(paydayInput) || 1));
    await setPaydayDate(d);
    setEditingPayday(false);
    toast.success(`Payday set to ${d}th of every month`);
  };

  const startEdit = (r: (typeof state.recurringEntries)[0]) => {
    setForm({
      type: r.type as 'expense' | 'income',
      category: r.category,
      amount: String(r.amount),
      dayOfMonth: String(r.dayOfMonth),
      notes: r.notes,
      person: r.person,
    });
    setEditId(r.id);
    setAdding(true);
  };

  const saveEntry = async () => {
    if (!form.category || !form.amount) {
      toast.error('Category and amount are required');
      return;
    }
    const entry = {
      person: form.person as any,
      type: form.type as any,
      category: form.category,
      amount: Number(form.amount),
      paymentMode: 'cash' as any,
      notes: form.notes,
      dayOfMonth: Number(form.dayOfMonth) || 1,
    };
    if (editId) {
      await deleteRecurring(editId);
      await addRecurring(entry);
      toast.success('Updated');
    } else {
      await addRecurring(entry);
      toast.success('Added to plan');
    }
    setAdding(false);
    setEditId(null);
    setForm({ type: 'expense', category: '', amount: '', dayOfMonth: String(dayOfMonth()), notes: '', person: persons[0] ?? 'Ajai' });
  };

  const categories = form.type === 'expense' ? expenseCategories : incomeCategories;

  const totalPlannedExpenses = recurringExpenses.reduce((s, r) => s + r.amount, 0);
  const totalPlannedIncome   = recurringIncome.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="pb-24 pt-4 px-3 max-w-lg mx-auto space-y-4 animate-fade-in">

      {/* Page title */}
      <h1 className="text-lg font-bold tracking-tight">Plan</h1>

      {/* ── Safe to Spend Today ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a2e1a] to-[#0f1a0f] border border-emerald-500/20 p-5">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-emerald-500/10 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold text-emerald-400/70 uppercase tracking-widest mb-1">
            Safe to spend today
          </p>
          <p className={cn(
            'text-4xl font-bold tracking-tight',
            safeToday > 0 ? 'text-emerald-300' : 'text-white/40',
          )}>
            {totalBudget > 0 ? fmt(safeToday) : '—'}
          </p>
          {totalBudget > 0 && (
            <div className="flex gap-4 mt-3 pt-3 border-t border-white/[0.08] text-xs text-white/50">
              <span>{fmt(remaining)} left</span>
              <span className="text-white/20">•</span>
              <span>{daysLeft} days to payday</span>
              <span className="text-white/20">•</span>
              <span>{fmt(thisMonthExpenses)} spent</span>
            </div>
          )}
          {totalBudget === 0 && (
            <p className="text-xs text-white/40 mt-2">
              Set an overall budget in Expenses → Budget Cap to enable this
            </p>
          )}
        </div>
      </div>

      {/* ── Payday Setting ── */}
      <div className="surface p-4 rounded-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#C9A84C]/15 flex items-center justify-center">
            <CalendarClock className="h-4 w-4 text-[#C9A84C]" />
          </div>
          <div>
            <p className="text-sm font-semibold">Payday</p>
            <p className="text-[11px] text-muted-foreground">
              {daysLeft === 1 ? 'Tomorrow!' : `${daysLeft} days away`} · {paydayDate}th every month
            </p>
          </div>
        </div>
        {editingPayday ? (
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              value={paydayInput}
              onChange={e => setPaydayInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && savePayday()}
              className="w-16 h-7 text-xs text-center"
              min={1} max={31}
            />
            <button onClick={savePayday} className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 hover:bg-emerald-500/25 transition-all">
              <Check className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setEditingPayday(false)} className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/40 hover:bg-white/10 transition-all">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setPaydayInput(String(paydayDate)); setEditingPayday(true); }}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          >
            <Edit3 className="h-3 w-3" /> Edit
          </button>
        )}
      </div>

      {/* ── Summary strip ── */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="surface p-3 rounded-xl">
          <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wide">Planned Income</p>
          <p className="text-base font-bold text-emerald-400 tabular-nums">{fmt(totalPlannedIncome)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{recurringIncome.length} entries</p>
        </div>
        <div className="surface p-3 rounded-xl">
          <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wide">Planned Bills</p>
          <p className="text-base font-bold text-rose-400 tabular-nums">{fmt(totalPlannedExpenses)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{recurringExpenses.length} entries</p>
        </div>
      </div>

      {/* ── Bills due soon ── */}
      {billsDue.length > 0 && (
        <div className="surface rounded-2xl overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#C9A84C]" />
            <h2 className="text-sm font-semibold">Due this month</h2>
          </div>
          <div className="divide-y divide-border/30">
            {billsDue.map(r => {
              const daysAway = r.dayOfMonth - dayOfMonth();
              return (
                <div key={r.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      'w-8 h-8 rounded-lg flex flex-col items-center justify-center text-center shrink-0',
                      daysAway === 0 ? 'bg-rose-500/20 text-rose-400' :
                      daysAway <= 3 ? 'bg-amber-500/15 text-amber-400' : 'bg-muted/40 text-muted-foreground',
                    )}>
                      <span className="text-[9px] font-bold leading-none">{r.dayOfMonth}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{r.category}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {daysAway === 0 ? 'Today!' : daysAway === 1 ? 'Tomorrow' : `in ${daysAway} days`}
                        {r.notes ? ` · ${r.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-rose-400 tabular-nums shrink-0">{fmt(r.amount)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Recurring Entries List ── */}
      {['expense', 'income'].map(type => {
        const list = type === 'expense' ? recurringExpenses : recurringIncome;
        if (list.length === 0) return null;
        return (
          <div key={type} className="surface rounded-2xl overflow-hidden">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <Repeat className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold capitalize">Recurring {type}s</h2>
            </div>
            <div className="divide-y divide-border/30">
              {list.map(r => (
                <div key={r.id} className="flex items-center justify-between px-4 py-3 gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{r.category}</p>
                    <p className="text-[10px] text-muted-foreground">
                      Day {r.dayOfMonth} · {r.person}{r.notes ? ` · ${r.notes}` : ''}
                    </p>
                  </div>
                  <span className={cn(
                    'text-sm font-bold tabular-nums shrink-0',
                    type === 'expense' ? 'text-rose-400' : 'text-emerald-400',
                  )}>
                    {fmt(r.amount)}
                  </span>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => startEdit(r)}
                      className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      onClick={async () => { await deleteRecurring(r.id); toast.success('Removed'); }}
                      className="w-7 h-7 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400/60 hover:text-rose-400 hover:bg-rose-500/20 transition-all"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* ── Add / Edit Form ── */}
      {adding && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setAdding(false); setEditId(null); }} />
          <div className="relative w-full max-w-lg bg-[#111613] border border-white/[0.08] rounded-t-3xl p-5 space-y-4 animate-slide-up">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-2" />
            <h3 className="text-base font-semibold">{editId ? 'Edit' : 'Add'} recurring entry</h3>

            {/* Type toggle */}
            <div className="flex gap-2">
              {(['expense', 'income'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setForm(f => ({ ...f, type: t, category: '' }))}
                  className={cn(
                    'flex-1 py-2 rounded-xl text-xs font-semibold transition-all',
                    form.type === t
                      ? t === 'expense' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-white/5 text-white/40 border border-transparent',
                  )}
                >
                  {t === 'expense' ? 'Bill / Expense' : 'Income'}
                </button>
              ))}
            </div>

            {/* Category */}
            <div>
              <label className="text-[11px] text-muted-foreground mb-1.5 block">Category</label>
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground"
              >
                <option value="">Select…</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Amount */}
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Amount (₹)</label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0"
                  className="bg-white/5 border-white/10"
                />
              </div>
              {/* Day */}
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Day of month</label>
                <Input
                  type="number"
                  value={form.dayOfMonth}
                  onChange={e => setForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                  min={1} max={31}
                  className="bg-white/5 border-white/10"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-[11px] text-muted-foreground mb-1.5 block">Notes (optional)</label>
              <Input
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="e.g. EMI, rent…"
                className="bg-white/5 border-white/10"
              />
            </div>

            <Button onClick={saveEntry} className="w-full gradient-gold text-[#0f1310] font-semibold">
              {editId ? 'Save changes' : 'Add to plan'}
            </Button>
          </div>
        </div>
      )}

      {/* Add button */}
      <button
        onClick={() => { setAdding(true); setEditId(null); }}
        className="flex items-center gap-2 w-full justify-center py-3 rounded-2xl border border-dashed border-white/15 text-sm text-white/40 hover:text-white/70 hover:border-white/30 transition-all"
      >
        <Plus className="h-4 w-4" /> Add recurring entry
      </button>

    </div>
  );
}
