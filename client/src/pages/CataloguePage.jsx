import { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchFruitsPrices, fetchVegetablesPrices } from '../services/api.js';
import { CropCard } from '../components/CropCard.jsx';

export function CataloguePage({ category, titleTa, titleEn, emoji }) {
  const {
    lang,
    t,
    markets,
    selectedMarket,
    selectedMarketSlug,
    setSelectedMarketSlug,
    lastLiveEvent,
  } = useApp();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');

  const districts = useMemo(
    () => [...new Set(markets.map((m) => m.districtEn))].sort(),
    [markets]
  );

  const visibleMarkets = useMemo(
    () =>
      districtFilter
        ? markets.filter((m) => m.districtEn === districtFilter)
        : markets,
    [markets, districtFilter]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    const fetcher = category === 'fruit' ? fetchFruitsPrices : fetchVegetablesPrices;
    fetcher({ market: selectedMarketSlug, limit: 200 })
      .then((res) => {
        if (active) setPayload(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, selectedMarketSlug, lastLiveEvent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (payload?.items || []).filter(({ crop }) => {
      if (!q) return true;
      return (
        crop.nameEn.toLowerCase().includes(q) ||
        crop.nameTa.toLowerCase().includes(q) ||
        crop.slug.toLowerCase().includes(q)
      );
    });
  }, [payload, search]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
              <span>{emoji}</span>
              <span>{lang === 'ta' ? titleTa : titleEn}</span>
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {lang === 'ta' ? selectedMarket.nameTa : selectedMarket.nameEn} •{' '}
              {payload?.availableCount ?? 0} / {filtered.length}{' '}
              {lang === 'ta' ? 'பொருட்களுக்கு விலை உள்ளது' : 'items with price data'}
            </p>
          </div>
        </div>

        {/* Search + District Filter + Wholesale Market Selector */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-h-[48px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-semibold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={districtFilter}
            onChange={(e) => {
              const nextDist = e.target.value;
              setDistrictFilter(nextDist);
              const firstInDist = markets.find((m) => !nextDist || m.districtEn === nextDist);
              if (firstInDist) setSelectedMarketSlug(firstInDist.slug);
            }}
            className="min-h-[48px] w-full rounded-2xl border-2 border-agri-300 bg-agri-50 px-3 text-sm font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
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

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-agri-600" />
            <select
              value={selectedMarketSlug}
              onChange={(e) => setSelectedMarketSlug(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border-2 border-agri-300 bg-agri-50 pl-10 pr-3 text-sm font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
            >
              {(visibleMarkets.length > 0 ? visibleMarkets : [selectedMarket]).map((m) => (
                <option key={m.slug} value={m.slug}>
                  {lang === 'ta' ? m.nameTa : m.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {!loading && payload?.isUnverifiedPreview && (
        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 text-sm font-semibold text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>
            {lang === 'ta'
              ? 'கவனம்: சரிபார்க்கப்படாத இணையக் குறிப்பு விலை மட்டுமே (அரசு API அல்ல). தகவல் இல்லாத பொருட்கள் "தற்போது தகவல் இல்லை" எனக் காட்டப்படுகின்றன.'
              : 'Notice: Showing unverified public web tracker ranges for local preview only (NOT official AGMARKNET API data). Unavailable items honestly show "Data currently unavailable".'}
          </span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-10 text-center">
          <p className="text-lg font-bold text-slate-700">{t.noCropsFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => (
            <CropCard key={item.crop.slug} item={item} market={selectedMarket} />
          ))}
        </div>
      )}
    </div>
  );
}
