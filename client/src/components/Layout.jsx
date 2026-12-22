import { NavLink, Link } from 'react-router-dom';
import {
  Sprout,
  Home,
  ArrowLeftRight,
  Calculator,
  HelpCircle,
  ShieldCheck,
  Languages,
  CheckCircle2,
  AlertTriangle,
  Building2,
  History,
  Carrot,
  Cherry,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { SpeakButton } from './SpeakButton.jsx';

export function Layout({ children }) {
  const { lang, setLang, t, toast } = useApp();

  const navItems = [
    { to: '/', label: t.navHome, icon: Home, end: true },
    { to: '/vegetables', label: t.catVegetable, icon: Carrot },
    { to: '/fruits', label: t.catFruit, icon: Cherry },
    { to: '/markets', label: lang === 'ta' ? 'சந்தைகள்' : 'Markets', icon: Building2 },
    { to: '/history', label: lang === 'ta' ? 'வரலாறு' : 'History', icon: History },
    { to: '/compare', label: t.navCompare, icon: ArrowLeftRight },
    { to: '/calculator', label: t.navCalculator, icon: Calculator },
  ];

  const mobileNavItems = [
    { to: '/', label: t.navHome, icon: Home, end: true },
    { to: '/vegetables', label: lang === 'ta' ? 'காய்கள்' : 'Veg', icon: Carrot },
    { to: '/fruits', label: lang === 'ta' ? 'பழங்கள்' : 'Fruits', icon: Cherry },
    { to: '/compare', label: t.navCompare, icon: ArrowLeftRight },
  ];

  return (
    <div className="min-h-screen bg-agri-50 pb-24 md:pb-0">
      {/* Sticky High-Contrast Farmer-Friendly Header */}
      <header className="sticky top-0 z-40 border-b-2 border-agri-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5 focus:outline-none">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-agri-600 text-white shadow">
              <Sprout className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xl font-extrabold leading-tight text-agri-900">
                {t.appName}
              </div>
              <div className="text-xs font-semibold text-agri-700">{t.appSubtitle}</div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-base font-bold transition ${
                      isActive
                        ? 'bg-agri-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-agri-100 hover:text-agri-900'
                    }`
                  }
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Big Voice Guide + Tamil / English Switch */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <SpeakButton text={t.guideSpeech} label={t.listenGuide} />
            </div>
            <button
              type="button"
              onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
              aria-label="Switch Language"
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-agri-300 bg-agri-50 px-3.5 py-2 text-sm font-extrabold text-agri-900 transition hover:bg-agri-100 active:scale-95"
            >
              <Languages className="h-5 w-5 text-agri-700" />
              <span>{lang === 'ta' ? 'EN' : 'தமிழ்'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Live Notification Toast */}
      {toast && (
        <div className="fixed left-1/2 top-20 z-50 w-[92%] max-w-md -translate-x-1/2">
          <div
            className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold shadow-lg ${
              toast.type === 'success'
                ? 'bg-agri-700 text-white'
                : toast.type === 'warning'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-800 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-7">{children}</main>

      {/* Footer */}
      <footer className="mt-10 border-t-2 border-agri-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2 text-sm font-semibold text-agri-900">
            <Sprout className="h-5 w-5 text-agri-600" />
            <span>{t.allRights}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/help"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-agri-400 hover:text-agri-800"
            >
              <HelpCircle className="h-4 w-4" />
              <span>{t.navHelp}</span>
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-agri-400 hover:text-agri-800"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{t.navAdmin}</span>
            </Link>
          </div>
        </div>
      </footer>

      {/* Huge Mobile Bottom Navigation Bar (one-tap icon navigation for farmers) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-agri-200 bg-white shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:hidden"
      >
        <div className="grid grid-cols-4">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[68px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-extrabold transition ${
                    isActive
                      ? 'bg-agri-600 text-white'
                      : 'text-slate-700 hover:bg-agri-50'
                  }`
                }
              >
                <Icon className="h-6 w-6" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

