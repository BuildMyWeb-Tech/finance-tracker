/**
 * PlanPage — Smart daily spending dashboard
 */
import { useState, useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { useAppData } from '@/hooks/useAppData';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  CalendarClock, Edit3, Check, X, Plus, Trash2,
  TrendingUp, TrendingDown, Zap, Target, AlertCircle,
  ArrowUpRight, ArrowDownRight, Flame, CheckCircle2,
} from 'lucide-react';

const fmt  = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;
const fmtS = (n: number) => (n >= 0 ? `+₹${n.toLocaleString('en-IN')}` : `-₹${Math.abs(n).toLocaleString('en-IN')}`);

function daysUntilPayday(paydayDate: number): number {
  const today = new Date();
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), paydayDate);
  if (thisMonth > today) return Math.ceil((thisMonth.getTime() - today.getTime()) / 86400000);
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, paydayDate);
  return Math.ceil((nextMonth.getTime() - today.getTime()) / 86400000);
}

function getWeekStart(): Date {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function PlanPage() {
  const { state, addRecurring, deleteRecurring, setPaydayDate } = useFinance();
  const { expenseCategoriesByGroup, incomeCategoriesByGroup } = useAppData();
  const expenseCategories = Object.values(expenseCategoriesByGroup).flat().sort();
  const incomeCategories  = Object.values(incomeCategoriesByGroup).flat().sort();

  const paydayDate = state.paydayDate ?? 1;
  const [editingPayday, setEditingPayday] = useState(false);
  const [paydayInput, setPaydayInput] = useState(String(paydayDate));
  const [addingBill, setAddingBill] = useState(false);
  const [billForm, setBillForm] = useState({ category: '', amount: '', dayOfMonth: '1', notes: '', type: 'expense' as 'expense' | 'income' });

  const today    = new Date();
  const year     = today.getFullYear();
  const month    = today.getMonth() + 1;
  const todayDay = today.getDate();
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPct = Math.round((todayDay / daysInMonth) * 100);

  // This month's transactions
  const monthTxns = useMemo(() =>
    state.transactions.filter(t => t.year === year && t.month === month),
  [state.transactions, year, month]);

  // Today's transactions
  const todayStr  = today.toISOString().slice(0, 10);
  const todayTxns = useMemo(() =>
    monthTxns.filter(t => t.date === todayStr),
  [monthTxns, todayStr]);

  // This week's transactions
  const weekStart = getWeekStart();
  const weekTxns  = useMemo(() =>
    monthTxns.filter(t => new Date(t.date) >= weekStart),
  [monthTxns]);

  const totalMonthExp   = useMemo(() => monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0), [monthTxns]);
  const totalMonthInc   = useMemo(() => monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0), [monthTxns]);
  const todayExp        = useMemo(() => todayTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0), [todayTxns]);
  const weekExp         = useMemo(() => weekTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0), [weekTxns]);

  // Budget & income plan from settings
  const totalBudget   = (state.expenseSources ?? []).reduce((s, r) => s + r.defaultBudget, 0);
  const totalExpected = (state.incomeSources  ?? []).reduce((s, r) => s + r.defaultExpected, 0);

  // Safe to spend
  const daysLeft    = Math.max(1, daysUntilPayday(paydayDate));
  const budgetLeft  = Math.max(0, totalBudget - totalMonthExp);
  const safeToday   = totalBudget > 0 ? Math.max(0, Math.floor(budgetLeft / daysLeft)) : 0;

  // Daily avg spend so far
  const daysElapsed  = Math.max(1, todayDay);
  const dailyAvgExp  = Math.round(totalMonthExp / daysElapsed);
  const dailyBudget  = totalBudget > 0 ? Math.round(totalBudget / daysInMonth) : 0;
  const pace         = dailyBudget > 0 ? (dailyAvgExp / dailyBudget) : 0;
  const paceLabel    = pace <= 0.85 ? 'Under budget 🎉' : pace <= 1.05 ? 'On track ✓' : pace <= 1.3 ? 'Slightly over ⚠️' : 'Over budget 🔴';
  const paceColor    = pace <= 0.85 ? 'text-emerald-400' : pace <= 1.05 ? 'text-emerald-300' : pace <= 1.3 ? 'text-amber-400' : 'text-rose-400';

  // Month-end forecast
  const projectedExp  = dailyAvgExp * daysInMonth;
  const projectedSave = totalExpected - projectedExp;

  // Budget usage %
  const budgetUsedPct = totalBudget > 0 ? Math.min(100, Math.round((totalMonthExp / totalBudget) * 100)) : 0;
  const incomeRecvPct = totalExpected > 0 ? Math.min(100, Math.round((totalMonthInc / totalExpected) * 100)) : 0;

  // Top spending categories
  const categoryTotals = useMemo(() => {
    const map: Record<string, number> = {};
    monthTxns.filter(t => t.type === 'expense').forEach(t => {
      map[t.category] = (map[t.category] ?? 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [monthTxns]);

  // Upcoming bills from recurringEntries
  const bills = useMemo(() =>
    (state.recurringEntries ?? [])
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth),
  [state.recurringEntries]);

  const billsDueSoon = bills.filter(b => b.type === 'expense' && b.dayOfMonth >= todayDay && b.dayOfMonth <= todayDay + 7);
  const billsOverdue = bills.filter(b => b.type === 'expense' && b.dayOfMonth < todayDay);

  // Pending income (expected but not yet received category match)
  const receivedCategories = new Set(monthTxns.filter(t => t.type === 'income').map(t => t.category));
  const pendingIncome = (state.incomeSources ?? []).filter(s => !receivedCategories.has(s.name));

  const savePayday = async () => {
    const d = Math.max(1, Math.min(31, Number(paydayInput) || 1));
    await setPaydayDate(d);
    setEditingPayday(false);
    toast.success(`Payday set to ${d}th`);
  };

  const saveBill = async () => {
    if (!billForm.category || !billForm.amount) { toast.error('Category and amount required'); return; }
    await addRecurring({
      person: (state.customPersons?.[0] ?? 'Ajai') as any,
      type: billForm.type as any,
      category: billForm.category,
      amount: Number(billForm.amount),
      paymentMode: 'cash' as any,
      notes: billForm.notes,
      dayOfMonth: Number(billForm.dayOfMonth) || 1,
    });
    toast.success('Bill added');
    setAddingBill(false);
    setBillForm({ category: '', amount: '', dayOfMonth: '1', notes: '', type: 'expense' });
  };

  const categories = billForm.type === 'expense' ? expenseCategories : incomeCategories;

  return (
    <div className="pb-24 pt-4 px-3 max-w-lg mx-auto space-y-4 animate-fade-in">

      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight">Plan</h1>
        <span className="text-[11px] text-muted-foreground">{today.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      </div>

      {/* ── Safe to Spend ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a2e1a] to-[#0f1a0f] border border-emerald-500/20 p-5">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-emerald-500/10 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold text-emerald-400/70 uppercase tracking-widest mb-1">Safe to spend today</p>
          <p className={cn('text-4xl font-bold tracking-tight', safeToday > 0 ? 'text-emerald-300' : 'text-white/40')}>
            {totalBudget > 0 ? fmt(safeToday) : '—'}
          </p>
          {totalBudget > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-white/[0.08] text-xs text-white/50">
              <span>{fmt(budgetLeft)} left</span>
              <span className="text-white/20">•</span>
              <span>{daysLeft}d to payday</span>
              <span className="text-white/20">•</span>
              <span>{fmt(totalMonthExp)} spent</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Payday ── */}
      <div className="surface p-3 rounded-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#C9A84C]/15 flex items-center justify-center">
            <CalendarClock className="h-3.5 w-3.5 text-[#C9A84C]" />
          </div>
          <div>
            <p className="text-xs font-semibold">Payday · {paydayDate}th every month</p>
            <p className="text-[11px] text-muted-foreground">{daysLeft === 1 ? 'Tomorrow!' : `${daysLeft} days away`}</p>
          </div>
        </div>
        {editingPayday ? (
          <div className="flex items-center gap-1.5">
            <Input type="number" value={paydayInput} onChange={e => setPaydayInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && savePayday()}
              className="w-14 h-7 text-xs text-center" min={1} max={31} />
            <button onClick={savePayday} className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 hover:bg-emerald-500/25">
              <Check className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setEditingPayday(false)} className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/40 hover:bg-white/10">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button onClick={() => { setPaydayInput(String(paydayDate)); setEditingPayday(true); }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <Edit3 className="h-3 w-3" /> Edit
          </button>
        )}
      </div>

      {/* ── Daily Spending Pulse ── */}
      <div className="surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold">Daily Spending Pulse</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-muted/30 rounded-xl p-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Today</p>
            <p className={cn('text-sm font-bold tabular-nums', todayExp > safeToday && safeToday > 0 ? 'text-rose-400' : 'text-foreground')}>{fmt(todayExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">{todayTxns.filter(t => t.type === 'expense').length} txns</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">This Week</p>
            <p className="text-sm font-bold tabular-nums">{fmt(weekExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">{weekTxns.filter(t => t.type === 'expense').length} txns</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Daily Avg</p>
            <p className={cn('text-sm font-bold tabular-nums', dailyAvgExp > dailyBudget && dailyBudget > 0 ? 'text-rose-400' : 'text-foreground')}>{fmt(dailyAvgExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">budget {fmt(dailyBudget)}</p>
          </div>
        </div>
      </div>

      {/* ── Spending Pace ── */}
      {totalBudget > 0 && (
        <div className="surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-orange-400" />
              <h2 className="text-sm font-semibold">Spending Pace</h2>
            </div>
            <span className={cn('text-xs font-semibold', paceColor)}>{paceLabel}</span>
          </div>
          {/* Budget bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Budget used</span>
              <span>{budgetUsedPct}% · {fmt(totalMonthExp)} of {fmt(totalBudget)}</span>
            </div>
            <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all', budgetUsedPct > 100 ? 'bg-rose-500' : budgetUsedPct > 80 ? 'bg-amber-500' : 'bg-emerald-500')}
                style={{ width: `${Math.min(100, budgetUsedPct)}%` }}
              />
            </div>
          </div>
          {/* Month progress bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Month progress</span>
              <span>{monthPct}% · Day {todayDay} of {daysInMonth}</span>
            </div>
            <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
              <div className="h-full rounded-full bg-blue-500/60 transition-all" style={{ width: `${monthPct}%` }} />
            </div>
          </div>
          {budgetUsedPct > monthPct + 10 && (
            <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-300">You've used {budgetUsedPct}% of budget but only {monthPct}% of month is done. Slow down!</p>
            </div>
          )}
          {budgetUsedPct <= monthPct - 10 && totalMonthExp > 0 && (
            <div className="flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-emerald-300">Great! Spending is well within budget for this point in the month.</p>
            </div>
          )}
        </div>
      )}

      {/* ── Month-end Forecast ── */}
      {totalBudget > 0 && totalMonthExp > 0 && (
        <div className="surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold">Month-end Forecast</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-muted/30 rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground mb-1">Projected Spend</p>
              <p className={cn('text-sm font-bold tabular-nums', projectedExp > totalBudget ? 'text-rose-400' : 'text-foreground')}>{fmt(projectedExp)}</p>
              <p className="text-[9px] text-muted-foreground mt-0.5">at current pace</p>
            </div>
            <div className="bg-muted/30 rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground mb-1">Projected Savings</p>
              <p className={cn('text-sm font-bold tabular-nums', projectedSave >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtS(projectedSave)}</p>
              <p className="text-[9px] text-muted-foreground mt-0.5">income − projected spend</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/20 rounded-xl px-3 py-2">
            {projectedExp > totalBudget
              ? <><ArrowUpRight className="h-3.5 w-3.5 text-rose-400 shrink-0" />Overspend by {fmt(projectedExp - totalBudget)} if pace continues</>
              : <><ArrowDownRight className="h-3.5 w-3.5 text-emerald-400 shrink-0" />Save {fmt(totalBudget - projectedExp)} vs budget if pace continues</>
            }
          </div>
        </div>
      )}

      {/* ── Income Status ── */}
      {(state.incomeSources ?? []).length > 0 && (
        <div className="surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold">Income Status</h2>
            </div>
            <span className="text-xs text-muted-foreground">{fmt(totalMonthInc)} of {fmt(totalExpected)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${incomeRecvPct}%` }} />
          </div>
          {pendingIncome.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pending</p>
              {pendingIncome.map(s => (
                <div key={s.id} className="flex items-center justify-between py-1.5 border-b border-border/20 last:border-0">
                  <span className="text-xs text-amber-400/80">⏳ {s.name}</span>
                  <span className="text-xs tabular-nums font-semibold text-amber-400">{fmt(s.defaultExpected)}</span>
                </div>
              ))}
            </div>
          )}
          {pendingIncome.length === 0 && totalExpected > 0 && (
            <p className="text-xs text-emerald-400">✓ All income sources received this month</p>
          )}
        </div>
      )}

      {/* ── Top Spending Categories ── */}
      {categoryTotals.length > 0 && (
        <div className="surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-semibold">Top Spending This Month</h2>
          </div>
          <div className="space-y-2">
            {categoryTotals.map(([cat, amt], i) => {
              const pct = totalMonthExp > 0 ? Math.round((amt / totalMonthExp) * 100) : 0;
              const budgetForCat = (state.expenseSources ?? []).find(s => s.name === cat)?.defaultBudget ?? 0;
              const overBudget = budgetForCat > 0 && amt > budgetForCat;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground w-3">{i + 1}.</span>
                      <span className={cn('font-medium', overBudget ? 'text-rose-400' : '')}>{cat}</span>
                      {overBudget && <span className="text-[9px] text-rose-400 bg-rose-500/10 px-1 rounded">over</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-[10px]">{pct}%</span>
                      <span className="font-semibold tabular-nums">{fmt(amt)}</span>
                    </div>
                  </div>
                  <div className="h-1 rounded-full bg-muted/40 overflow-hidden">
                    <div
                      className={cn('h-full rounded-full', overBudget ? 'bg-rose-500' : i === 0 ? 'bg-amber-500' : 'bg-blue-500/60')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Upcoming Bills ── */}
      <div className="surface rounded-2xl overflow-hidden">
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#C9A84C]" />
            <h2 className="text-sm font-semibold">Upcoming Bills</h2>
          </div>
          <button
            onClick={() => setAddingBill(true)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>

        {billsOverdue.length > 0 && (
          <div className="px-4 pb-2">
            <p className="text-[10px] text-rose-400 uppercase tracking-wide mb-1.5">Overdue</p>
            {billsOverdue.map(b => (
              <div key={b.id} className="flex items-center justify-between py-2 border-b border-border/20">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-500/20 flex items-center justify-center text-rose-400 text-[10px] font-bold">{b.dayOfMonth}</div>
                  <div>
                    <p className="text-xs font-medium">{b.category}</p>
                    <p className="text-[10px] text-rose-400">Overdue (was {b.dayOfMonth}th)</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-rose-400 tabular-nums">{fmt(b.amount)}</span>
                  <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                    className="w-6 h-6 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400/60 hover:text-rose-400">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {billsDueSoon.length > 0 ? (
          <div className="divide-y divide-border/30">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide px-4 pb-1.5">Next 7 days</p>
            {billsDueSoon.map(b => {
              const daysAway = b.dayOfMonth - todayDay;
              return (
                <div key={b.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold',
                      daysAway === 0 ? 'bg-rose-500/20 text-rose-400' :
                      daysAway <= 2 ? 'bg-amber-500/15 text-amber-400' : 'bg-muted/40 text-muted-foreground',
                    )}>
                      {b.dayOfMonth}
                    </div>
                    <div>
                      <p className="text-xs font-medium">{b.category}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {daysAway === 0 ? 'Today!' : daysAway === 1 ? 'Tomorrow' : `in ${daysAway} days`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-rose-400 tabular-nums">{fmt(b.amount)}</span>
                    <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                      className="w-6 h-6 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400/60 hover:text-rose-400">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : bills.filter(b => b.type === 'expense').length === 0 ? (
          <p className="text-xs text-muted-foreground px-4 pb-4">No bills added yet. Tap + to add recurring bills with due dates.</p>
        ) : (
          <p className="text-xs text-muted-foreground px-4 pb-4">No bills due in the next 7 days.</p>
        )}

        {/* All bills list */}
        {bills.filter(b => b.type === 'expense' && b.dayOfMonth < todayDay && !billsOverdue.includes(b)).length > 0 && (
          <div className="border-t border-border/30 px-4 pt-2 pb-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Paid this month</p>
            {bills.filter(b => b.type === 'expense' && b.dayOfMonth < todayDay).map(b => (
              <div key={b.id} className="flex items-center justify-between py-1.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500/60" />
                  <span className="text-xs text-muted-foreground">{b.category} · {b.dayOfMonth}th</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground">{fmt(b.amount)}</span>
                  <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                    className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground/40 hover:text-rose-400">
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add Bill Modal ── */}
      {addingBill && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setAddingBill(false)} />
          <div className="relative w-full max-w-lg bg-[#111613] border border-white/[0.08] rounded-t-3xl p-5 space-y-4 animate-slide-up">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-2" />
            <h3 className="text-base font-semibold">Add recurring bill</h3>

            {/* Type toggle */}
            <div className="flex gap-2">
              {(['expense', 'income'] as const).map(t => (
                <button key={t}
                  onClick={() => setBillForm(f => ({ ...f, type: t, category: '' }))}
                  className={cn('flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all border',
                    billForm.type === t
                      ? t === 'expense' ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-white/5 text-white/40 border-transparent')}>
                  {t === 'expense' ? '💸 Bill / Expense' : '💰 Income'}
                </button>
              ))}
            </div>

            {/* Category chips — scrollable */}
            <div>
              <label className="text-[11px] text-muted-foreground mb-2 block">Category</label>
              {billForm.category && (
                <div className="mb-2 flex items-center gap-2 bg-[#C9A84C]/15 border border-[#C9A84C]/30 rounded-xl px-3 py-2">
                  <span className="text-sm font-semibold text-[#C9A84C]">{billForm.category}</span>
                  <button onClick={() => setBillForm(f => ({ ...f, category: '' }))} className="ml-auto text-muted-foreground hover:text-foreground">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                {categories.map(c => (
                  <button key={c}
                    onClick={() => setBillForm(f => ({ ...f, category: c }))}
                    className={cn('px-2.5 py-1 rounded-lg text-xs border transition-all',
                      billForm.category === c
                        ? 'bg-[#C9A84C]/20 text-[#C9A84C] border-[#C9A84C]/40'
                        : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10')}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Amount + Day */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Amount (₹)</label>
                <Input type="number" value={billForm.amount}
                  onChange={e => setBillForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0" className="bg-white/5 border-white/10" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Due day</label>
                <Input type="number" value={billForm.dayOfMonth}
                  onChange={e => setBillForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                  min={1} max={31} placeholder="1–31" className="bg-white/5 border-white/10" />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-[11px] text-muted-foreground mb-1.5 block">Notes (optional)</label>
              <Input value={billForm.notes}
                onChange={e => setBillForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="e.g. HDFC EMI, Gas cylinder…"
                className="bg-white/5 border-white/10" />
            </div>

            <Button onClick={saveBill} className="w-full gradient-gold text-[#0f1310] font-semibold h-11">
              Add Bill
            </Button>
          </div>
        </div>
      )}

    </div>
  );
}
