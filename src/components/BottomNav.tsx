import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, ArrowLeftRight, TrendingUp,
  PieChart, BarChart3, Settings, Menu, CalendarClock, BookOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/',             icon: LayoutDashboard, label: 'Home'     },
  { to: '/transactions', icon: ArrowLeftRight,  label: 'Txns'     },
  { to: '/income',       icon: TrendingUp,      label: 'Income'   },
  { to: '/budget',       icon: PieChart,        label: 'Expenses' },
  { to: '/reports',      icon: BarChart3,       label: 'Reports'  },
  { to: '/plan',         icon: CalendarClock,   label: 'Plan'     },
  { to: '/ledger',       icon: BookOpen,        label: 'Ledger'   },
  { to: '/settings',     icon: Settings,        label: 'Settings' },
];

interface BottomNavProps {
  onSearchOpen?: () => void;
  onMenuOpen?: () => void;
}

export default function BottomNav({ onSearchOpen, onMenuOpen }: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/[0.06] lg:hidden"
      style={{ background: 'rgba(10,13,10,0.92)', backdropFilter: 'blur(20px) saturate(180%)' }}
    >
      <div className="flex items-center justify-around max-w-3xl mx-auto px-1 h-14">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-0.5 py-1 rounded-xl transition-all min-w-0 relative',
                isActive ? 'text-[#C9A84C]' : 'text-white/35 hover:text-white/70',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute -top-[1px] left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-[#C9A84C]" />
                )}
                <div className={cn(
                  'h-6 w-6 rounded-lg flex items-center justify-center transition-all',
                  isActive ? 'bg-[#C9A84C]/15' : '',
                )}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className={cn('text-[9px] font-medium leading-none', isActive ? 'text-[#C9A84C]' : '')}>
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}

        {/* Menu button */}
        <button
          onClick={onMenuOpen}
          className="flex flex-1 min-w-0 flex-col items-center gap-0.5 py-1 rounded-xl text-white/35 hover:text-white/70 transition-all"
        >
          <div className="h-6 w-6 rounded-lg flex items-center justify-center">
            <Menu className="h-3.5 w-3.5" />
          </div>
          <span className="text-[9px] font-medium leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
