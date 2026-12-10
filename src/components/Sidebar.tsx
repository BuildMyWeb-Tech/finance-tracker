import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, ArrowLeftRight, TrendingUp, PieChart, BarChart3,
  Settings, BarChart2, BookOpen, Users, LogOut, X, Upload,
  FileSpreadsheet, CalendarClock,
} from 'lucide-react';

const navItems = [
  { to: '/',             icon: LayoutDashboard, label: 'Dashboard'   },
  { to: '/transactions', icon: ArrowLeftRight,  label: 'Transactions'},
  { to: '/income',       icon: TrendingUp,      label: 'Income'      },
  { to: '/budget',       icon: PieChart,        label: 'Expenses'    },
  { to: '/reports',      icon: BarChart3,       label: 'Reports'     },
  { to: '/plan',         icon: CalendarClock,   label: 'Plan'        },
  { to: '/summary',      icon: FileSpreadsheet, label: 'Summary'     },
  { to: '/persons',      icon: Users,           label: 'Person-wise' },
  { to: '/ledger',       icon: BookOpen,        label: 'Ledger'      },
  { to: '/bulk-upload',  icon: Upload,          label: 'Bulk Upload' },
  { to: '/settings',     icon: Settings,        label: 'Settings'    },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { logout, currentUser } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300',
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        )}
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className={cn(
          'fixed top-0 left-0 bottom-0 z-50 w-72 flex flex-col',
          'bg-[#0f1310] border-r border-white/[0.06]',
          'transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-6 pb-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C9A84C] to-[#A07830] flex items-center justify-center text-[#0f1310] font-bold text-base">
              ₹
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Finance Tracker</p>
              <p className="text-[11px] text-white/40">{currentUser}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/[0.08] transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <div className="space-y-0.5">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                    isActive
                      ? 'bg-[#C9A84C]/15 text-[#C9A84C]'
                      : 'text-white/50 hover:text-white hover:bg-white/[0.06]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-[#C9A84C]' : '')} />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Footer — logout */}
        <div className="p-3 border-t border-white/[0.06]">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-red-400/80 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}
