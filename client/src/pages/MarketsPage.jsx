import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { MapPin, Search, ArrowRight, Building2, Map } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchMarkets } from '../services/api.js';

export function MarketsPage() {
  const { lang, setSelectedMarketSlug, selectedMarketSlug } = useApp();
  const navigate = useNavigate();
  const [markets, setMarkets] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [districtFilter, setDistrictFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchMarkets()
      .then((res) => {
        setMarkets(res?.data || []);
        setDistricts(res?.districts || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return markets.filter((m) => {
      if (districtFilter && m.districtEn !== districtFilter) return false;
      if (!q) return true;
      return (
        m.nameEn.toLowerCase().includes(q) ||
        m.nameTa.toLowerCase().includes(q) ||
        m.districtEn.toLowerCase().includes(q) ||
        m.districtTa.toLowerCase().includes(q)
      );
    });
  }, [markets, districtFilter, search]);

  const handleOpenMarket = (slug) => {
    setSelectedMarketSlug(slug);
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
            <Building2 className="h-7 w-7 text-agri-600" />
            <span>
              {lang === 'ta'
                ? 'தமிழ்நாடு மொத்தச் சந்தைகள்'
                : 'Tamil Nadu Wholesale Markets'}
            </span>
          </h1>
          <Link
            to="/districts"
            className="inline-flex items-center gap-2 rounded-2xl bg-agri-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-agri-700"
          >
            <Map className="h-4 w-4" />
            <span>{lang === 'ta' ? '38 மாவட்டங்கள்' : 'All 38 Districts'}</span>
          </Link>
        </div>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          {lang === 'ta'
            ? 'மாவட்ட வாரியாகச் சந்தையைத் தேர்ந்தெடுத்து மொத்த விலைகளைப் பார்க்கவும்.'
            : 'Filter dynamically by district and select any wholesale market to check available prices.'}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ta' ? 'சந்தை அல்லது மாவட்டம் தேடு...' : 'Search market or district...'}
              className="min-h-[50px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-semibold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="min-h-[50px] w-full rounded-2xl border-2 border-agri-300 bg-agri-50 px-4 text-sm font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
          >
            <option value="">
              {lang === 'ta' ? `அனைத்து மாவட்டங்கள் (${districts.length})` : `All Districts (${districts.length})`}
            </option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <button
              key={m.slug}
              type="button"
              onClick={() => handleOpenMarket(m.slug)}
              className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-agri-500 hover:shadow-md ${
                selectedMarketSlug === m.slug ? 'border-agri-600 ring-2 ring-agri-200' : 'border-agri-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-agri-600" />
                  <div>
                    <h2 className="text-lg font-extrabold text-agri-900">
                      {lang === 'ta' ? m.nameTa : m.nameEn}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500">
                      {lang === 'ta' ? m.nameEn : m.nameTa}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-agri-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-agri-800">
                  {m.marketType}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-bold text-agri-800">
                <span>{lang === 'ta' ? m.districtTa : m.districtEn} • {m.state}</span>
                <span className="inline-flex items-center gap-1">
                  {lang === 'ta' ? 'விலை பார்' : 'View Prices'}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

