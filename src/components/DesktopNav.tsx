import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard, ArrowLeftRight, TrendingUp, PieChart, BarChart3,
  Settings, CalendarClock, FileSpreadsheet, Users, BookOpen, LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import TransactionForm from '@/components/TransactionForm';

const navItems = [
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

export default function DesktopNav() {
  const { logout, currentUser } = useAuth();
  const [addOpen, setAddOpen] = useState(false);

  return (
    <aside
      className="hidden lg:flex flex-col w-56 shrink-0 h-screen sticky top-0 border-r border-white/[0.06]"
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

      {/* Add Transaction button */}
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

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        {navItems.map(({ to, icon: Icon, label }) => (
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
