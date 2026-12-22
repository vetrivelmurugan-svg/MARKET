import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Award,
  ArrowLeftRight,
  Calculator,
  Database,
} from 'lucide-react';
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
import { fetchCropPriceDetail } from '../services/api.js';
import { SpeakButton } from '../components/SpeakButton.jsx';
import { MovementBadge } from '../components/MovementBadge.jsx';
import {
  formatDateDisplay,
  formatDateTimeDisplay,
  formatINR,
  getApproxPerKg,
} from '../utils/format.js';
import { buildCropSpeechMessage } from '../utils/speech.js';

export function CropDetailsPage() {
  const { slug } = useParams();
  const { lang, t, markets, selectedMarketSlug, setSelectedMarketSlug, lastLiveEvent } = useApp();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyRange, setHistoryRange] = useState('7');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchCropPriceDetail(slug, selectedMarketSlug);
      setDetail(res);
    } catch {
      setError(t.serverNotConnected);
    } finally {
      setLoading(false);
    }
  }, [slug, selectedMarketSlug, t.serverNotConnected]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, lastLiveEvent]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-40 animate-pulse rounded-2xl bg-white" />
        <div className="h-96 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (error || !detail?.crop) {
    return (
      <div className="rounded-3xl border-2 border-red-200 bg-red-50 p-8 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
        <p className="mt-3 text-lg font-extrabold text-red-900">{error || t.dataUnavailable}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-agri-600 px-5 py-3 text-base font-bold text-white"
        >
          <ArrowLeft className="h-5 w-5" />
          {t.backHome}
        </Link>
      </div>
    );
  }

  const { crop, market, available, latest, previous, movement, isDelayed, qualityGrades } = detail;
  const chartData = historyRange === '7' ? detail.history7Days || [] : detail.history30Days || [];
  const speechMsg = buildCropSpeechMessage({ crop, market, latest, movement, lang });
  const unitName = t.unitShort[latest?.unit || crop.defaultUnit] || crop.defaultUnit;
  const approxPerKg = latest ? getApproxPerKg(latest.modalPrice, latest.unit) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-agri-200 bg-white px-4 py-2 text-base font-bold text-agri-900 hover:bg-agri-50"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>{t.backHome}</span>
        </Link>

        {/* Quick Market Switcher */}
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-agri-700" />
          <select
            value={selectedMarketSlug}
            onChange={(e) => setSelectedMarketSlug(e.target.value)}
            className="min-h-[48px] rounded-2xl border-2 border-agri-300 bg-white px-3 text-sm font-bold text-agri-900"
          >
            {(markets.length > 0 ? markets : [market]).map((m) => (
              <option key={m.slug} value={m.slug}>
                {lang === 'ta' ? m.nameTa : m.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Crop Header Card */}
      <section className="overflow-hidden rounded-3xl border-2 border-agri-200 bg-white shadow-sm">
        <div className="grid md:grid-cols-5">
          <div className="md:col-span-2">
            <img
              src={crop.imageUrl}
              alt={`${crop.nameTa} ${crop.nameEn}`}
              className="h-64 w-full object-cover md:h-full"
            />
          </div>

          <div className="flex flex-col justify-between p-5 sm:p-7 md:col-span-3">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-3xl font-extrabold text-agri-900 sm:text-4xl">
                    {lang === 'ta' ? crop.nameTa : crop.nameEn}
                  </h1>
                  <p className="mt-1 text-lg font-bold text-slate-500">
                    {lang === 'ta' ? crop.nameEn : crop.nameTa}
                  </p>
                </div>
                <SpeakButton size="lg" text={speechMsg} label={t.listenGuide} />
              </div>

              <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-agri-50 px-3.5 py-2 text-sm font-bold text-agri-900">
                <MapPin className="h-4 w-4 text-agri-600" />
                <span>
                  {lang === 'ta'
                    ? `${market.nameTa} (${market.districtTa})`
                    : `${market.nameEn} (${market.districtEn})`}
                </span>
              </div>

              {isDelayed && latest && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <span>
                    {t.delayedBannerBody} <strong>{formatDateDisplay(latest.priceDate, lang)}</strong>
                  </span>
                </div>
              )}

              {/* Price Display OR Honest Unavailable Message */}
              {available && latest ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl bg-agri-50 p-4 ring-1 ring-agri-200">
                    <p className="text-sm font-bold text-agri-800">{t.latestPrice}</p>
                    <div className="mt-1 flex flex-wrap items-baseline gap-3">
                      <span className="text-4xl font-extrabold text-agri-900 sm:text-5xl">
                        {formatINR(latest.modalPrice)}
                      </span>
                      <span className="text-lg font-extrabold text-agri-700">
                        / {unitName}
                      </span>
                    </div>
                    {approxPerKg !== null && (
                      <p className="mt-1 text-sm font-semibold text-slate-600">
                        ({t.approxPerKg}: {formatINR(approxPerKg)} / {t.unitShort.kg})
                      </p>
                    )}
                    <div className="mt-3">
                      <MovementBadge movement={movement} />
                    </div>
                  </div>

                  {/* Min / Max / Previous */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-bold text-slate-500">{t.minPrice}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900">
                        {formatINR(latest.minPrice)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-bold text-slate-500">{t.maxPrice}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900">
                        {formatINR(latest.maxPrice)}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:col-span-1">
                      <p className="text-xs font-bold text-slate-500">{t.previousPrice}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900">
                        {previous ? formatINR(previous.modalPrice) : '—'}
                      </p>
                      {previous && (
                        <p className="text-[11px] font-semibold text-slate-500">
                          {formatDateDisplay(previous.priceDate, lang)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Source & Timestamp Metadata */}
                  <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5">
                      <Calendar className="h-4 w-4 text-agri-700" />
                      {t.reportingDate}: {formatDateDisplay(latest.priceDate, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5">
                      <Clock className="h-4 w-4 text-agri-700" />
                      {t.lastRetrieved}: {formatDateTimeDisplay(latest.retrievedAt, lang)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 ${
                        latest.isUnverifiedReference || latest.isManuallyEntered
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-green-100 text-green-900'
                      }`}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {latest.isUnverifiedReference
                        ? lang === 'ta'
                          ? 'சரிபார்க்கப்படாத இணையக் குறிப்பு (அரசு API அல்ல)'
                          : 'Unverified Web Reference (Not Official API)'
                        : latest.isManuallyEntered
                        ? t.manualEntryBadge
                        : t.officialBadge}{' '}
                      ({latest.sourceName})
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-6 text-center">
                  <Database className="mx-auto h-10 w-10 text-amber-600" />
                  <h2 className="mt-2 text-2xl font-extrabold text-amber-900">
                    {t.dataUnavailable}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-amber-800">{t.noPricesYetBody}</p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={`/compare?crop=${crop.slug}`}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-agri-600 px-5 py-3 text-base font-extrabold text-white shadow-sm hover:bg-agri-700"
              >
                <ArrowLeftRight className="h-5 w-5" />
                <span>{t.compareMarketsBtn}</span>
              </Link>
              <Link
                to={`/calculator?crop=${crop.slug}${latest ? `&price=${latest.modalPrice}&unit=${latest.unit}` : ''}`}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-agri-600 bg-white px-5 py-3 text-base font-extrabold text-agri-800 hover:bg-agri-50"
              >
                <Calculator className="h-5 w-5" />
                <span>{t.navCalculator}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quality-Wise Prices (strictly verified only — NEVER assumes Min=Low or Max=High) */}
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-agri-900">
          <Award className="h-6 w-6 text-agri-600" />
          <span>{t.qualityTitle}</span>
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { grade: 'C', label: t.gradeC, tone: 'border-slate-200 bg-slate-50 text-slate-800' },
            { grade: 'B', label: t.gradeB, tone: 'border-sky-200 bg-sky-50 text-sky-900' },
            { grade: 'A', label: t.gradeA, tone: 'border-agri-300 bg-agri-50 text-agri-900' },
          ].map(({ grade, label, tone }) => {
            const found = qualityGrades?.available
              ? qualityGrades.grades.find((g) => g.qualityGrade === grade)
              : null;
            return (
              <div key={grade} className={`rounded-2xl border-2 p-4 text-center ${tone}`}>
                <p className="text-sm font-extrabold">{label}</p>
                {found ? (
                  <>
                    <p className="mt-2 text-3xl font-extrabold">{formatINR(found.modalPrice)}</p>
                    <p className="text-xs font-semibold opacity-75">/ {t.unitShort[found.unit]}</p>
                  </>
                ) : (
                  <p className="mt-2 text-sm font-bold text-slate-500">
                    {lang === 'ta' ? 'மூலத்தில் தகவல் இல்லை' : 'Not provided by source'}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {!qualityGrades?.available && (
          <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm font-semibold text-amber-900">
            {lang === 'ta'
              ? 'இந்த மூலத்திலிருந்து தர வாரியான விலை தகவல் இல்லை. குறைந்த விலையை குறைந்த தரம் என்றோ, அதிக விலையை உயர்ந்த தரம் என்றோ நாங்கள் தவறாகக் கணக்கிடுவதில்லை.'
              : 'Quality-wise price information is not available from this source. We never assume Minimum Price = Low Quality or Maximum Price = High Quality.'}
          </p>
        )}
      </section>

      {/* 7-Day & 30-Day Price History Chart */}
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-agri-900">{t.historyTitle}</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setHistoryRange('7')}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-bold ${
                historyRange === '7'
                  ? 'bg-agri-600 text-white'
                  : 'bg-agri-100 text-agri-800 hover:bg-agri-200'
              }`}
            >
              {t.days7}
            </button>
            <button
              type="button"
              onClick={() => setHistoryRange('30')}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-bold ${
                historyRange === '30'
                  ? 'bg-agri-600 text-white'
                  : 'bg-agri-100 text-agri-800 hover:bg-agri-200'
              }`}
            >
              {t.days30}
            </button>
          </div>
        </div>

        {chartData.length >= 2 ? (
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" />
                <XAxis dataKey="priceDate" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [formatINR(value), t.modalPrice]}
                  labelFormatter={(label) => `${t.reportingDate}: ${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="modalPrice"
                  stroke="#16a34a"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#15803d' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-slate-100 p-8 text-center text-base font-semibold text-slate-600">
            {t.noHistory}
          </div>
        )}
      </section>
    </div>
  );
}

