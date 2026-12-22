import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  LogOut,
  PlusCircle,
  AlertCircle,
  CheckCircle2,
  Database,
} from 'lucide-react';
import {
  adminLogin,
  adminSetupFirst,
  adminGetMe,
  adminGetOverview,
  adminTriggerSync,
  adminGetLogs,
  adminGetRecentPrices,
  adminCreateManualPrice,
  fetchCrops,
  fetchMarkets,
} from '../services/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatDateDisplay, formatDateTimeDisplay, formatINR } from '../utils/format.js';

export function AdminPage() {
  const { showToast } = useApp();
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState('login'); // 'login' | 'setup'
  const [form, setForm] = useState({ name: '', email: '', password: '', setupToken: '' });
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [logs, setLogs] = useState({ updateLogs: [], auditLogs: [] });
  const [recentPrices, setRecentPrices] = useState([]);
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [syncing, setSyncing] = useState(false);

  const [manualForm, setManualForm] = useState({
    cropId: '',
    marketId: '',
    priceDate: new Date().toISOString().slice(0, 10),
    minPrice: '',
    maxPrice: '',
    modalPrice: '',
    unit: 'kg',
    qualityGrade: 'all',
    gradeVerified: false,
    auditNote: '',
  });

  const loadDashboard = useCallback(async () => {
    try {
      const [ov, lg, rp, cr, mk] = await Promise.all([
        adminGetOverview(),
        adminGetLogs(),
        adminGetRecentPrices(),
        fetchCrops(),
        fetchMarkets(),
      ]);
      setOverview(ov);
      setLogs({ updateLogs: lg.updateLogs || [], auditLogs: lg.auditLogs || [] });
      setRecentPrices(rp.data || []);
      setCrops(cr.data || []);
      setMarkets(mk.data || []);
      if (cr.data?.[0]?._id) {
        setManualForm((prev) => ({
          ...prev,
          cropId: prev.cropId || cr.data[0]._id,
          marketId: prev.marketId || mk.data?.[0]?._id || '',
        }));
      }
    } catch {
      // handled cleanly
    }
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setAdmin(null);
      setOverview(null);
      showToast('Session expired. Please sign in again.', 'warning');
    };
    window.addEventListener('vc:session-expired', onExpired);
    return () => window.removeEventListener('vc:session-expired', onExpired);
  }, [showToast]);

  useEffect(() => {
    const token = localStorage.getItem('vc_admin_token');
    if (!token) {
      setChecking(false);
      return;
    }
    adminGetMe()
      .then((res) => {
        setAdmin(res.admin);
        return loadDashboard();
      })
      .catch(() => {
        localStorage.removeItem('vc_admin_token');
        setAdmin(null);
      })
      .finally(() => setChecking(false));
  }, [loadDashboard]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (mode === 'setup') {
        await adminSetupFirst(form);
        showToast('First admin created! Please sign in now.', 'success');
        setMode('login');
        return;
      }
      const res = await adminLogin({ email: form.email, password: form.password });
      localStorage.setItem('vc_admin_token', res.token);
      setAdmin(res.admin);
      await loadDashboard();
    } catch (err) {
      setAuthError(err?.response?.data?.message || 'Authentication failed.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('vc_admin_token');
    setAdmin(null);
    setOverview(null);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await adminTriggerSync();
      showToast(`Sync finished: ${res?.result?.status}`, 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Sync failed', 'warning');
    } finally {
      setSyncing(false);
    }
  };

  const handleManualPriceSubmit = async (e) => {
    e.preventDefault();
    try {
      await adminCreateManualPrice({
        ...manualForm,
        minPrice: Number(manualForm.minPrice),
        maxPrice: Number(manualForm.maxPrice),
        modalPrice: Number(manualForm.modalPrice),
      });
      showToast('Verified manual price saved and flagged clearly.', 'success');
      setManualForm((prev) => ({
        ...prev,
        minPrice: '',
        maxPrice: '',
        modalPrice: '',
        auditNote: '',
      }));
      await loadDashboard();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not save manual price', 'warning');
    }
  };

  if (checking) {
    return <div className="p-10 text-center font-bold text-slate-600">Checking admin session...</div>;
  }

  if (!admin) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border-2 border-agri-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-agri-900">
          <ShieldCheck className="h-7 w-7 text-agri-600" />
          <h1 className="text-2xl font-extrabold">Admin Portal</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Protected management dashboard for crops, markets, official sync, and audited price entries.
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              mode === 'login' ? 'bg-agri-600 text-white' : 'bg-agri-50 text-agri-800'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('setup')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              mode === 'setup' ? 'bg-agri-600 text-white' : 'bg-agri-50 text-agri-800'
            }`}
          >
            First-Time Setup
          </button>
        </div>

        {authError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
          {mode === 'setup' && (
            <>
              <input
                type="text"
                required
                placeholder="Admin Setup Token (from server/.env)"
                value={form.setupToken}
                onChange={(e) => setForm({ ...form, setupToken: e.target.value })}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold"
              />
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold"
              />
            </>
          )}
          <input
            type="email"
            required
            placeholder="Admin Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold"
          />
          <button
            type="submit"
            className="w-full rounded-2xl bg-agri-600 py-3 text-base font-extrabold text-white hover:bg-agri-700"
          >
            {mode === 'setup' ? 'Create First Admin' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900">
            <ShieldCheck className="h-7 w-7 text-agri-600" />
            <span>Admin Dashboard</span>
          </h1>
          <p className="text-sm font-semibold text-slate-600">
            Signed in as {admin.name} ({admin.email})
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-2xl bg-agri-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-agri-700"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            Sync Official API Now
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'overview', label: 'Overview & Freshness' },
          { key: 'manual', label: 'Manual Verified Entry' },
          { key: 'prices', label: 'Recent Prices' },
          { key: 'logs', label: 'Update & Audit Logs' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-2xl px-4 py-2.5 text-sm font-bold ${
              tab === item.key
                ? 'bg-agri-600 text-white'
                : 'border border-agri-200 bg-white text-agri-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-agri-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">Active Crops</p>
            <p className="mt-1 text-3xl font-extrabold text-agri-900">{overview.stats.cropCount}</p>
          </div>
          <div className="rounded-2xl border border-agri-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">Active Markets</p>
            <p className="mt-1 text-3xl font-extrabold text-agri-900">{overview.stats.marketCount}</p>
          </div>
          <div className="rounded-2xl border border-agri-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">Official / Manual Records</p>
            <p className="mt-1 text-3xl font-extrabold text-agri-900">
              {overview.stats.officialCount} / {overview.stats.manualCount}
            </p>
          </div>
          <div className="rounded-2xl border border-agri-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">Latest Reporting Date</p>
            <p className="mt-1 text-xl font-extrabold text-agri-900">
              {overview.stats.latestReportingDate || 'None yet'}
            </p>
          </div>
        </div>
      )}

      {tab === 'manual' && (
        <form
          onSubmit={handleManualPriceSubmit}
          className="space-y-4 rounded-3xl border-2 border-amber-300 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2 text-amber-800">
            <PlusCircle className="h-6 w-6" />
            <h2 className="text-xl font-extrabold">Add Verified Manual Price Entry</h2>
          </div>
          <p className="text-sm font-medium text-amber-900">
            Manual entries are ALWAYS flagged as <strong>Manual Verified (Not Official API)</strong> and logged in the audit trail.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              required
              value={manualForm.cropId}
              onChange={(e) => setManualForm({ ...manualForm, cropId: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            >
              {crops.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.nameEn} ({c.nameTa})
                </option>
              ))}
            </select>
            <select
              required
              value={manualForm.marketId}
              onChange={(e) => setManualForm({ ...manualForm, marketId: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            >
              {markets.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.nameEn}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={manualForm.priceDate}
              onChange={(e) => setManualForm({ ...manualForm, priceDate: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            />
            <select
              value={manualForm.unit}
              onChange={(e) => setManualForm({ ...manualForm, unit: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            >
              <option value="kg">₹ / kg</option>
              <option value="quintal">₹ / quintal</option>
              <option value="tonne">₹ / tonne</option>
            </select>
            <select
              value={manualForm.qualityGrade}
              onChange={(e) =>
                setManualForm({
                  ...manualForm,
                  qualityGrade: e.target.value,
                  gradeVerified: e.target.value !== 'all',
                })
              }
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            >
              <option value="all">No Grade Split (Market Overall)</option>
              <option value="A">Grade A – High Quality (Verified)</option>
              <option value="B">Grade B – Medium Quality (Verified)</option>
              <option value="C">Grade C – Low Quality (Verified)</option>
            </select>
            <input
              type="number"
              required
              min="1"
              placeholder="Min Price"
              value={manualForm.minPrice}
              onChange={(e) => setManualForm({ ...manualForm, minPrice: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Modal Price"
              value={manualForm.modalPrice}
              onChange={(e) => setManualForm({ ...manualForm, modalPrice: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Max Price"
              value={manualForm.maxPrice}
              onChange={(e) => setManualForm({ ...manualForm, maxPrice: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            />
            <input
              type="text"
              required
              minLength="3"
              placeholder="Verification note (source / bill / committee ref)"
              value={manualForm.auditNote}
              onChange={(e) => setManualForm({ ...manualForm, auditNote: e.target.value })}
              className="rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-bold"
            />
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-amber-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-amber-700"
          >
            Save Flagged Manual Entry
          </button>
        </form>
      )}

      {tab === 'prices' && (
        <div className="overflow-x-auto rounded-3xl border border-agri-200 bg-white p-4 shadow-sm">
          {recentPrices.length === 0 ? (
            <div className="flex flex-col items-center p-8 text-slate-600">
              <Database className="h-8 w-8 text-slate-400" />
              <p className="mt-2 font-bold">No market price records saved yet.</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-extrabold uppercase text-slate-500">
                  <th className="py-2 pr-3">Crop</th>
                  <th className="py-2 pr-3">Market</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Modal Price</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {recentPrices.map((r) => (
                  <tr key={r._id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-bold">{r.cropId?.nameEn || '—'}</td>
                    <td className="py-2.5 pr-3">{r.marketId?.nameEn || '—'}</td>
                    <td className="py-2.5 pr-3">{formatDateDisplay(r.priceDate, 'en')}</td>
                    <td className="py-2.5 pr-3 font-extrabold text-agri-800">
                      {formatINR(r.modalPrice)} / {r.unit}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          r.isManuallyEntered
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {r.isManuallyEntered ? 'Manual Verified' : 'Official API'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-agri-200 bg-white p-5">
            <h3 className="text-lg font-extrabold text-agri-900">Automatic Update Logs</h3>
            <div className="mt-3 space-y-2">
              {logs.updateLogs.length === 0 ? (
                <p className="text-sm text-slate-500">No update jobs recorded yet.</p>
              ) : (
                logs.updateLogs.map((l) => (
                  <div
                    key={l._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {l.status === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                      )}
                      <span>{l.sourceCode}</span>
                      <span className="uppercase text-slate-500">({l.status})</span>
                    </div>
                    <span className="text-slate-600">{l.message}</span>
                    <span className="text-slate-400">{formatDateTimeDisplay(l.createdAt, 'en')}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

