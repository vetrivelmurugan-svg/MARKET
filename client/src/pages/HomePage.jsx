import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Mic,
  MapPin,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Clock,
  Info,
  Sprout,
  RefreshCw,
  ArrowRight,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchPriceSummary } from '../services/api.js';
import { CropCard } from '../components/CropCard.jsx';
import { SpeakButton } from '../components/SpeakButton.jsx';
import { formatDateDisplay, formatDateTimeDisplay, formatINR } from '../utils/format.js';
import { isVoiceSearchSupported, startVoiceSearch } from '../utils/speech.js';

export function HomePage() {
  const {
    lang,
    t,
    markets,
    selectedMarket,
    selectedMarketSlug,
    setSelectedMarketSlug,
    lastLiveEvent,
    showToast,
  } = useApp();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [listening, setListening] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPriceSummary(selectedMarketSlug);
      setSummary(data);
    } catch {
      setError(t.serverNotConnected);
    } finally {
      setLoading(false);
    }
  }, [selectedMarketSlug, t.serverNotConnected]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, lastLiveEvent]);

  const handleVoiceSearch = () => {
    if (!isVoiceSearchSupported()) {
      showToast(t.voiceSearchUnsupported, 'warning');
      return;
    }
    setListening(true);
    startVoiceSearch({
      lang,
      onResult: (text) => setSearch(text),
      onError: () => showToast(t.voiceSearchUnsupported, 'warning'),
      onEnd: () => setListening(false),
    });
  };

  const items = summary?.items || [];

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(({ crop }) => {
      if (category !== 'all' && crop.category !== category) return false;
      if (!q) return true;
      return (
        crop.nameEn.toLowerCase().includes(q) ||
        crop.nameTa.toLowerCase().includes(q) ||
        crop.slug.toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  const counts = useMemo(
    () => ({
      all: items.length,
      vegetable: items.filter((i) => i.crop.category === 'vegetable').length,
      fruit: items.filter((i) => i.crop.category === 'fruit').length,
      agricultural: items.filter((i) => i.crop.category === 'agricultural').length,
    }),
    [items]
  );

  const categories = [
    { key: 'all', label: t.catAll, emoji: '🧺', count: counts.all },
    { key: 'vegetable', label: t.catVegetable, emoji: '🥕', count: counts.vegetable },
    { key: 'fruit', label: t.catFruit, emoji: '🍌', count: counts.fruit },
    { key: 'agricultural', label: t.catAgricultural, emoji: '🌾', count: counts.agricultural },
  ];

  const availableCount = items.filter((i) => i.available).length;
  const marketName = lang === 'ta' ? selectedMarket.nameTa : selectedMarket.nameEn;

  return (
    <div className="space-y-6">
      {/* Big Welcoming Hero Banner for Farmers */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-agri-700 via-agri-600 to-agri-800 p-5 text-white shadow-md sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-sm font-bold backdrop-blur">
              <Sprout className="h-4 w-4" />
              <span>{lang === 'ta' ? 'தமிழ்நாடு சந்தை விலை' : 'Tamil Nadu Market Prices'}</span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold leading-tight sm:text-4xl">
              {lang === 'ta'
                ? 'விவசாயிகளுக்கான சந்தை விலை தகவல்கள்'
                : 'Market Price Information for Farmers'}
            </h1>
            <p className="mt-2 text-base font-medium text-agri-100 sm:text-lg">
              {lang === 'ta'
                ? 'Market Price Information for Farmers — படங்களைத் தொட்டு விலையை அறிந்து, தமிழ் குரலில் கேளுங்கள்.'
                : 'விவசாயிகளுக்கான சந்தை விலை தகவல்கள் — Tap any crop photo to check verified market prices.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <SpeakButton
                size="lg"
                text={t.guideSpeech}
                label={lang === 'ta' ? 'வழிகாட்டியைக் கேளுங்கள்' : 'Listen to Guide'}
                className="border-2 border-white bg-amber-500 text-white hover:bg-amber-600"
              />
              <Link
                to="/districts"
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-white/80 bg-agri-800/40 px-5 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-agri-800/60"
              >
                <span>{lang === 'ta' ? '38 மாவட்டங்கள்' : 'All 38 Districts'}</span>
              </Link>
              <Link
                to="/compare"
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-white px-5 py-3 text-base font-extrabold text-agri-900 shadow-sm transition hover:bg-agri-50"
              >
                <span>{t.compareMarketsBtn}</span>
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>

          {/* Market Selector Card */}
          <div className="w-full rounded-2xl bg-white p-4 text-slate-900 shadow-md lg:max-w-sm">
            <label
              htmlFor="market-select"
              className="flex items-center gap-2 text-sm font-extrabold text-agri-800"
            >
              <MapPin className="h-5 w-5 text-agri-600" />
              <span>{t.selectMarket}</span>
            </label>
            <select
              id="market-select"
              value={selectedMarketSlug}
              onChange={(e) => setSelectedMarketSlug(e.target.value)}
              className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-agri-300 bg-agri-50 px-3 text-base font-bold text-agri-900 focus:border-agri-600 focus:outline-none"
            >
              {(markets.length > 0 ? markets : [selectedMarket]).map((m) => (
                <option key={m.slug} value={m.slug}>
                  {lang === 'ta' ? `${m.nameTa} (${m.districtTa})` : `${m.nameEn} (${m.districtEn})`}
                </option>
              ))}
            </select>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4 text-agri-700" />
                {summary?.latestReportingDate
                  ? `${t.reportingDate}: ${formatDateDisplay(summary.latestReportingDate, lang)}`
                  : t.dataUnavailable}
              </span>
              <button
                type="button"
                onClick={loadSummary}
                className="inline-flex items-center gap-1 rounded-lg bg-agri-100 px-2.5 py-1 font-bold text-agri-800 hover:bg-agri-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                {t.retry}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Delayed Data Warning (shown when latest report is older than today) */}
      {summary?.isDelayed && summary?.latestReportingDate && (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
          <div>
            <p className="text-base font-extrabold">{t.delayedBannerTitle}</p>
            <p className="text-sm font-medium">
              {t.delayedBannerBody} <strong>{formatDateDisplay(summary.latestReportingDate, lang)}</strong>
              {summary.lastRetrievedAt && (
                <>
                  {' '}
                  • {t.lastRetrieved}: {formatDateTimeDisplay(summary.lastRetrievedAt, lang)}
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Honest Unverified Web Reference Preview Banner */}
      {!loading && !error && summary?.isUnverifiedPreview && (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
          <div>
            <p className="text-base font-extrabold">
              {lang === 'ta'
                ? 'கவனம்: சரிபார்க்கப்படாத இணையக் குறிப்பு விலை (அதிகாரப்பூர்வ அரசு API அல்ல)'
                : 'Notice: Unverified Public Web Reference Ranges (NOT Official AGMARKNET API Data)'}
            </p>
            <p className="mt-1 text-sm font-medium text-amber-900">
              {lang === 'ta'
                ? `இன்று (${summary.latestReportingDate}) இணையத் தளங்களில் வெளியான உத்தேச விலை வரம்புகள் மட்டுமே காட்டப்படுகின்றன. தகவல் இல்லாத பயிர்களுக்கு "தற்போது தகவல் இல்லை" என்றே காட்டப்படும். நேரடி அரசு தரவு இணைக்கப்படும்போது தானாக புதுப்பிக்கப்படும்.`
                : `Showing indicative ranges retrieved from public web trackers on ${summary.latestReportingDate} for local preview. Commodities without reported ranges still show "Data currently unavailable". Official automatic AGMARKNET updates will replace this once configured on the server.`}
            </p>
          </div>
        </div>
      )}

      {/* Honest Data Availability Banner when DB is empty / not connected */}
      {!loading && !error && availableCount === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-sky-200 bg-sky-50 p-4 text-sky-950">
          <Info className="mt-0.5 h-6 w-6 shrink-0 text-sky-600" />
          <div>
            <p className="text-base font-extrabold">{t.noPricesYetTitle}</p>
            <p className="mt-1 text-sm font-medium text-sky-900">{t.noPricesYetBody}</p>
          </div>
        </div>
      )}

      {/* Price Increase / Decrease Highlights (shown only when real movement exists) */}
      {(summary?.highlights?.increases?.length > 0 ||
        summary?.highlights?.decreases?.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border-2 border-green-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-green-800">
              <TrendingUp className="h-6 w-6" />
              <span>{t.priceUp}</span>
            </h2>
            <div className="mt-3 space-y-2">
              {summary.highlights.increases.length === 0 ? (
                <p className="text-sm text-slate-500">{t.dataUnavailable}</p>
              ) : (
                summary.highlights.increases.map((item) => (
                  <Link
                    key={item.crop.slug}
                    to={`/crop/${item.crop.slug}`}
                    className="flex items-center justify-between rounded-2xl bg-green-50 p-3 transition hover:bg-green-100"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={item.crop.imageUrl}
                        alt={item.crop.nameEn}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <div className="font-extrabold text-slate-900">
                          {lang === 'ta' ? item.crop.nameTa : item.crop.nameEn}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          {formatINR(item.latest.modalPrice)} / {t.unitShort[item.latest.unit]}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-green-600 px-3 py-1 text-sm font-bold text-white">
                      ▲ +{item.movement.percentChange ?? 0}%
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="rounded-3xl border-2 border-red-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-red-800">
              <TrendingDown className="h-6 w-6" />
              <span>{t.priceDown}</span>
            </h2>
            <div className="mt-3 space-y-2">
              {summary.highlights.decreases.length === 0 ? (
                <p className="text-sm text-slate-500">{t.dataUnavailable}</p>
              ) : (
                summary.highlights.decreases.map((item) => (
                  <Link
                    key={item.crop.slug}
                    to={`/crop/${item.crop.slug}`}
                    className="flex items-center justify-between rounded-2xl bg-red-50 p-3 transition hover:bg-red-100"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={item.crop.imageUrl}
                        alt={item.crop.nameEn}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <div className="font-extrabold text-slate-900">
                          {lang === 'ta' ? item.crop.nameTa : item.crop.nameEn}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          {formatINR(item.latest.modalPrice)} / {t.unitShort[item.latest.unit]}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-red-600 px-3 py-1 text-sm font-bold text-white">
                      ▼ {item.movement.percentChange ?? 0}%
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* Search Bar with Voice Mic + Big Category Buttons */}
      <section className="space-y-4 rounded-3xl border-2 border-agri-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-h-[56px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-12 pr-10 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-agri-500 focus:bg-white focus:outline-none sm:text-lg"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t.clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleVoiceSearch}
            title={t.voiceSearch}
            aria-label={t.voiceSearch}
            className={`inline-flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl font-bold text-white shadow-sm transition active:scale-95 ${
              listening ? 'animate-pulse bg-red-600' : 'bg-agri-600 hover:bg-agri-700'
            }`}
          >
            <Mic className="h-6 w-6" />
          </button>
        </div>

        {/* Big Picture-Emoji Category Filter Tabs */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold transition sm:text-base ${
                category === cat.key
                  ? 'border-agri-600 bg-agri-600 text-white shadow-sm'
                  : 'border-agri-200 bg-agri-50 text-agri-900 hover:bg-agri-100'
              }`}
            >
              <span className="text-xl" aria-hidden="true">
                {cat.emoji}
              </span>
              <span>
                {cat.label} ({cat.count})
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Crop Photo Grid */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-agri-900">
              {t.todayPrices} — {marketName}
            </h2>
            <p className="text-sm font-semibold text-slate-600">
              {availableCount} / {items.length} {t.availableCount}
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/vegetables"
              className="rounded-xl bg-agri-100 px-3 py-2 text-sm font-bold text-agri-800 hover:bg-agri-200"
            >
              🥕 {t.catVegetable}
            </Link>
            <Link
              to="/fruits"
              className="rounded-xl bg-agri-100 px-3 py-2 text-sm font-bold text-agri-800 hover:bg-agri-200"
            >
              🍌 {t.catFruit}
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 animate-pulse rounded-3xl border border-agri-100 bg-white"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-3xl border-2 border-red-200 bg-red-50 p-8 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
            <p className="mt-3 text-lg font-extrabold text-red-900">{error}</p>
            <button
              type="button"
              onClick={loadSummary}
              className="mt-4 rounded-2xl bg-red-600 px-6 py-3 text-base font-bold text-white hover:bg-red-700"
            >
              {t.retry}
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-10 text-center">
            <p className="text-lg font-bold text-slate-700">{t.noCropsFound}</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('all');
              }}
              className="mt-4 rounded-2xl bg-agri-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              {t.clearSearch}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item) => (
              <CropCard key={item.crop.slug} item={item} market={selectedMarket} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

