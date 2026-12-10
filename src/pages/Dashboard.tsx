import { useEffect, useMemo, useState } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { useAppData } from '@/hooks/useAppData';
import {
  getTotalBalance, getMonthTransactions,
  getAccountBalance, getGroupSummary, getOverspendCategories,
} from '@/lib/financial-store';
import { MONTH_NAMES } from '@/lib/types';
import MonthSelector from '@/components/MonthSelector';
import TransactionForm from '@/components/TransactionForm';
import { Progress } from '@/components/ui/progress';
import {
  TrendingUp, TrendingDown, Wallet,
  AlertTriangle, AlertCircle, Landmark,
  ChevronDown, ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { detectFinancialIssues } from '@/lib/detectFinancialIssues';

// ── Real balance diff (from Reports page localStorage) ───────────────────────
const REAL_BAL_KEY = 'finance-real-balances';
function loadRealBalances(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(REAL_BAL_KEY) || '{}'); }
  catch { return {}; }
}

export default function Dashboard() {
  const { state, selectedYear, selectedMonth, missingMoneyLog, logMissingMoney } = useFinance();
  const { transactionGroups, accounts } = useAppData();

  const totals = getTotalBalance(
    state.transactions, selectedYear, selectedMonth,
    state.initialBalances, state.accountBalances,
  );
  const expenseCats = (state.expenseSources ?? []).map(s => s.name);
  const overspend = getOverspendCategories(state.transactions, state.budgets, selectedYear, selectedMonth, expenseCats);
  const topOverspend = overspend
    .filter(o => o.overspent)
    .sort((a, b) => (b.actual - b.budget) - (a.actual - a.budget))
    .slice(0, 5);
  const groupSummary = getGroupSummary(state.transactions, selectedYear, selectedMonth, transactionGroups);

  const cashAccounts = accounts.filter(a => a.type === 'cash');
  const bankAccounts = accounts.filter(a => a.type === 'bank');

  const getAccBal = (id: string) =>
    getAccountBalance(state.transactions, id, selectedYear, selectedMonth, state.accountBalances);

  const openingBalance = useMemo(() =>
    accounts.reduce((sum, acc) => sum + getAccBal(acc.id).opening, 0),
  [state.transactions, state.accountBalances, selectedYear, selectedMonth, accounts]);

  const totalCashClosing = cashAccounts.reduce((s, a) => s + getAccBal(a.id).closing, 0);
  const totalOnlineClosing = bankAccounts.reduce((s, a) => s + getAccBal(a.id).closing, 0);
  const overallClosing = totalCashClosing + totalOnlineClosing;

  // Missing money from account sum vs calculated closing
  const missingAmount = Math.round(Math.abs(totals.closing - overallClosing));

  // Missing money from Reports real-balance diff
  const realBalances = useMemo(() => loadRealBalances(), []);
  const reportsMissingMoney = useMemo(() => {
    let total = 0;
    for (const acc of accounts) {
      const closing = getAccBal(acc.id).closing;
      const real = realBalances[acc.id];
      if (real !== undefined) {
        total += real - closing; // positive = extra, negative = missing
      }
    }
    return Math.round(total);
  }, [state.transactions, state.accountBalances, selectedYear, selectedMonth, realBalances]);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    logMissingMoney(today, missingAmount);
  }, [missingAmount, logMissingMoney]);

  const missingLog = missingMoneyLog.filter(e => e.amount > 0);
  const savingsRate = totals.income > 0
    ? Math.round(((totals.income - totals.expense) / totals.income) * 100)
    : 0;

  // Issues
  const issues = useMemo(
    () => detectFinancialIssues(state.transactions, state.accountBalances),
    [state.transactions, state.accountBalances],
  );
  const [issuesOpen, setIssuesOpen] = useState(false);

  const fmt = (n: number) => `₹${Math.abs(n).toLocaleString('en-IN')}`;

  const severityColor = (s: string) =>
    s === 'error' ? 'text-destructive' : s === 'warning' ? 'text-warning' : 'text-muted-foreground';
  const severityBg = (s: string) =>
    s === 'error' ? 'bg-destructive/8' : s === 'warning' ? 'bg-warning/8' : 'bg-muted/30';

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
      <div className="glass-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-foreground">Savings Rate</p>
          <span className={cn(
            'text-base font-bold',
            savingsRate >= 20 ? 'text-success' : savingsRate >= 0 ? 'text-warning' : 'text-destructive',
          )}>
            {savingsRate}%
          </span>
        </div>
        <Progress
          value={Math.max(0, Math.min(savingsRate, 100))}
          className={cn(
            'h-2',
            savingsRate >= 20 ? '[&>div]:bg-success' :
            savingsRate >= 0  ? '[&>div]:bg-warning' : '[&>div]:bg-destructive',
          )}
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1.5">
          <span>Income {fmt(totals.income)}</span>
          <span>Expense {fmt(totals.expense)}</span>
          <span className={cn('font-semibold', totals.savings >= 0 ? 'text-success' : 'text-destructive')}>
            Net {totals.savings >= 0 ? '+' : '-'}{fmt(totals.savings)}
          </span>
        </div>
      </div>

      {/* Group breakdown */}
      <div className="glass-card rounded-xl p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">Monthly Breakdown</h2>
        <div className={`grid gap-3 ${groupSummary.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {groupSummary.map(({ group: g, income, expense, balance }) => (
            <div key={g.id} className="rounded-xl bg-muted/20 p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <span className="text-sm">{g.emoji}</span>
                <span className="text-xs font-semibold">{g.label}</span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Income</span>
                  <span className="text-success font-medium">+{fmt(income)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expense</span>
                  <span className="text-destructive font-medium">-{fmt(expense)}</span>
                </div>
                <div className="flex justify-between border-t border-border/30 pt-1 font-bold">
                  <span>Balance</span>
                  <span className={balance >= 0 ? 'text-success' : 'text-destructive'}>
                    {balance >= 0 ? '+' : '-'}{fmt(balance)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-border/40 grid grid-cols-3 gap-2 text-xs text-center">
          <div>
            <p className="text-muted-foreground mb-0.5">Total Income</p>
            <p className="font-bold text-success">{fmt(groupSummary.reduce((s, g) => s + g.income, 0))}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-0.5">Total Expense</p>
            <p className="font-bold text-destructive">{fmt(groupSummary.reduce((s, g) => s + g.expense, 0))}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-0.5">Net</p>
            <p className={cn('font-bold', totals.savings >= 0 ? 'text-success' : 'text-destructive')}>
              {totals.savings >= 0 ? '+' : '-'}{fmt(totals.savings)}
            </p>
          </div>
        </div>
      </div>

      {/* ── Missing Money (account reconciliation) ── */}
      <div className={cn('glass-card rounded-xl p-4', missingAmount > 0 ? 'border border-destructive/30' : '')}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            {missingAmount > 0 && <AlertCircle className="h-4 w-4 text-destructive" />}
            Missing Money
          </h2>
          <span className={cn('text-lg font-bold', missingAmount > 0 ? 'text-destructive' : 'text-success')}>
            {missingAmount > 0 ? `-${fmt(missingAmount)}` : '✓ ₹0'}
          </span>
        </div>
        {missingAmount > 0 && (
          <p className="text-xs text-muted-foreground mb-2">
            Calculated: {fmt(totals.closing)} · Accounts: {fmt(overallClosing)}
          </p>
        )}

        {/* Reports real-balance missing money */}
        {reportsMissingMoney !== 0 && (
          <div className={cn(
            'mt-2 rounded-lg px-3 py-2 text-xs flex justify-between items-center',
            reportsMissingMoney < 0 ? 'bg-destructive/10' : 'bg-warning/10',
          )}>
            <span className="text-muted-foreground">Real Balance Difference</span>
            <span className={cn('font-bold', reportsMissingMoney < 0 ? 'text-destructive' : 'text-warning')}>
              {reportsMissingMoney > 0 ? '+' : ''}{fmt(reportsMissingMoney)}
              {reportsMissingMoney < 0 ? ' missing' : ' extra'}
            </span>
          </div>
        )}

        {missingLog.length > 0 && (
          <div className="mt-2 pt-2 border-t border-border/40">
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">History</p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {missingLog.map((entry, i) => {
                const prev = i > 0 ? missingLog[i - 1].amount : null;
                const diff = prev !== null ? entry.amount - prev : null;
                return (
                  <div key={entry.date} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
                    </span>
                    <div className="flex items-center gap-2">
                      {diff !== null && diff !== 0 && (
                        <span className={cn('text-[10px]', diff > 0 ? 'text-destructive' : 'text-success')}>
                          {diff > 0 ? `▲${fmt(diff)}` : `▼${fmt(Math.abs(diff))}`}
                        </span>
                      )}
                      <span className="font-semibold text-destructive">{fmt(entry.amount)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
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