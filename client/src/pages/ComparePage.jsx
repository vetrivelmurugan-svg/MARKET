import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Award, MapPin, AlertCircle, Calendar, ArrowLeftRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchCrops, fetchMarkets, fetchMarketComparison } from '../services/api.js';
import { formatDateDisplay, formatINR } from '../utils/format.js';

export function ComparePage() {
  const { lang, t } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [crops, setCrops] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get('crop') || 'tomato');
  const [districtFilter, setDistrictFilter] = useState('');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCrops().then((res) => setCrops(res?.data || []));
    fetchMarkets().then((res) => setDistricts(res?.districts || []));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchMarketComparison(selectedSlug, districtFilter ? { district: districtFilter } : {})
      .then((res) => {
        if (active) setComparison(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSlug, districtFilter]);

  const handleSelectCrop = (slug) => {
    setSelectedSlug(slug);
    setSearchParams({ crop: slug });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
          <ArrowLeftRight className="h-7 w-7 text-agri-600" />
          <span>{t.compareTitle}</span>
        </h1>
        <p className="mt-1 text-base font-medium text-slate-600">{t.compareSubtitle}</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="compare-crop" className="text-sm font-extrabold text-agri-800">
              {t.selectCrop}
            </label>
            <select
              id="compare-crop"
              value={selectedSlug}
              onChange={(e) => handleSelectCrop(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-agri-300 bg-agri-50 px-4 text-base font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
            >
              {crops.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {lang === 'ta' ? `${c.nameTa} (${c.nameEn})` : `${c.nameEn} (${c.nameTa})`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="compare-district" className="text-sm font-extrabold text-agri-800">
              {lang === 'ta' ? 'மாவட்டம்' : 'Filter by District'}
            </label>
            <select
              id="compare-district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-agri-300 bg-agri-50 px-4 text-base font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
            >
              <option value="">{lang === 'ta' ? 'அனைத்து மாவட்டங்கள்' : 'All Districts'}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Best Available Market Highlight */}
      {comparison?.bestMarket && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-agri-700 to-agri-600 p-5 text-white shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-agri-900">
              <Award className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-agri-100">
                {t.bestMarketLabel}
              </p>
              <p className="text-xl font-extrabold">
                {lang === 'ta'
                  ? comparison.bestMarket.market.nameTa
                  : comparison.bestMarket.market.nameEn}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-extrabold">
              {formatINR(comparison.bestMarket.latest.modalPrice)}
            </p>
            <p className="text-xs font-semibold text-agri-100">
              / {t.unitShort[comparison.bestMarket.latest.unit]} •{' '}
              {formatDateDisplay(comparison.bestMarket.latest.priceDate, lang)}
            </p>
          </div>
        </section>
      )}

      {/* Market Comparison Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-3xl bg-white" />
          ))
        ) : (
          (comparison?.markets || []).map((row) => (
            <Link
              key={row.market.slug}
              to={`/crop/${selectedSlug}`}
              className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-5 shadow-sm transition hover:border-agri-500 ${
                comparison?.bestMarket?.market?.slug === row.market.slug
                  ? 'border-amber-400 ring-2 ring-amber-200'
                  : 'border-agri-200'
              }`}
            >
              <div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-agri-600" />
                  <div>
                    <h2 className="text-lg font-extrabold text-agri-900">
                      {lang === 'ta' ? row.market.nameTa : row.market.nameEn}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500">
                      {lang === 'ta' ? row.market.districtTa : row.market.districtEn}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {row.available && row.latest ? (
                  <>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-agri-800">
                        {formatINR(row.latest.modalPrice)}
                      </span>
                      <span className="text-sm font-bold text-slate-600">
                        / {t.unitShort[row.latest.unit]}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateDisplay(row.latest.priceDate, lang)} • {row.latest.sourceName}
                    </p>
                    {!row.comparable && (
                      <p className="mt-2 rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">
                        {t.incompatibleUnit}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-600">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    {t.dataUnavailable}
                  </p>
                )}
              </div>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}

