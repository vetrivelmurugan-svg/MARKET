import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { History, Calendar, Database } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext.jsx';
import { fetchCrops, fetchMarkets, fetchPriceHistory } from '../services/api.js';
import { formatDateDisplay, formatINR } from '../utils/format.js';

export function HistoryPage() {
  const { lang, t, selectedMarketSlug } = useApp();
  const [searchParams] = useSearchParams();
  const [crops, setCrops] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [commodity, setCommodity] = useState(searchParams.get('commodity') || 'tomato');
  const [market, setMarket] = useState(
    searchParams.get('market') || selectedMarketSlug || 'paravai-madurai'
  );
  const [days, setDays] = useState('30');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchCrops(), fetchMarkets()]).then(([cRes, mRes]) => {
      setCrops(cRes?.data || []);
      setMarkets(mRes?.data || []);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPriceHistory({
      commodity,
      market,
      days,
      ...(fromDate ? { from: fromDate } : {}),
      ...(toDate ? { to: toDate } : {}),
    })
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [commodity, market, days, fromDate, toDate]);

  const records = data?.records || [];
  const chartData = [...records].reverse();

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
          <History className="h-7 w-7 text-agri-600" />
          <span>{lang === 'ta' ? 'விலை வரலாறு' : 'Historical Wholesale Prices'}</span>
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          {lang === 'ta'
            ? 'தேதி, சந்தை மற்றும் பயிர் வாரியாக முந்தைய சரிபார்க்கப்பட்ட விலைகளைப் பார்க்கலாம்.'
            : 'Explore dated historical wholesale price records without overwriting previous reporting days.'}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={commodity}
            onChange={(e) => setCommodity(e.target.value)}
            className="min-h-[48px] rounded-2xl border-2 border-agri-300 bg-agri-50 px-3 text-sm font-bold text-agri-900"
          >
            {crops.map((c) => (
              <option key={c.slug} value={c.slug}>
                {lang === 'ta' ? `${c.nameTa} (${c.nameEn})` : `${c.nameEn} (${c.nameTa})`}
              </option>
            ))}
          </select>

          <select
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            className="min-h-[48px] rounded-2xl border-2 border-agri-300 bg-agri-50 px-3 text-sm font-bold text-agri-900"
          >
            {markets.map((m) => (
              <option key={m.slug} value={m.slug}>
                {lang === 'ta' ? m.nameTa : m.nameEn}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 text-sm font-bold"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="min-h-[48px] rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 text-sm font-bold"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { key: '7', label: t.days7 },
            { key: '30', label: t.days30 },
            { key: 'all', label: lang === 'ta' ? 'அனைத்து தேதிகள்' : 'All Dates' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
                setDays(opt.key);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-bold ${
                days === opt.key && !fromDate
                  ? 'bg-agri-600 text-white'
                  : 'bg-agri-100 text-agri-800 hover:bg-agri-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Chart */}
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-agri-900">
          {lang === 'ta' ? 'விலை மாற்ற வரைபடம் (₹/கிலோ)' : 'Price Trend Chart (₹/kg normalized)'}
        </h2>
        {loading ? (
          <div className="mt-4 h-64 animate-pulse rounded-2xl bg-slate-100" />
        ) : chartData.length >= 2 ? (
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" />
                <XAxis dataKey="priceDate" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => [formatINR(val), '₹ / kg']} />
                <Line
                  type="monotone"
                  dataKey="pricePerKg"
                  stroke="#16a34a"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#15803d' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center rounded-2xl bg-slate-100 p-8 text-center text-slate-600">
            <Database className="h-9 w-9 text-slate-400" />
            <p className="mt-2 font-bold">{t.noHistory}</p>
          </div>
        )}
      </section>

      {/* Historical Table */}
      <section className="overflow-x-auto rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-agri-900">
          <Calendar className="h-5 w-5 text-agri-600" />
          <span>{lang === 'ta' ? 'தேதி வாரியான விலை பட்டியல்' : 'Dated Price Records'}</span>
        </h2>

        {records.length === 0 ? (
          <p className="rounded-2xl bg-slate-100 p-6 text-center text-sm font-bold text-slate-600">
            {t.dataUnavailable}
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-extrabold uppercase text-slate-500">
                <th className="py-2 pr-3">{t.reportingDate}</th>
                <th className="py-2 pr-3">{t.minPrice}</th>
                <th className="py-2 pr-3">{t.modalPrice}</th>
                <th className="py-2 pr-3">{t.maxPrice}</th>
                <th className="py-2 pr-3">₹ / kg</th>
                <th className="py-2 pr-3">{t.unitLabel}</th>
                <th className="py-2">{t.dataSource}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r._id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-bold">{formatDateDisplay(r.priceDate, lang)}</td>
                  <td className="py-2.5 pr-3">{formatINR(r.minPrice)}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-agri-800">{formatINR(r.modalPrice)}</td>
                  <td className="py-2.5 pr-3">{formatINR(r.maxPrice)}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-agri-900">
                    {r.pricePerKg !== null ? `${formatINR(r.pricePerKg)}/kg` : '—'}
                  </td>
                  <td className="py-2.5 pr-3 uppercase text-slate-600">{r.unit}</td>
                  <td className="py-2.5 text-xs font-semibold text-slate-600">
                    {r.sourceName} ({r.verificationStatus})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

