import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, AlertTriangle, Calendar, ArrowLeftRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  fetchDistrictFruits,
  fetchDistrictPrices,
  fetchDistrictVegetables,
} from '../services/api.js';
import { formatDateDisplay, formatINR } from '../utils/format.js';

export function DistrictDetailPage() {
  const { districtId } = useParams();
  const { lang } = useApp();
  const [tab, setTab] = useState('all'); // 'all' | 'vegetable' | 'fruit'
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const fetcher =
      tab === 'vegetable'
        ? fetchDistrictVegetables
        : tab === 'fruit'
        ? fetchDistrictFruits
        : fetchDistrictPrices;
    fetcher(districtId)
      .then((res) => {
        if (active) setPayload(res);
      })
      .catch(() => {
        if (active) setPayload(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [districtId, tab]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-3xl bg-white" />;
  }

  if (!payload?.district) {
    return (
      <div className="rounded-3xl border-2 border-red-200 bg-red-50 p-8 text-center">
        <p className="text-lg font-extrabold text-red-900">District not found.</p>
        <Link to="/districts" className="mt-4 inline-block rounded-2xl bg-agri-600 px-5 py-2.5 font-bold text-white">
          Back to All 38 Districts
        </Link>
      </div>
    );
  }

  const { district, markets = [], items = [], isUnverifiedPreview } = payload;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/districts"
          className="inline-flex items-center gap-2 rounded-2xl border-2 border-agri-200 bg-white px-4 py-2 text-sm font-bold text-agri-900 hover:bg-agri-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'ta' ? 'அனைத்து 38 மாவட்டங்கள்' : 'All 38 Districts'}</span>
        </Link>
        <Link
          to={`/compare`}
          className="inline-flex items-center gap-2 rounded-2xl bg-agri-600 px-4 py-2 text-sm font-bold text-white hover:bg-agri-700"
        >
          <ArrowLeftRight className="h-4 w-4" />
          <span>{lang === 'ta' ? 'சந்தை ஒப்பீடு' : 'Compare Markets'}</span>
        </Link>
      </div>

      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-3xl font-extrabold text-agri-900">
          {lang === 'ta' ? district.nameTa : district.nameEn}
        </h1>
        <p className="mt-1 text-base font-bold text-slate-500">
          {lang === 'ta' ? district.nameEn : district.nameTa} • Tamil Nadu
        </p>

        {/* Markets in this district */}
        <div className="mt-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            {lang === 'ta'
              ? `சரிபார்க்கப்பட்ட சந்தைகள் (${markets.length})`
              : `Configured Wholesale Markets (${markets.length})`}
          </p>
          {markets.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-slate-100 p-3 text-sm font-semibold text-slate-600">
              {lang === 'ta'
                ? 'இந்த மாவட்டத்திற்கு இன்னும் சந்தைகள் சேர்க்கப்படவில்லை.'
                : 'No wholesale market is configured for this district yet.'}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {markets.map((m) => (
                <span
                  key={m.slug}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-agri-50 px-3 py-1.5 text-sm font-bold text-agri-900 ring-1 ring-agri-200"
                >
                  <MapPin className="h-4 w-4 text-agri-600" />
                  {lang === 'ta' ? m.nameTa : m.nameEn}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Category Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { key: 'all', label: lang === 'ta' ? 'அனைத்தும்' : 'All Prices' },
            { key: 'vegetable', label: lang === 'ta' ? '🥕 காய்கறிகள்' : '🥕 Vegetables' },
            { key: 'fruit', label: lang === 'ta' ? '🍌 பழங்கள்' : '🍌 Fruits' },
          ].map((tItem) => (
            <button
              key={tItem.key}
              type="button"
              onClick={() => setTab(tItem.key)}
              className={`rounded-2xl px-4 py-2 text-sm font-extrabold ${
                tab === tItem.key
                  ? 'bg-agri-600 text-white'
                  : 'bg-agri-50 text-agri-900 hover:bg-agri-100'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>
      </section>

      {isUnverifiedPreview && (
        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 text-sm font-semibold text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>
            {lang === 'ta'
              ? 'கவனம்: சரிபார்க்கப்படாத இணையக் குறிப்பு விலை மட்டுமே (அரசு API அல்ல).'
              : 'Notice: Unverified public web reference ranges for local preview only (NOT official AGMARKNET API data).'}
          </span>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50 p-10 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <p className="mt-3 text-xl font-extrabold text-amber-900">
            {lang === 'ta'
              ? 'இந்த மாவட்டத்திற்குச் சரிபார்க்கப்பட்ட சந்தை விலை தற்போது இல்லை.'
              : 'No verified market price available for this district.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((row, idx) => (
            <Link
              key={`${row.market.slug}-${row.crop.slug}-${idx}`}
              to={`/crop/${row.crop.slug}`}
              className="flex flex-col justify-between rounded-3xl border-2 border-agri-200 bg-white p-4 shadow-sm transition hover:border-agri-500"
            >
              <div className="flex items-center gap-3">
                <img
                  src={row.crop.imageUrl}
                  alt={row.crop.nameEn}
                  className="h-16 w-16 rounded-2xl object-cover"
                />
                <div>
                  <h2 className="text-lg font-extrabold text-agri-900">
                    {lang === 'ta' ? row.crop.nameTa : row.crop.nameEn}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {lang === 'ta' ? row.market.nameTa : row.market.nameEn}
                  </p>
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="flex items-baseline justify-between">
                  <span className={`text-2xl font-extrabold ${row.price.isUnverifiedReference ? 'text-amber-700' : 'text-agri-800'}`}>
                    {row.price.minPrice !== row.price.maxPrice
                      ? `₹${row.price.minPrice}–₹${row.price.maxPrice}`
                      : formatINR(row.price.modalPrice)}
                  </span>
                  <span className="text-xs font-bold text-slate-600">
                    / {row.price.unit}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDateDisplay(row.price.priceDate, lang)} • {row.price.sourceName}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

