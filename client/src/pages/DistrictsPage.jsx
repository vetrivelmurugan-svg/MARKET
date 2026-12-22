import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Map, Search, MapPin, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchDistricts } from '../services/api.js';

export function DistrictsPage() {
  const { lang } = useApp();
  const [districts, setDistricts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchDistricts({ limit: 50 })
      .then((res) => setDistricts(res?.data || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter(
      (d) =>
        d.nameEn.toLowerCase().includes(q) ||
        d.nameTa.toLowerCase().includes(q) ||
        d.slug.includes(q) ||
        (d.aliases || []).some((a) => a.toLowerCase().includes(q))
    );
  }, [districts, search]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
          <Map className="h-7 w-7 text-agri-600" />
          <span>
            {lang === 'ta'
              ? 'தமிழ்நாட்டின் 38 மாவட்டங்கள்'
              : 'All 38 Districts of Tamil Nadu'}
          </span>
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          {lang === 'ta'
            ? 'உங்கள் மாவட்டத்தைத் தேர்ந்தெடுத்து, அங்குள்ள சரிபார்க்கப்பட்ட மொத்தச் சந்தை விலைகளைப் பார்க்கவும்.'
            : 'Select any Tamil Nadu district to view verified wholesale markets and available commodity prices.'}
        </p>

        <div className="relative mt-4 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'ta'
                ? 'மாவட்டப் பெயரைத் தேடுங்கள் (தமிழ் / English)...'
                : 'Search district name (Tamil / English)...'
            }
            className="min-h-[50px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-semibold focus:border-agri-500 focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((d) => (
            <Link
              key={d.slug}
              to={`/districts/${d.slug}`}
              className="group flex flex-col justify-between rounded-2xl border-2 border-agri-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-agri-500 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-agri-600" />
                  <div>
                    <h2 className="text-lg font-extrabold text-agri-900">
                      {lang === 'ta' ? d.nameTa : d.nameEn}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500">
                      {lang === 'ta' ? d.nameEn : d.nameTa}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-agri-600" />
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-bold text-slate-600">
                <span>
                  {lang === 'ta' ? `சந்தைகள்: ${d.marketCount}` : `Markets: ${d.marketCount}`}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    d.availableCommodityCount > 0
                      ? 'bg-agri-100 text-agri-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {lang === 'ta'
                    ? `விலைகள்: ${d.availableCommodityCount}`
                    : `Prices: ${d.availableCommodityCount}`}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

