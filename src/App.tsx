/**
 * App.tsx — Updated with PersonWisePage route
 * Replace existing src/App.tsx with this file.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FinanceProvider, useFinance } from "@/contexts/FinanceContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { useEffect, useRef, useState } from "react";
import BottomNav from "@/components/BottomNav";
import Sidebar from "@/components/Sidebar";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import PWAUpdateToast from "@/components/PWAUpdateToast";
import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import BudgetPage from "./pages/BudgetPage";
import Reports from "./pages/Reports";
import IncomePage from "./pages/IncomePage";
import SettingsPage from "./pages/SettingsPage";
import PersonWisePage from "./pages/PersonWisePage";
import NotFound from "./pages/NotFound";
import LoginPage from "./pages/LoginPage";
import LedgerPage from "./pages/LedgerPage";
import AnalysisPage from "./pages/AnalysisPage";
import SummaryPage from "./pages/SummaryPage";
import PlanPage from "./pages/PlanPage";
import GlobalSearch from "./components/GlobalSearch";
import TransactionForm from "./components/TransactionForm";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, TrendingUp, PieChart, BarChart3,
  Settings, CalendarClock, FileSpreadsheet, Users, BookOpen, LogOut,
} from "lucide-react";
import { useAuth as useAuthInner } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const queryClient = new QueryClient();

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh',
      background: '#1A1F16',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '16px',
      fontFamily: '"DM Sans", sans-serif',
    }}>
      <div style={{
        width: '52px', height: '52px',
        borderRadius: '14px',
        background: 'linear-gradient(135deg, #C9A84C, #A07830)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '26px', color: '#1A1F16', fontWeight: '700',
      }}>₹</div>
      <p style={{ color: '#A89F8C', fontSize: '14px', margin: 0 }}>Loading your data…</p>
      <div style={{ width: '120px', height: '3px', background: 'rgba(201,168,76,0.15)', borderRadius: '99px', overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          background: 'linear-gradient(90deg, #C9A84C, #4CAF73)',
          borderRadius: '99px',
          animation: 'loadBar 1.5s ease-in-out infinite',
          width: '40%',
        }} />
      </div>
      <style>{`@keyframes loadBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }`}</style>
    </div>
  );
}

function SyncIndicator() {
  const { isSyncing, syncTarget } = useFinance();
  const visible = isSyncing || syncTarget !== null;
  if (!visible) return null;

  const isLocal = syncTarget === 'local';
  const isDone  = !isSyncing && syncTarget !== null;
  const color   = isLocal ? '#f59e0b' : '#4CAF73';
  const label   = isSyncing
    ? 'Saving…'
    : isLocal
      ? '⚠ Saved locally (offline)'
      : '✓ Saved to cloud';

  return (
    <div style={{
      position: 'fixed', top: '12px', right: '12px', zIndex: 9999,
      background: 'rgba(26,31,22,0.92)',
      border: `1px solid ${color}55`,
      borderRadius: '20px', padding: '4px 10px',
      display: 'flex', alignItems: 'center', gap: '6px',
      fontSize: '11px', color,
      fontFamily: '"DM Sans", sans-serif',
      backdropFilter: 'blur(8px)',
      transition: 'opacity 0.3s',
    }}>
      {isSyncing
        ? <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: color, animation: 'pulse 1s infinite' }} />
        : null}
      {label}
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }`}</style>
    </div>
  );
}

function PullToRefresh() {
  const { refreshFromCloud } = useFinance();
  const startY = useRef(0);
  const [pulling, setPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const THRESHOLD = 80;

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY === 0) startY.current = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!startY.current) return;
      const delta = e.touches[0].clientY - startY.current;
      if (delta > 20 && window.scrollY === 0) setPulling(true);
      else setPulling(false);
    };
    const onTouchEnd = async (e: TouchEvent) => {
      const delta = e.changedTouches[0].clientY - startY.current;
      startY.current = 0;
      setPulling(false);
      if (delta >= THRESHOLD && window.scrollY === 0) {
        setRefreshing(true);
        await refreshFromCloud();
        setRefreshing(false);
      }
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [refreshFromCloud]);

  if (!pulling && !refreshing) return null;
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9998,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '10px', background: 'rgba(26,31,22,0.9)',
      fontSize: '12px', color: '#C9A84C', gap: '8px',
      fontFamily: '"DM Sans", sans-serif',
    }}>
      {refreshing
        ? <><div style={{ width: '14px', height: '14px', border: '2px solid #C9A84C44', borderTopColor: '#C9A84C', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} /> Loading from cloud…</>
        : '↓ Release to refresh'}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function LandscapeToggle() {
  const [isLandscape, setIsLandscape] = useState(false);

  const toggle = async () => {
    try {
      if (!isLandscape) {
        await (screen.orientation as any).lock('landscape');
        setIsLandscape(true);
      } else {
        (screen.orientation as any).unlock();
        setIsLandscape(false);
      }
    } catch {
      // Browser doesn't support orientation lock — just show a tip
      toast.info('Rotate your device to landscape for a wider view');
    }
  };

  return (
    <button
      onClick={toggle}
      title={isLandscape ? 'Exit landscape' : 'Rotate to landscape'}
      style={{
        position: 'fixed', bottom: '72px', right: '10px', zIndex: 9000,
        width: '32px', height: '32px',
        background: 'rgba(26,31,22,0.85)',
        border: '1px solid rgba(201,168,76,0.3)',
        borderRadius: '10px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer',
        backdropFilter: 'blur(6px)',
        transition: 'all 0.2s',
      }}
    >
      <svg
        width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke={isLandscape ? '#C9A84C' : '#888'}
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        style={{ transform: isLandscape ? 'rotate(90deg)' : 'none', transition: 'transform 0.3s' }}
      >
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M17 12l-5-4v8l5-4z" fill={isLandscape ? '#C9A84C' : '#888'} stroke="none" />
      </svg>
    </button>
  );
}

const desktopNavItems = [
  { to: '/',             icon: LayoutDashboard, label: 'Dashboard'    },
  { to: '/transactions', icon: ArrowLeftRight,  label: 'Transactions' },
  { to: '/income',       icon: TrendingUp,      label: 'Income'       },
  { to: '/budget',       icon: PieChart,        label: 'Expenses'     },
  { to: '/reports',      icon: BarChart3,       label: 'Reports'      },
  { to: '/plan',         icon: CalendarClock,   label: 'Plan'         },
  { to: '/summary',      icon: FileSpreadsheet, label: 'Summary'      },
  { to: '/persons',      icon: Users,           label: 'Person-wise'  },
  { to: '/ledger',       icon: BookOpen,        label: 'Ledger'       },
  { to: '/settings',     icon: Settings,        label: 'Settings'     },
];

function DesktopNav() {
  const { logout, currentUser } = useAuthInner();
  const [addOpen, setAddOpen] = useState(false);
  return (
    <aside className="hidden lg:flex flex-col w-56 shrink-0 h-screen sticky top-0 border-r border-white/[0.06]"
      style={{ background: 'rgba(10,13,10,0.98)' }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#C9A84C]/15 flex items-center justify-center">
            <span className="text-[#C9A84C] font-bold text-sm">₹</span>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground leading-tight">Finance</p>
            <p className="text-[9px] text-muted-foreground leading-tight">Tracker</p>
          </div>
        </div>
        {currentUser && (
          <p className="text-[10px] text-muted-foreground mt-2 truncate">{currentUser.userId}</p>
        )}
      </div>

      {/* Add button */}
      <div className="px-3 py-3">
        <TransactionForm externalOpen={addOpen} onExternalOpenChange={setAddOpen} trigger={<span />} />
        <button
          onClick={() => setAddOpen(true)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all"
          style={{ background: 'linear-gradient(135deg,#C9A84C,#A07830)', color: '#0f1310' }}
        >
          <span className="text-lg leading-none font-light">+</span> Add Transaction
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        {desktopNavItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => cn(
              'flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all',
              isActive
                ? 'bg-[#C9A84C]/12 text-[#C9A84C]'
                : 'text-white/40 hover:text-white/80 hover:bg-white/[0.04]',
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-2 py-3 border-t border-white/[0.06]">
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/8 transition-all"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" /> Sign out
        </button>
      </div>
    </aside>
  );
}

function GlobalFAB() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TransactionForm externalOpen={open} onExternalOpenChange={setOpen} trigger={<span />} />
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden"
        style={{
          position: 'fixed',
          bottom: '62px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 9100,
          width: '52px',
          height: '52px',
          borderRadius: '16px',
          background: 'linear-gradient(135deg, #C9A84C, #A07830)',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 24px rgba(201,168,76,0.4)',
          transition: 'transform 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.transform = 'translateX(-50%) scale(1.08)')}
        onMouseLeave={e => (e.currentTarget.style.transform = 'translateX(-50%) scale(1)')}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0f1310" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </>
  );
}

function AppContent() {
  const { isLoading } = useFinance();
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(s => !s);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (isLoading) return <LoadingScreen />;

  return (
    <BrowserRouter>
      <SyncIndicator />
      <PullToRefresh />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-h-screen">
        <DesktopNav />
        <main className="flex-1 min-w-0 overflow-x-hidden">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/income" element={<IncomePage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/persons" element={<PersonWisePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/ledger" element={<LedgerPage />} />
            <Route path="/summary" element={<SummaryPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
      <GlobalFAB />
      <BottomNav onSearchOpen={() => setSearchOpen(true)} onMenuOpen={() => setSidebarOpen(true)} />
      <LandscapeToggle />
    </BrowserRouter>
  );
}

function AuthGate() {
  const { isLoggedIn } = useAuth();
  if (!isLoggedIn) return <LoginPage />;
  return (
    <FinanceProvider>
      <AppContent />
    </FinanceProvider>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
      <PWAInstallPrompt />
      <PWAUpdateToast />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;