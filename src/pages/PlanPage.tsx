/**
 * PlanPage — Monthly plan synced from Settings income/expense sources
 */
import { useState, useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import {
  CalendarClock, Edit3, Check, X,
  TrendingUp, TrendingDown, Wallet,
} from 'lucide-react';

const fmt  = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;
const fmtS = (n: number) => (n >= 0 ? `+${fmt(n)}` : `-${fmt(n)}`);

function daysUntilPayday(paydayDate: number): number {
  const today = new Date();
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), paydayDate);
  if (thisMonth > today) return Math.ceil((thisMonth.getTime() - today.getTime()) / 86400000);
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, paydayDate);
  return Math.ceil((nextMonth.getTime() - today.getTime()) / 86400000);
}

export default function PlanPage() {
  const { state, setPaydayDate } = useFinance();

  const paydayDate = state.paydayDate ?? 1;
  const [editingPayday, setEditingPayday] = useState(false);
  const [paydayInput, setPaydayInput] = useState(String(paydayDate));

  const today = new Date();
  const year  = today.getFullYear();
  const month = today.getMonth() + 1;

  // This month's actuals
  const thisMonthTxns = useMemo(() =>
    state.transactions.filter(t => t.year === year && t.month === month),
  [state.transactions, year, month]);

  const actualIncomeByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    thisMonthTxns.filter(t => t.type === 'income').forEach(t => {
      map[t.category] = (map[t.category] ?? 0) + t.amount;
    });
    return map;
  }, [thisMonthTxns]);

  const actualExpenseByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    thisMonthTxns.filter(t => t.type === 'expense').forEach(t => {
      map[t.category] = (map[t.category] ?? 0) + t.amount;
    });
    return map;
  }, [thisMonthTxns]);

  // Settings-sourced plan data
  const incomeSources  = state.incomeSources  ?? [];
  const expenseSources = state.expenseSources ?? [];
  const groups         = state.transactionGroups ?? [];

  // Grouped income
  const incomeGroups = useMemo(() => {
    return groups.map(g => {
      const sources = incomeSources.filter(s => s.group === g.id);
      const rows = sources.map(s => ({
        name:     s.name,
        expected: s.defaultExpected,
        actual:   actualIncomeByCategory[s.name] ?? 0,
      }));
      return { group: g, rows };
    }).filter(g => g.rows.length > 0);
  }, [groups, incomeSources, actualIncomeByCategory]);

  // Grouped expenses
  const expenseGroups = useMemo(() => {
    return groups.map(g => {
      const sources = expenseSources.filter(s => s.group === g.id);
      const rows = sources.map(s => ({
        name:     s.name,
        budget:   s.defaultBudget,
        actual:   actualExpenseByCategory[s.name] ?? 0,
      }));
      return { group: g, rows };
    }).filter(g => g.rows.length > 0);
  }, [groups, expenseSources, actualExpenseByCategory]);

  // Totals
  const totalExpected = incomeSources.reduce((s, r) => s + r.defaultExpected, 0);
  const totalActualIncome = Object.values(actualIncomeByCategory).reduce((s, v) => s + v, 0);
  const totalBudget   = expenseSources.reduce((s, r) => s + r.defaultBudget, 0);
  const totalActualExp = Object.values(actualExpenseByCategory).reduce((s, v) => s + v, 0);
  const daysLeft      = Math.max(1, daysUntilPayday(paydayDate));
  const budgetLeft    = Math.max(0, totalBudget - totalActualExp);
  const safeToday     = totalBudget > 0 ? Math.max(0, Math.floor(budgetLeft / daysLeft)) : 0;

  const savePayday = async () => {
    const d = Math.max(1, Math.min(31, Number(paydayInput) || 1));
    await setPaydayDate(d);
    setEditingPayday(false);
    toast.success(`Payday set to ${d}th of every month`);
  };

  return (
    <div className="pb-24 pt-4 px-3 max-w-lg mx-auto space-y-4 animate-fade-in">

      <h1 className="text-lg font-bold tracking-tight">Plan</h1>

      {/* ── Safe to Spend Today ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a2e1a] to-[#0f1a0f] border border-emerald-500/20 p-5">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-emerald-500/10 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold text-emerald-400/70 uppercase tracking-widest mb-1">Safe to spend today</p>
          <p className={cn('text-4xl font-bold tracking-tight', safeToday > 0 ? 'text-emerald-300' : 'text-white/40')}>
            {totalBudget > 0 ? fmt(safeToday) : '—'}
          </p>
          {totalBudget > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-white/[0.08] text-xs text-white/50">
              <span>{fmt(budgetLeft)} budget left</span>
              <span className="text-white/20">•</span>
              <span>{daysLeft} days to payday</span>
              <span className="text-white/20">•</span>
              <span>{fmt(totalActualExp)} spent</span>
            </div>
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
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingUp className="h-3 w-3 text-emerald-400" />
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Income</p>
          </div>
          <p className="text-base font-bold text-emerald-400 tabular-nums">{fmt(totalActualIncome)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">of {fmt(totalExpected)} expected</p>
        </div>
        <div className="surface p-3 rounded-xl">
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingDown className="h-3 w-3 text-rose-400" />
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Expenses</p>
          </div>
          <p className="text-base font-bold text-rose-400 tabular-nums">{fmt(totalActualExp)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">of {fmt(totalBudget)} budgeted</p>
        </div>
      </div>

      {/* ── Income Plan ── */}
      {incomeGroups.map(({ group: g, rows }) => (
        <div key={g.id} className="surface rounded-2xl overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <span className="text-base">{g.emoji}</span>
            <h2 className="text-sm font-semibold">{g.label} Income</h2>
          </div>
          {/* header */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 pb-1 text-[10px] text-muted-foreground uppercase tracking-wide">
            <span>Source</span>
            <span className="text-right w-20">Expected</span>
            <span className="text-right w-16">Actual</span>
            <span className="text-right w-16">Balance</span>
          </div>
          <div className="divide-y divide-border/30">
            {rows.map(r => {
              const bal = r.actual - r.expected;
              return (
                <div key={r.name} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-2.5 items-center">
                  <span className="text-xs truncate">{r.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground w-20 text-right">{fmt(r.expected)}</span>
                  <span className="text-xs tabular-nums text-emerald-400 w-16 text-right">{fmt(r.actual)}</span>
                  <span className={cn('text-xs tabular-nums font-semibold w-16 text-right', bal >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                    {fmtS(bal)}
                  </span>
                </div>
              );
            })}
          </div>
          {/* totals row */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-2.5 border-t border-border/40 bg-muted/20">
            <span className="text-xs font-bold">Total {g.label}</span>
            <span className="text-xs tabular-nums font-bold w-20 text-right">{fmt(rows.reduce((s, r) => s + r.expected, 0))}</span>
            <span className="text-xs tabular-nums font-bold text-emerald-400 w-16 text-right">{fmt(rows.reduce((s, r) => s + r.actual, 0))}</span>
            <span className={cn('text-xs tabular-nums font-bold w-16 text-right', rows.reduce((s, r) => s + r.actual - r.expected, 0) >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {fmtS(rows.reduce((s, r) => s + r.actual - r.expected, 0))}
            </span>
          </div>
        </div>
      ))}

      {/* ── Expense Plan ── */}
      {expenseGroups.map(({ group: g, rows }) => (
        <div key={g.id} className="surface rounded-2xl overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <span className="text-base">{g.emoji}</span>
            <h2 className="text-sm font-semibold">{g.label} Expenses</h2>
          </div>
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 pb-1 text-[10px] text-muted-foreground uppercase tracking-wide">
            <span>Category</span>
            <span className="text-right w-20">Budget</span>
            <span className="text-right w-16">Actual</span>
            <span className="text-right w-16">Balance</span>
          </div>
          <div className="divide-y divide-border/30">
            {rows.map(r => {
              const bal = r.budget - r.actual;
              return (
                <div key={r.name} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-2.5 items-center">
                  <span className="text-xs truncate">{r.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground w-20 text-right">{fmt(r.budget)}</span>
                  <span className="text-xs tabular-nums text-rose-400 w-16 text-right">{fmt(r.actual)}</span>
                  <span className={cn('text-xs tabular-nums font-semibold w-16 text-right', bal >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                    {fmtS(bal)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-2.5 border-t border-border/40 bg-muted/20">
            <span className="text-xs font-bold">Total {g.label}</span>
            <span className="text-xs tabular-nums font-bold w-20 text-right">{fmt(rows.reduce((s, r) => s + r.budget, 0))}</span>
            <span className="text-xs tabular-nums font-bold text-rose-400 w-16 text-right">{fmt(rows.reduce((s, r) => s + r.actual, 0))}</span>
            <span className={cn('text-xs tabular-nums font-bold w-16 text-right', rows.reduce((s, r) => s + r.budget - r.actual, 0) >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {fmtS(rows.reduce((s, r) => s + r.budget - r.actual, 0))}
            </span>
          </div>
        </div>
      ))}

      {incomeSources.length === 0 && expenseSources.length === 0 && (
        <div className="surface rounded-2xl p-6 text-center">
          <Wallet className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No plan data yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Go to <strong>Settings → Income Sources</strong> and <strong>Expense Sources</strong> to set up your monthly plan.</p>
        </div>
      )}

    </div>
  );
}
