/**
 * PlanPage — Smart spending dashboard with quick recurring entries
 */
import { useState, useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { useAppData } from '@/hooks/useAppData';
import { cn } from '@/lib/utils';
import TrackerCard from '@/components/TrackerCard';
import { getTotalBalance, daysUntilPayday } from '@/lib/financial-store';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  CalendarClock, Edit3, Check, X, Plus, Trash2,
  TrendingUp, Zap, Target, AlertCircle,
  ArrowUpRight, ArrowDownRight, Flame, CheckCircle2,
  Wallet, Sparkles, BarChart3, ChevronDown, ChevronUp,
} from 'lucide-react';

const fmt  = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;
const fmtS = (n: number) => (n >= 0 ? `+₹${n.toLocaleString('en-IN')}` : `-₹${Math.abs(n).toLocaleString('en-IN')}`);

function getWeekStart(): Date {
  const d = new Date(); d.setDate(d.getDate() - d.getDay()); d.setHours(0,0,0,0); return d;
}

const ordinal = (n: number) => `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

// Pre-configured monthly bills for quick setup
const PRESET_BILLS = [
  { id: 'rent',         category: 'Rent',        amount: 22000, dayOfMonth: 7,  person: 'Ajai', notes: '' },
  { id: 'emi',          category: 'EMI',          amount: 7916,  dayOfMonth: 1,  person: 'Ajai', notes: '' },
  { id: 'recharge-aj',  category: 'Recharge',     amount: 350,   dayOfMonth: 10, person: 'Ajai', notes: 'Ajai' },
  { id: 'recharge-hr',  category: 'Recharge',     amount: 350,   dayOfMonth: 15, person: 'Hari', notes: 'Hari' },
  { id: 'rentmojo',     category: 'RentMojo',     amount: 1500,  dayOfMonth: 1,  person: 'Ajai', notes: '' },
  { id: 'ajai-parent',  category: 'Ajai Parent',  amount: 5000,  dayOfMonth: 7,  person: 'Ajai', notes: '' },
  { id: 'hari-parent',  category: 'Hari Parent',  amount: 5000,  dayOfMonth: 7,  person: 'Hari', notes: '' },
  { id: 'savings',      category: 'Savings',      amount: 5000,  dayOfMonth: 15, person: 'Ajai', notes: '' },
];

export default function PlanPage() {
  const { state, addRecurring, deleteRecurring, setPaydayDate, addTransaction, setCurrentSavings, setCurrentEmiPaid } = useFinance();
  const { expenseCategoriesByGroup, incomeCategoriesByGroup } = useAppData();
  const expenseCategories = Object.values(expenseCategoriesByGroup).flat().sort();
  const incomeCategories  = Object.values(incomeCategoriesByGroup).flat().sort();

  const paydayDate = state.paydayDate ?? 1;
  const [editingPayday, setEditingPayday] = useState(false);
  const [paydayInput,   setPaydayInput]   = useState(String(paydayDate));
  const [addingBill,    setAddingBill]     = useState(false);
  const [billForm,      setBillForm]       = useState({ category: '', amount: '', dayOfMonth: '1', notes: '', type: 'expense' as 'expense' | 'income', person: '' });
  const [showAllBills,  setShowAllBills]   = useState(false);
  const [showPresets,   setShowPresets]    = useState(false);
  const [presetEdits,   setPresetEdits]    = useState<Record<string, { amount: string; day: string }>>(
    Object.fromEntries(PRESET_BILLS.map(b => [b.id, { amount: String(b.amount), day: String(b.dayOfMonth) }]))
  );
  const [editingBill,   setEditingBill]    = useState<string | null>(null);
  const [editForm,      setEditForm]       = useState({ amount: '', dayOfMonth: '', notes: '' });

  const today      = new Date();
  const year       = today.getFullYear();
  const month      = today.getMonth() + 1;
  const todayDay   = today.getDate();
  const daysInMon  = new Date(year, month, 0).getDate();
  const monthPct   = Math.round((todayDay / daysInMon) * 100);

  // ── Transactions ──
  const monthTxns = useMemo(() => state.transactions.filter(t => t.year === year && t.month === month), [state.transactions, year, month]);
  const prevTxns  = useMemo(() => {
    const pm = month === 1 ? 12 : month - 1; const py = month === 1 ? year - 1 : year;
    return state.transactions.filter(t => t.year === py && t.month === pm);
  }, [state.transactions, year, month]);
  const todayStr  = `${year}-${String(month).padStart(2, '0')}-${String(todayDay).padStart(2, '0')}`;
  const todayTxns = useMemo(() => monthTxns.filter(t => t.date === todayStr), [monthTxns, todayStr]);
  const weekStart = getWeekStart();
  const weekTxns  = useMemo(() => monthTxns.filter(t => new Date(t.date) >= weekStart), [monthTxns]);

  const totalMonthExp  = useMemo(() => monthTxns.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0), [monthTxns]);
  const totalMonthInc  = useMemo(() => monthTxns.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0), [monthTxns]);
  const prevMonthExp   = useMemo(() => prevTxns.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0), [prevTxns]);
  const prevMonthInc   = useMemo(() => prevTxns.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0), [prevTxns]);
  const todayExp       = useMemo(() => todayTxns.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0), [todayTxns]);
  const weekExp        = useMemo(() => weekTxns.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0), [weekTxns]);

  // ── Settings plan ──
  const expSources    = state.expenseSources ?? [];
  const incSources    = state.incomeSources  ?? [];
  const totalBudget   = expSources.reduce((s,r) => s+r.defaultBudget, 0);
  const totalExpected = incSources.reduce((s,r) => s+r.defaultExpected, 0);

  // ── Safe to spend ── previous balance + income received - expenses, spread until payday
  const balance     = getTotalBalance(state.transactions, year, month, state.initialBalances, state.accountBalances);
  const daysLeft    = daysUntilPayday(paydayDate);
  const budgetLeft  = Math.max(0, totalBudget - totalMonthExp);
  const safeToday   = Math.max(0, Math.floor(balance.closing / daysLeft));
  const yetToCome   = Math.max(0, totalExpected - totalMonthInc);

  // ── Month so far ──
  const spendByDay: Record<string, number> = {};
  monthTxns.filter(t => t.type === 'expense').forEach(t => { spendByDay[t.date] = (spendByDay[t.date] ?? 0) + t.amount; });
  const topDay       = Object.entries(spendByDay).sort((a, b) => b[1] - a[1])[0];
  const noSpendDays  = Math.max(0, todayDay - Object.keys(spendByDay).filter(d => d <= todayStr).length);
  const lastSamePeriod = prevTxns.filter(t => t.type === 'expense' && Number(t.date.slice(8, 10)) <= todayDay).reduce((s, t) => s + t.amount, 0);
  const perDayLeft   = Math.floor(budgetLeft / (daysInMon - todayDay + 1));
  const monthName    = today.toLocaleDateString('en-IN', { month: 'short' });

  // ── Savings & EMI ── matching expenses across all months and years
  const savingsTxns = state.transactions.filter(t => t.type === 'expense' && /saving/i.test(t.category));
  const emiTxns     = state.transactions.filter(t => t.type === 'expense' && /\bemi\b/i.test(t.category));
  const sumOf = (list: typeof state.transactions) => list.reduce((s, t) => s + t.amount, 0);

  // ── Weekly totals ── days 1-7, 8-14, 15-21, 22-28, 29-end
  const weeks = Array.from({ length: Math.ceil(daysInMon / 7) }, (_, i) => {
    const from = i * 7 + 1, to = Math.min(from + 6, daysInMon);
    const spent = monthTxns
      .filter(t => t.type === 'expense' && Number(t.date.slice(8, 10)) >= from && Number(t.date.slice(8, 10)) <= to)
      .reduce((s, t) => s + t.amount, 0);
    return { n: i + 1, from, to, spent, budget: Math.round(totalBudget * (to - from + 1) / daysInMon), started: from <= todayDay, done: to < todayDay };
  });
  const startedSpend = weeks.filter(w => w.started).map(w => w.spent);
  const doneSpend    = weeks.filter(w => w.done).map(w => w.spent);
  const highWeek     = Math.max(0, ...startedSpend);
  const lowWeek      = doneSpend.length > 1 ? Math.min(...doneSpend) : -1;
  const weekTag = (w: (typeof weeks)[0]) =>
    !w.started ? { label: 'Upcoming', cls: 'bg-muted/50 text-muted-foreground' }
    : w.spent > 0 && w.spent === highWeek ? { label: 'High', cls: 'bg-rose-500/15 text-rose-500' }
    : w.done && w.spent === lowWeek ? { label: 'Low', cls: 'bg-emerald-500/15 text-emerald-600' }
    : { label: w.done ? 'Normal' : 'Running', cls: 'bg-blue-500/10 text-blue-500' };

  // ── Pace ──
  const daysElapsed  = Math.max(1, todayDay);
  const dailyAvg     = Math.round(totalMonthExp / daysElapsed);
  const dailyBudget  = totalBudget > 0 ? Math.round(totalBudget / daysInMon) : 0;
  const pace         = dailyBudget > 0 ? dailyAvg / dailyBudget : 0;
  const paceLabel    = pace <= 0.85 ? 'Under budget 🎉' : pace <= 1.05 ? 'On track ✓' : pace <= 1.3 ? 'Slightly over ⚠️' : 'Over budget 🔴';
  const paceColor    = pace <= 0.85 ? 'text-emerald-400' : pace <= 1.05 ? 'text-emerald-300' : pace <= 1.3 ? 'text-amber-400' : 'text-rose-400';

  // ── Forecast ──
  const projectedExp  = dailyAvg * daysInMon;
  const projectedSave = totalExpected - projectedExp;

  // ── % bars ──
  const budgetUsedPct = totalBudget > 0 ? Math.min(100, Math.round((totalMonthExp / totalBudget) * 100)) : 0;
  const incomeRecvPct = totalExpected > 0 ? Math.min(100, Math.round((totalMonthInc / totalExpected) * 100)) : 0;

  // ── Weekly budget ──
  const weeklyBudget  = Math.round(totalBudget / 4);
  const weekBudgetPct = weeklyBudget > 0 ? Math.min(100, Math.round((weekExp / weeklyBudget) * 100)) : 0;

  // ── Bills ── each transaction in a category settles one bill of that category
  const bills        = useMemo(() => [...(state.recurringEntries ?? [])].sort((a,b) => a.dayOfMonth - b.dayOfMonth), [state.recurringEntries]);
  const paidIds      = useMemo(() => {
    const left: Record<string, number> = {};
    monthTxns.filter(t => t.type === 'expense').forEach(t => { left[t.category] = (left[t.category] ?? 0) + 1; });
    const ids = new Set<string>();
    bills.forEach(b => { if (b.type === 'expense' && left[b.category] > 0) { ids.add(b.id); left[b.category]--; } });
    return ids;
  }, [bills, monthTxns]);
  const billsPaid    = bills.filter(b => paidIds.has(b.id));
  const billsUnpaid  = bills.filter(b => b.type === 'expense' && !paidIds.has(b.id));
  const billsDueSoon = billsUnpaid.filter(b => b.dayOfMonth >= todayDay && b.dayOfMonth <= todayDay + 7);
  const billsOverdue = billsUnpaid.filter(b => b.dayOfMonth < todayDay);
  const billsFuture  = billsUnpaid.filter(b => b.dayOfMonth > todayDay + 7);

  // ── Pending income ──
  const receivedCats  = new Set(monthTxns.filter(t => t.type === 'income').map(t => t.category));
  const pendingIncome = incSources.filter(s => !receivedCats.has(s.name));

  // ── Quick templates from settings ──
  const addedBillCats = new Set(bills.map(b => b.category));
  const quickExpense  = expSources.filter(s => !addedBillCats.has(s.name));
  const quickIncome   = incSources.filter(s => !addedBillCats.has(s.name));

  const savePayday = async () => {
    const d = Math.max(1, Math.min(31, Number(paydayInput) || 1));
    await setPaydayDate(d); setEditingPayday(false); toast.success(`Payday set to ${d}th`);
  };

  const saveBill = async () => {
    if (!billForm.category || !billForm.amount) { toast.error('Category and amount required'); return; }
    await addRecurring({
      person: (billForm.person || state.customPersons?.[0] || 'Ajai') as any,
      type: billForm.type as any,
      category: billForm.category,
      amount: Number(billForm.amount),
      paymentMode: 'cash' as any,
      notes: billForm.notes,
      dayOfMonth: Number(billForm.dayOfMonth) || 1,
    });
    toast.success('Added to bills');
    setAddingBill(false);
    setBillForm({ category: '', amount: '', dayOfMonth: '1', notes: '', type: 'expense', person: '' });
  };

  const addPresetBill = async (p: typeof PRESET_BILLS[0]) => {
    const amount = Number(presetEdits[p.id]?.amount) || p.amount;
    const day    = Number(presetEdits[p.id]?.day) || p.dayOfMonth;
    await addRecurring({ person: p.person as any, type: 'expense', category: p.category, amount, paymentMode: 'cash' as any, notes: p.notes, dayOfMonth: day });
    toast.success(`${p.category} added`);
  };

  const addAllPresets = async () => {
    for (const p of PRESET_BILLS) {
      if (!bills.some(b => b.category === p.category && b.notes === p.notes)) await addPresetBill(p);
    }
    setShowPresets(false);
    toast.success('All bills set up!');
  };

  const saveEditBill = async (bill: (typeof bills)[0]) => {
    await deleteRecurring(bill.id);
    await addRecurring({
      person: bill.person, type: bill.type, category: bill.category,
      amount: Number(editForm.amount) || bill.amount,
      paymentMode: bill.paymentMode,
      notes: editForm.notes !== '' ? editForm.notes : bill.notes,
      dayOfMonth: Number(editForm.dayOfMonth) || bill.dayOfMonth,
    });
    setEditingBill(null);
    toast.success('Bill updated');
  };

  const markAsPaid = async (bill: (typeof bills)[0]) => {
    await addTransaction({
      date: todayStr, year, month,
      person: bill.person, type: 'expense', category: bill.category, amount: bill.amount,
      paymentMode: bill.paymentMode, notes: bill.notes, homeOrDebt: bill.homeOrDebt ?? 'home',
      accountId: bill.accountId,
    });
    toast.success(`${bill.category} paid - transaction added`);
  };

  const quickAdd = async (cat: string, amount: number, type: 'expense' | 'income', day = 1) => {
    await addRecurring({
      person: (state.customPersons?.[0] ?? 'Ajai') as any,
      type: type as any, category: cat, amount,
      paymentMode: 'cash' as any, notes: '', dayOfMonth: day,
    });
    toast.success(`${cat} added`);
  };

  const categories = billForm.type === 'expense' ? expenseCategories : incomeCategories;

  return (
    <div className="pb-24 pt-4 px-3 max-w-lg mx-auto space-y-4 animate-fade-in">

      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight">Plan</h1>
        <span className="text-[11px] text-muted-foreground">{today.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}</span>
      </div>

      {/* ── Safe to Spend ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1e1608] to-[#120e04] border border-[#C9A84C]/20 p-5">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[#C9A84C]/10 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-semibold text-[#C9A84C]/70 uppercase tracking-widest mb-1">Safe to spend today</p>
          <p className={cn('text-4xl font-bold tracking-tight', safeToday > 0 ? 'text-[#C9A84C]' : 'text-white/40')}>
            {fmt(safeToday)}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-white/[0.08] text-xs text-white/50">
            <span>{balance.closing < 0 ? '-' : ''}{fmt(balance.closing)} left</span>
            {yetToCome > 0 && <span className="text-amber-300/80">{fmt(yetToCome)} yet to come</span>}
            <span>{daysLeft}d to payday</span>
            <span>{fmt(totalMonthExp)} spent</span>
          </div>
          <p className="text-[10px] text-white/30 mt-1.5">
            Previous balance {balance.opening < 0 ? '-' : ''}{fmt(balance.opening)} + income {fmt(balance.income)} − expenses {fmt(balance.expense)}
          </p>
        </div>
      </div>

      {/* ── Payday ── */}
      <div className="surface p-3 rounded-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#C9A84C]/15 flex items-center justify-center">
            <CalendarClock className="h-3.5 w-3.5 text-[#C9A84C]" />
          </div>
          <div>
            <p className="text-xs font-semibold">Payday · {ordinal(paydayDate)} every month</p>
            <p className="text-[11px] text-muted-foreground">{daysLeft === 1 ? 'Tomorrow!' : `${daysLeft} days away`}</p>
          </div>
        </div>
        {editingPayday ? (
          <div className="flex items-center gap-1.5">
            <Input type="number" value={paydayInput} onChange={e => setPaydayInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && savePayday()}
              className="w-14 h-7 text-xs text-center" min={1} max={31} />
            <button onClick={savePayday} className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 hover:bg-emerald-500/25"><Check className="h-3.5 w-3.5" /></button>
            <button onClick={() => setEditingPayday(false)} className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/40 hover:bg-white/10"><X className="h-3.5 w-3.5" /></button>
          </div>
        ) : (
          <button onClick={() => { setPaydayInput(String(paydayDate)); setEditingPayday(true); }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <Edit3 className="h-3 w-3" /> Edit
          </button>
        )}
      </div>

      {/* ── Last Month vs This Month ── */}
      {prevMonthExp > 0 && (
        <div className="surface rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold">vs Last Month</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-muted/30 rounded-xl p-3">
              <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Spending</p>
              <p className="text-xs font-bold tabular-nums">{fmt(totalMonthExp)}</p>
              <div className={cn('flex items-center gap-0.5 mt-1 text-[10px]', totalMonthExp <= prevMonthExp ? 'text-emerald-400' : 'text-rose-400')}>
                {totalMonthExp <= prevMonthExp ? <ArrowDownRight className="h-3 w-3"/> : <ArrowUpRight className="h-3 w-3"/>}
                {fmtS(totalMonthExp - prevMonthExp)} vs last month
              </div>
            </div>
            <div className="bg-muted/30 rounded-xl p-3">
              <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Income</p>
              <p className="text-xs font-bold tabular-nums">{fmt(totalMonthInc)}</p>
              <div className={cn('flex items-center gap-0.5 mt-1 text-[10px]', totalMonthInc >= prevMonthInc ? 'text-emerald-400' : 'text-rose-400')}>
                {totalMonthInc >= prevMonthInc ? <ArrowUpRight className="h-3 w-3"/> : <ArrowDownRight className="h-3 w-3"/>}
                {fmtS(totalMonthInc - prevMonthInc)} vs last month
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Daily Spending Pulse ── */}
      <div className="surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold">Daily Spending Pulse</h2>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          <div className="bg-muted/30 rounded-xl p-2 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Today</p>
            <p className={cn('text-sm font-bold tabular-nums', todayExp > safeToday && safeToday > 0 ? 'text-rose-400' : 'text-foreground')}>{fmt(todayExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">{todayTxns.filter(t => t.type === 'expense').length} txns</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">This Week</p>
            <p className={cn('text-sm font-bold tabular-nums', weekBudgetPct > 100 ? 'text-rose-400' : 'text-foreground')}>{fmt(weekExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">of {fmt(weeklyBudget)}/wk</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2.5 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Daily Avg</p>
            <p className={cn('text-sm font-bold tabular-nums', dailyAvg > dailyBudget && dailyBudget > 0 ? 'text-rose-400' : 'text-foreground')}>{fmt(dailyAvg)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">budget {fmt(dailyBudget)}</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">1–{todayDay} {monthName}</p>
            <p className="text-sm font-bold tabular-nums">{fmt(totalMonthExp)}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">spent</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">Top day</p>
            <p className="text-sm font-bold tabular-nums">{topDay ? fmt(topDay[1]) : '—'}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">{topDay ? `${Number(topDay[0].slice(8, 10))} ${monthName}` : 'none'}</p>
          </div>
          <div className="bg-muted/30 rounded-xl p-2 text-center">
            <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-1">No-spend</p>
            <p className="text-sm font-bold tabular-nums">{noSpendDays}</p>
            <p className="text-[9px] text-muted-foreground mt-0.5">of {todayDay} days</p>
          </div>
        </div>
        {/* Weekly bar */}
        {weeklyBudget > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[9px] text-muted-foreground">
              <span>Weekly spend</span><span>{weekBudgetPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
              <div className={cn('h-full rounded-full transition-all', weekBudgetPct > 100 ? 'bg-rose-500' : weekBudgetPct > 80 ? 'bg-amber-500' : 'bg-blue-500')}
                style={{ width: `${Math.min(100, weekBudgetPct)}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* ── Weekly Totals ── */}
      <div className="surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#C9A84C]" />
          <h2 className="text-sm font-semibold">Week by Week · {monthName}</h2>
        </div>
        {weeks.map(w => {
          const tag = weekTag(w);
          const over = w.budget > 0 && w.spent > w.budget;
          return (
            <div key={w.n} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-medium">Week {w.n}</span>
                  <span className="text-[10px] text-muted-foreground">{w.from === w.to ? w.from : `${w.from}–${w.to}`}</span>
                  <span className={cn('text-[9px] px-1.5 py-0.5 rounded-full font-semibold', tag.cls)}>{tag.label}</span>
                  {over && <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold bg-rose-500 text-white">Over</span>}
                </div>
                <span className="tabular-nums shrink-0">
                  <span className={cn('font-bold', over && 'text-rose-500')}>{fmt(w.spent)}</span>
                  {w.budget > 0 && <span className="text-[10px] text-muted-foreground"> / {fmt(w.budget)}</span>}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
                <div className={cn('h-full rounded-full', over ? 'bg-rose-500' : 'bg-emerald-500')}
                  style={{ width: `${w.budget > 0 ? Math.min(100, (w.spent / w.budget) * 100) : 0}%` }} />
              </div>
            </div>
          );
        })}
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
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Budget used</span><span>{budgetUsedPct}% · {fmt(totalMonthExp)} of {fmt(totalBudget)}</span>
            </div>
            <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
              <div className={cn('h-full rounded-full transition-all', budgetUsedPct > 100 ? 'bg-rose-500' : budgetUsedPct > 80 ? 'bg-amber-500' : 'bg-emerald-500')}
                style={{ width: `${Math.min(100, budgetUsedPct)}%` }} />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Month progress</span><span>{monthPct}% · Day {todayDay} of {daysInMon}</span>
            </div>
            <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
              <div className="h-full rounded-full bg-blue-500/60 transition-all" style={{ width: `${monthPct}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-muted/30 rounded-xl p-2.5">
              <p className="text-[9px] text-muted-foreground uppercase tracking-wide">Budget per day left</p>
              <p className="text-sm font-bold tabular-nums">{fmt(perDayLeft)}</p>
              <p className="text-[9px] text-muted-foreground">till month end</p>
            </div>
            <div className="bg-muted/30 rounded-xl p-2.5">
              <p className="text-[9px] text-muted-foreground uppercase tracking-wide">vs same days last month</p>
              <p className={cn('text-sm font-bold tabular-nums', totalMonthExp > lastSamePeriod ? 'text-rose-400' : 'text-emerald-500')}>{lastSamePeriod > 0 ? fmtS(totalMonthExp - lastSamePeriod) : '—'}</p>
              <p className="text-[9px] text-muted-foreground">last month {fmt(lastSamePeriod)}</p>
            </div>
          </div>
          {budgetUsedPct > monthPct + 10 && (
            <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-300">Used {budgetUsedPct}% of budget but only {monthPct}% of month is done. Slow down!</p>
            </div>
          )}
          {budgetUsedPct <= monthPct - 10 && totalMonthExp > 0 && (
            <div className="flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-emerald-300">Great! Well within budget for this point in the month.</p>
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
              <p className="text-[9px] text-muted-foreground mt-0.5">income − projected</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/20 rounded-xl px-3 py-2">
            {projectedExp > totalBudget
              ? <><ArrowUpRight className="h-3.5 w-3.5 text-rose-400 shrink-0"/>Overspend by {fmt(projectedExp - totalBudget)} if pace continues</>
              : <><ArrowDownRight className="h-3.5 w-3.5 text-emerald-400 shrink-0"/>Save {fmt(totalBudget - projectedExp)} vs budget if pace continues</>
            }
          </div>
        </div>
      )}

      <TrackerCard
        title="My Savings" icon={<Wallet className="h-4 w-4 text-[#C9A84C]" />} inputLabel="Savings balance"
        value={state.currentSavings ?? 0} onSave={setCurrentSavings}
        entriesTotal={sumOf(savingsTxns)} entriesCount={savingsTxns.length}
      />
      <TrackerCard
        title="My EMI" icon={<CalendarClock className="h-4 w-4 text-blue-400" />} inputLabel="EMI paid"
        value={state.currentEmiPaid ?? 0} onSave={setCurrentEmiPaid}
        entriesTotal={sumOf(emiTxns)} entriesCount={emiTxns.length}
      />

      {/* ── Income Status ── */}
      {incSources.length > 0 && (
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
          {pendingIncome.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pending</p>
              {pendingIncome.map(s => (
                <div key={s.id} className="flex items-center justify-between py-1.5 border-b border-border/20 last:border-0">
                  <span className="text-xs text-amber-400/80">⏳ {s.name}</span>
                  <span className="text-xs tabular-nums font-semibold text-amber-400">{fmt(s.defaultExpected)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-400">✓ All income received this month</p>
          )}
        </div>
      )}

      {/* ── Upcoming Bills ── */}
      <div className="surface rounded-2xl overflow-hidden">
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#C9A84C]" />
            <h2 className="text-sm font-semibold">Upcoming Bills</h2>
            {billsPaid.length > 0 && (
              <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded-full">{billsPaid.length} paid</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowPresets(v => !v)}
              className="text-xs text-[#C9A84C]/70 hover:text-[#C9A84C] transition-colors">
              ⚡ Setup
            </button>
            <button onClick={() => setAddingBill(true)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {/* ── Preset bills setup ── */}
        {showPresets && (
          <div className="px-4 pb-4 border-b border-border/20">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wide">Monthly Bill Templates</p>
              <button onClick={addAllPresets} className="text-xs bg-[#C9A84C]/15 text-[#C9A84C] px-2.5 py-1 rounded-lg hover:bg-[#C9A84C]/25 font-semibold">
                Add All
              </button>
            </div>
            <div className="space-y-2">
              {PRESET_BILLS.map(p => (
                <div key={p.id} className="flex items-center gap-2 bg-muted/20 rounded-xl px-3 py-2">
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium text-foreground">{p.category}</span>
                    {p.notes && <span className="text-[9px] text-muted-foreground ml-1">({p.notes})</span>}
                  </div>
                  <input
                    type="number"
                    value={presetEdits[p.id]?.amount ?? p.amount}
                    onChange={e => setPresetEdits(m => ({ ...m, [p.id]: { ...m[p.id], amount: e.target.value } }))}
                    className="w-18 h-6 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1 tabular-nums"
                    style={{ width: 72 }}
                  />
                  <span className="text-[10px] text-muted-foreground">on</span>
                  <input
                    type="number"
                    value={presetEdits[p.id]?.day ?? p.dayOfMonth}
                    min={1} max={31}
                    onChange={e => setPresetEdits(m => ({ ...m, [p.id]: { ...m[p.id], day: e.target.value } }))}
                    className="h-6 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1"
                    style={{ width: 40 }}
                  />
                  <span className="text-[10px] text-muted-foreground">th</span>
                  <button onClick={() => addPresetBill(p)}
                    className="w-6 h-6 rounded-lg bg-[#C9A84C]/15 flex items-center justify-center text-[#C9A84C] hover:bg-[#C9A84C]/30">
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick add from settings */}
        {quickExpense.length > 0 && bills.length === 0 && !showPresets && (
          <div className="px-4 pb-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-2">Quick add from your settings</p>
            <div className="flex flex-wrap gap-1.5">
              {quickExpense.slice(0, 8).map(s => (
                <button key={s.id}
                  onClick={() => { setBillForm({ category: s.name, amount: String(s.defaultBudget), dayOfMonth: '1', notes: '', type: 'expense', person: '' }); setAddingBill(true); }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-border/50 text-xs text-muted-foreground hover:border-[#C9A84C]/40 hover:text-foreground transition-all">
                  <Plus className="h-2.5 w-2.5" /> {s.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Overdue */}
        {billsOverdue.length > 0 && (
          <div className="px-4 pb-2">
            <p className="text-[10px] text-rose-400 uppercase tracking-wide mb-1.5">⚠ Overdue</p>
            {billsOverdue.map(b => (
              <div key={b.id} className="border-b border-border/20">
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-rose-500/20 flex items-center justify-center text-rose-400 text-[10px] font-bold">{b.dayOfMonth}</div>
                    <div>
                      <p className="text-xs font-medium">{b.category}
                        {b.person && <span className="ml-1 text-[9px] text-muted-foreground">({b.person})</span>}
                      </p>
                      <p className="text-[10px] text-rose-400">{b.notes || `Was due ${b.dayOfMonth}th`}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => markAsPaid(b)} className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded-lg hover:bg-emerald-500/20 font-semibold">Pay</button>
                    <button onClick={() => { setEditingBill(b.id); setEditForm({ amount: String(b.amount), dayOfMonth: String(b.dayOfMonth), notes: b.notes }); }}
                      className="w-6 h-6 rounded-lg bg-muted/30 flex items-center justify-center text-muted-foreground hover:text-foreground"><Edit3 className="h-2.5 w-2.5" /></button>
                    <span className="text-sm font-bold text-rose-400 tabular-nums">{fmt(b.amount)}</span>
                    <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                      className="w-6 h-6 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400/60 hover:text-rose-400"><Trash2 className="h-3 w-3" /></button>
                  </div>
                </div>
                {editingBill === b.id && (
                  <div className="pb-2 flex items-center gap-2 flex-wrap">
                    <input type="number" value={editForm.amount} onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))}
                      className="h-7 w-20 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Amount" />
                    <input type="number" value={editForm.dayOfMonth} min={1} max={31} onChange={e => setEditForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                      className="h-7 w-12 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Day" />
                    <span className="text-[10px] text-muted-foreground">th</span>
                    <button onClick={() => saveEditBill(b)} className="h-7 px-2 bg-[#C9A84C]/15 text-[#C9A84C] text-xs rounded-lg hover:bg-[#C9A84C]/25"><Check className="h-3 w-3" /></button>
                    <button onClick={() => setEditingBill(null)} className="h-7 px-2 bg-white/5 text-white/40 text-xs rounded-lg hover:bg-white/10"><X className="h-3 w-3" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Due soon */}
        {billsDueSoon.length > 0 && (
          <div className="divide-y divide-border/30">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide px-4 pb-1.5">Due next 7 days</p>
            {billsDueSoon.map(b => {
              const da = b.dayOfMonth - todayDay;
              return (
                <div key={b.id}>
                  <div className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold',
                        da === 0 ? 'bg-rose-500/20 text-rose-400' : da <= 2 ? 'bg-amber-500/15 text-amber-400' : 'bg-muted/40 text-muted-foreground')}>
                        {b.dayOfMonth}
                      </div>
                      <div>
                        <p className="text-xs font-medium">{b.category}
                          {b.person && <span className="ml-1 text-[9px] text-muted-foreground">({b.person})</span>}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{da === 0 ? 'Today!' : da === 1 ? 'Tomorrow' : `in ${da} days`}{b.notes ? ` · ${b.notes}` : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {da <= 1 && <button onClick={() => markAsPaid(b)} className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded-lg hover:bg-emerald-500/20 font-semibold">Pay</button>}
                      <button onClick={() => { setEditingBill(b.id); setEditForm({ amount: String(b.amount), dayOfMonth: String(b.dayOfMonth), notes: b.notes }); }}
                        className="w-6 h-6 rounded-lg bg-muted/30 flex items-center justify-center text-muted-foreground hover:text-foreground"><Edit3 className="h-2.5 w-2.5" /></button>
                      <span className="text-sm font-bold text-rose-400 tabular-nums">{fmt(b.amount)}</span>
                      <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                        className="w-6 h-6 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400/60 hover:text-rose-400"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                  {editingBill === b.id && (
                    <div className="px-4 pb-2 flex items-center gap-2 flex-wrap">
                      <input type="number" value={editForm.amount} onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))}
                        className="h-7 w-20 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Amount" />
                      <input type="number" value={editForm.dayOfMonth} min={1} max={31} onChange={e => setEditForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                        className="h-7 w-12 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Day" />
                      <span className="text-[10px] text-muted-foreground">th</span>
                      <button onClick={() => saveEditBill(b)} className="h-7 px-2 bg-[#C9A84C]/15 text-[#C9A84C] text-xs rounded-lg hover:bg-[#C9A84C]/25"><Check className="h-3 w-3" /></button>
                      <button onClick={() => setEditingBill(null)} className="h-7 px-2 bg-white/5 text-white/40 text-xs rounded-lg hover:bg-white/10"><X className="h-3 w-3" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Future bills */}
        {billsFuture.length > 0 && showAllBills && (
          <div className="border-t border-border/20 divide-y divide-border/20">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide px-4 py-1.5">Later this month</p>
            {billsFuture.map(b => (
              <div key={b.id}>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-muted/40 flex items-center justify-center text-[10px] font-bold text-muted-foreground">{b.dayOfMonth}</div>
                    <p className="text-xs text-muted-foreground">{b.category}{b.person ? ` (${b.person})` : ''}{b.notes ? ` · ${b.notes}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => { setEditingBill(b.id); setEditForm({ amount: String(b.amount), dayOfMonth: String(b.dayOfMonth), notes: b.notes }); }}
                      className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground/40 hover:text-foreground"><Edit3 className="h-2.5 w-2.5" /></button>
                    <span className="text-xs tabular-nums text-muted-foreground">{fmt(b.amount)}</span>
                    <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                      className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground/40 hover:text-rose-400"><Trash2 className="h-2.5 w-2.5" /></button>
                  </div>
                </div>
                {editingBill === b.id && (
                  <div className="px-4 pb-2 flex items-center gap-2 flex-wrap">
                    <input type="number" value={editForm.amount} onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))}
                      className="h-7 w-20 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Amount" />
                    <input type="number" value={editForm.dayOfMonth} min={1} max={31} onChange={e => setEditForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                      className="h-7 w-12 text-xs text-center bg-white/5 border border-white/10 rounded-lg px-1" placeholder="Day" />
                    <span className="text-[10px] text-muted-foreground">th</span>
                    <button onClick={() => saveEditBill(b)} className="h-7 px-2 bg-[#C9A84C]/15 text-[#C9A84C] text-xs rounded-lg hover:bg-[#C9A84C]/25"><Check className="h-3 w-3" /></button>
                    <button onClick={() => setEditingBill(null)} className="h-7 px-2 bg-white/5 text-white/40 text-xs rounded-lg hover:bg-white/10"><X className="h-3 w-3" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Paid bills */}
        {billsPaid.length > 0 && showAllBills && (
          <div className="border-t border-border/20 px-4 pt-2 pb-3">
            <p className="text-[10px] text-emerald-400/70 uppercase tracking-wide mb-1.5">✓ Auto-detected as paid</p>
            {billsPaid.map(b => (
              <div key={b.id} className="flex items-center justify-between py-1.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500/60" />
                  <span className="text-xs text-muted-foreground line-through">{b.category}</span>
                  <span className="text-[9px] text-emerald-500/60">transaction found</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground">{fmt(b.amount)}</span>
                  <button onClick={async () => { await deleteRecurring(b.id); toast.success('Removed'); }}
                    className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground/40 hover:text-rose-400"><Trash2 className="h-2.5 w-2.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {bills.length === 0 && quickExpense.length === 0 && (
          <p className="text-xs text-muted-foreground px-4 pb-4">No bills yet. Tap + to add.</p>
        )}

        {(billsFuture.length > 0 || billsPaid.length > 0) && (
          <button onClick={() => setShowAllBills(v => !v)}
            className="w-full flex items-center justify-center gap-1 py-2.5 text-xs text-muted-foreground hover:text-foreground border-t border-border/20 transition-colors">
            {showAllBills ? <><ChevronUp className="h-3.5 w-3.5"/>Show less</> : <><ChevronDown className="h-3.5 w-3.5"/>Show all ({billsFuture.length + billsPaid.length} more)</>}
          </button>
        )}
      </div>

      {/* ── Add Bill Modal ── */}
      {addingBill && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setAddingBill(false)} />
          <div className="relative w-full max-w-lg bg-[#111613] border border-white/[0.08] rounded-t-3xl p-5 space-y-4 animate-slide-up">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-2" />
            <h3 className="text-base font-semibold">Add recurring bill</h3>

            <div className="flex gap-2">
              {(['expense', 'income'] as const).map(t => (
                <button key={t} onClick={() => setBillForm(f => ({ ...f, type: t, category: '' }))}
                  className={cn('flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all border',
                    billForm.type === t
                      ? t === 'expense' ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-white/5 text-white/40 border-transparent')}>
                  {t === 'expense' ? '💸 Bill / Expense' : '💰 Income'}
                </button>
              ))}
            </div>

            {/* Quick templates */}
            {billForm.type === 'expense' && quickExpense.length > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground mb-2">Quick add from your plan</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickExpense.map(s => (
                    <button key={s.id}
                      onClick={() => setBillForm(f => ({ ...f, category: s.name, amount: String(s.defaultBudget) }))}
                      className={cn('px-2.5 py-1.5 rounded-lg text-xs border transition-all',
                        billForm.category === s.name ? 'bg-[#C9A84C]/20 text-[#C9A84C] border-[#C9A84C]/40' : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10')}>
                      {s.name} · {fmt(s.defaultBudget)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {billForm.type === 'income' && quickIncome.length > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground mb-2">Quick add from your plan</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickIncome.map(s => (
                    <button key={s.id}
                      onClick={() => setBillForm(f => ({ ...f, category: s.name, amount: String(s.defaultExpected) }))}
                      className={cn('px-2.5 py-1.5 rounded-lg text-xs border transition-all',
                        billForm.category === s.name ? 'bg-[#C9A84C]/20 text-[#C9A84C] border-[#C9A84C]/40' : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10')}>
                      {s.name} · {fmt(s.defaultExpected)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Category chips (for custom or not in settings) */}
            <div>
              <p className="text-[11px] text-muted-foreground mb-2">Or pick category manually</p>
              {billForm.category && (
                <div className="mb-2 flex items-center gap-2 bg-[#C9A84C]/15 border border-[#C9A84C]/30 rounded-xl px-3 py-2">
                  <span className="text-sm font-semibold text-[#C9A84C]">{billForm.category}</span>
                  <button onClick={() => setBillForm(f => ({ ...f, category: '' }))} className="ml-auto text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                {categories.map(c => (
                  <button key={c} onClick={() => setBillForm(f => ({ ...f, category: c }))}
                    className={cn('px-2.5 py-1 rounded-lg text-xs border transition-all',
                      billForm.category === c ? 'bg-[#C9A84C]/20 text-[#C9A84C] border-[#C9A84C]/40' : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10')}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Amount (₹)</label>
                <Input type="number" value={billForm.amount} onChange={e => setBillForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0" className="bg-white/5 border-white/10" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Due day of month</label>
                <Input type="number" value={billForm.dayOfMonth} onChange={e => setBillForm(f => ({ ...f, dayOfMonth: e.target.value }))}
                  min={1} max={31} placeholder="1–31" className="bg-white/5 border-white/10" />
              </div>
            </div>
            {(state.customPersons ?? []).length > 0 && (
              <div>
                <label className="text-[11px] text-muted-foreground mb-1.5 block">Person</label>
                <div className="flex gap-2 flex-wrap">
                  {(state.customPersons as string[]).map(p => (
                    <button key={p} onClick={() => setBillForm(f => ({ ...f, person: p }))}
                      className={cn('px-3 py-1 rounded-lg text-xs border transition-all', billForm.person === p
                        ? 'bg-[#C9A84C]/20 text-[#C9A84C] border-[#C9A84C]/40' : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10')}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] text-muted-foreground mb-1.5 block">Notes (optional)</label>
              <Input value={billForm.notes} onChange={e => setBillForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="e.g. HDFC EMI, Gas cylinder…" className="bg-white/5 border-white/10" />
            </div>

            <Button onClick={saveBill} className="w-full gradient-gold text-[#0f1310] font-semibold h-11">Add Bill</Button>
          </div>
        </div>
      )}

    </div>
  );
}
