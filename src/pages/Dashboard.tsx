import { useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { useAppData } from '@/hooks/useAppData';
import {
  getTotalBalance, getAccountBalance, getGroupSummary, getOverspendCategories,
} from '@/lib/financial-store';
import { MONTH_NAMES } from '@/lib/types';
import MonthSelector from '@/components/MonthSelector';
import { Progress } from '@/components/ui/progress';
import { TrendingUp, TrendingDown, Landmark } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Dashboard() {
  const { state, selectedYear, selectedMonth } = useFinance();
  const { transactionGroups, accounts } = useAppData();

  const totals = getTotalBalance(
    state.transactions, selectedYear, selectedMonth,
    state.initialBalances, state.accountBalances,
  );
  const groupSummary = getGroupSummary(state.transactions, selectedYear, selectedMonth, transactionGroups);

  const expenseCats = (state.expenseSources ?? []).map(s => s.name);
  const topOverspend = getOverspendCategories(state.transactions, state.budgets, selectedYear, selectedMonth, expenseCats)
    .filter(o => o.overspent)
    .sort((a, b) => (b.actual - b.budget) - (a.actual - a.budget))
    .slice(0, 5);

  const getAccBal = (id: string) =>
    getAccountBalance(state.transactions, id, selectedYear, selectedMonth, state.accountBalances);

  const openingBalance = useMemo(() =>
    accounts.reduce((sum, acc) => sum + getAccBal(acc.id).opening, 0),
  [state.transactions, state.accountBalances, selectedYear, selectedMonth, accounts]);

  const savingsRate = totals.income > 0
    ? Math.round(((totals.income - totals.expense) / totals.income) * 100)
    : 0;

  const fmt = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;

  return (
    <div className="pb-20 px-3 pt-4 max-w-lg mx-auto space-y-3 animate-slide-up">

      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Finance Tracker</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {MONTH_NAMES[selectedMonth]} {selectedYear}
          </p>
        </div>
        <MonthSelector />
      </div>

      {/* ── Hero Balance Card ── */}
      <div className="relative overflow-hidden rounded-2xl gradient-gold p-5 text-[#0f1310]">
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -left-4 -bottom-4 w-20 h-20 rounded-full bg-black/10 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-1.5 mb-1">
            <Landmark className="h-3.5 w-3.5 opacity-70" />
            <span className="text-[11px] font-semibold uppercase tracking-widest opacity-70">
              Closing Balance
            </span>
          </div>
          <p className="text-3xl font-bold tracking-tight">
            {totals.closing >= 0 ? '' : '-'}{fmt(totals.closing)}
          </p>
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-black/15">
            <span className="text-[11px] opacity-70">Opening {fmt(openingBalance)}</span>
            <span className="text-[11px] opacity-50">•</span>
            <span className={cn('text-[11px] font-semibold', totals.savings >= 0 ? 'opacity-80' : 'text-red-800')}>
              Net {totals.savings >= 0 ? '+' : '-'}{fmt(totals.savings)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Income */}
        <div className="surface p-4 rounded-2xl">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">Income</span>
          </div>
          <p className="text-lg font-bold text-emerald-400 tabular-nums">{fmt(totals.income)}</p>
        </div>

        {/* Expenses */}
        <div className="surface p-4 rounded-2xl">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-lg bg-rose-500/15 flex items-center justify-center">
              <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">Expenses</span>
          </div>
          <p className="text-lg font-bold text-rose-400 tabular-nums">{fmt(totals.expense)}</p>
        </div>
      </div>

      {/* ── Safe to Spend Today ── */}
      {(() => {
        const today2 = new Date();
        const paydayDay = (state as any).paydayDate ?? 1;
        const thisMonthExp = state.transactions
          .filter(t => t.type === 'expense' && t.year === today2.getFullYear() && t.month === today2.getMonth() + 1)
          .reduce((s, t) => s + t.amount, 0);
        const budget = state.overallBudget ?? 0;
        if (budget === 0) return null;
        const rem = Math.max(0, budget - thisMonthExp);
        const paydayThisMonth = new Date(today2.getFullYear(), today2.getMonth(), paydayDay);
        const daysLeft = paydayThisMonth > today2
          ? Math.ceil((paydayThisMonth.getTime() - today2.getTime()) / 86400000)
          : Math.ceil((new Date(today2.getFullYear(), today2.getMonth() + 1, paydayDay).getTime() - today2.getTime()) / 86400000);
        const safe = Math.max(0, Math.floor(rem / Math.max(1, daysLeft)));
        return (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2218] to-[#0a1a10] border border-emerald-500/20 p-4">
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-emerald-500/10 blur-xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold text-emerald-400/70 uppercase tracking-widest mb-0.5">Safe to spend today</p>
                <p className="text-2xl font-bold text-emerald-300 tabular-nums">{fmt(safe)}</p>
                <p className="text-[10px] text-white/35 mt-1">{fmt(rem)} left · {daysLeft}d to payday</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-white/40 mb-0.5">Spent</p>
                <p className="text-sm font-bold text-rose-400 tabular-nums">{fmt(thisMonthExp)}</p>
                <p className="text-[10px] text-white/40 mt-1">of {fmt(budget)}</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Savings Rate */}
      <div className="surface p-4 rounded-2xl flex items-center gap-4">
        <div className="shrink-0">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Savings Rate</p>
          <p className={cn(
            'text-3xl font-bold tabular-nums',
            savingsRate >= 20 ? 'text-emerald-400' : savingsRate >= 0 ? 'text-amber-400' : 'text-rose-400',
          )}>
            {savingsRate}%
          </p>
        </div>
        <div className="flex-1">
          <Progress
            value={Math.max(0, Math.min(savingsRate, 100))}
            className={cn(
              'h-2.5 rounded-full',
              savingsRate >= 20 ? '[&>div]:bg-emerald-400' :
              savingsRate >= 0  ? '[&>div]:bg-amber-400' : '[&>div]:bg-rose-400',
            )}
          />
          <p className="text-[10px] text-muted-foreground mt-1.5">
            {savingsRate >= 20 ? 'Great savings!' : savingsRate >= 10 ? 'Doing okay' : 'Save more this month'}
          </p>
        </div>
      </div>

      {/* Group breakdown */}
      <div className="surface rounded-2xl overflow-hidden">
        <div className="px-4 pt-4 pb-3 border-b border-border/30">
          <h2 className="text-sm font-semibold">Monthly Breakdown</h2>
        </div>
        <div className="p-3 space-y-2">
          {groupSummary.map(({ group: g, income, expense, balance }) => (
            <div key={g.id} className="rounded-xl bg-muted/20 p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">{g.emoji}</span>
                  <span className="text-xs font-semibold">{g.label}</span>
                </div>
                <span className={cn('text-sm font-bold', balance >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                  {balance >= 0 ? '+' : '-'}{fmt(balance)}
                </span>
              </div>
              <div className="flex gap-3 text-xs">
                <span className="text-muted-foreground">In <span className="text-emerald-400 font-medium">{fmt(income)}</span></span>
                <span className="text-muted-foreground">Out <span className="text-rose-400 font-medium">{fmt(expense)}</span></span>
              </div>
            </div>
          ))}
        </div>
      </div>


      {/* ── Issues Panel ── */}
      {/* {issues.length > 0 && (
        <div className={cn(
          'glass-card rounded-xl p-4',
          issues.some(i => i.severity === 'error') ? 'border border-destructive/30' : 'border border-warning/30',
        )}>
          <button
            className="w-full flex items-center justify-between"
            onClick={() => setIssuesOpen(o => !o)}
          >
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className={cn('h-4 w-4',
                issues.some(i => i.severity === 'error') ? 'text-destructive' : 'text-warning')} />
              Financial Issues
              <span className={cn(
                'text-[10px] font-bold rounded-full px-2 py-0.5',
                issues.some(i => i.severity === 'error') ? 'bg-destructive/20 text-destructive' : 'bg-warning/20 text-warning',
              )}>
                {issues.length}
              </span>
            </h2>
            {issuesOpen
              ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
              : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {issuesOpen && (
            <div className="mt-3 space-y-2">
              {issues.map(issue => (
                <div
                  key={issue.id}
                  className={cn('rounded-lg p-3 text-xs space-y-1', severityBg(issue.severity))}
                >
                  <div className="flex items-start gap-1.5">
                    <AlertCircle className={cn('h-3.5 w-3.5 shrink-0 mt-0.5', severityColor(issue.severity))} />
                    <p className={cn('font-semibold', severityColor(issue.severity))}>{issue.title}</p>
                  </div>
                  <p className="text-muted-foreground pl-5">{issue.description}</p>
                  <p className="text-primary pl-5">
                    <span className="font-semibold">Suggestion: </span>{issue.suggestion}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )} */}

      {/* Budget Alerts */}
      {topOverspend.length > 0 && (
        <div className="glass-card rounded-xl p-4">
          <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" /> Overspend Budget Alerts
          </h2>
          <div className="space-y-2">
            {topOverspend.map(o => (
              <div key={o.category}>
                <div className="flex justify-between items-center text-sm mb-1">
                  <span className="text-destructive font-medium">{o.category}</span>
                  <span className="text-destructive font-semibold text-xs">
                    {fmt(o.actual - o.budget)} over
                  </span>
                </div>
                <Progress value={100} className="h-1 [&>div]:bg-destructive" />
              </div>
            ))}
            <div className="flex justify-between text-sm font-bold pt-2 border-t border-border/50">
              <span>Total Overspend</span>
              <span className="text-destructive">
                {fmt(topOverspend.reduce((s, o) => s + (o.actual - o.budget), 0))}
              </span>
            </div>
          </div>
        </div>
      )}

      <TransactionForm />
    </div>
  );
}