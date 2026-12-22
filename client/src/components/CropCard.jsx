import { Link, useNavigate } from 'react-router-dom';
import { Clock, AlertCircle, ChevronRight, History, Sprout } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { SpeakButton } from './SpeakButton.jsx';
import { MovementBadge } from './MovementBadge.jsx';
import { formatDateDisplay, formatINR, getApproxPerKg } from '../utils/format.js';
import { buildCropSpeechMessage } from '../utils/speech.js';

export function CropCard({ item, market }) {
  const { lang, t } = useApp();
  const navigate = useNavigate();
  const { crop, available, latest, movement } = item;

  const primaryName = lang === 'ta' ? crop.nameTa : crop.nameEn;
  const secondaryName = lang === 'ta' ? crop.nameEn : crop.nameTa;
  const unitText = t.unitShort[latest?.unit || crop.defaultUnit] || crop.defaultUnit;
  const approxKg = latest ? getApproxPerKg(latest.modalPrice, latest.unit) : null;
  const speechMsg = buildCropSpeechMessage({ crop, market, latest, movement, lang });

  return (
    <Link
      to={`/crop/${crop.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-3xl border-2 border-agri-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-agri-500 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-agri-500"
    >
      {/* Large, unmistakable crop photograph */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {crop.imageUrl ? (
          <img
            src={crop.imageUrl}
            alt={`${crop.nameTa} ${crop.nameEn}`}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-agri-100 text-agri-600">
            <Sprout className="h-14 w-14" />
          </div>
        )}
        {/* Floating big speaker button — tap to hear price without reading */}
        <div className="absolute right-2.5 top-2.5">
          <SpeakButton
            size="icon"
            text={speechMsg}
            stopPropagation
            className="border-2 border-white shadow-lg"
          />
        </div>
        {latest?.isManuallyEntered && (
          <span className="absolute bottom-2 left-2 rounded-full bg-amber-600/95 px-2.5 py-1 text-[11px] font-bold text-white shadow">
            Manual
          </span>
        )}
        {latest?.isUnverifiedReference && (
          <span className="absolute bottom-2 left-2 rounded-full bg-amber-500/95 px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
            {lang === 'ta' ? 'இணையக் குறிப்பு' : 'Web Ref (Unverified)'}
          </span>
        )}
      </div>

      {/* Clear crop names + price */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-xl font-extrabold leading-snug text-agri-900">
            {primaryName}
          </h3>
          <p className="text-sm font-medium text-slate-500">{secondaryName}</p>
        </div>

        <div className="mt-3 border-t border-slate-100 pt-3">
          {available && latest ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className={`text-3xl font-extrabold ${latest.isUnverifiedReference ? 'text-amber-700' : 'text-agri-800'}`}>
                  {latest.minPrice !== latest.maxPrice
                    ? `₹${latest.minPrice}–₹${latest.maxPrice}`
                    : formatINR(latest.modalPrice)}
                </span>
                <span className="rounded-lg bg-agri-100 px-2 py-0.5 text-sm font-bold text-agri-800">
                  / {unitText}
                </span>
              </div>
              {latest.isUnverifiedReference && (
                <p className="mt-1 text-[11px] font-bold text-amber-700">
                  {lang === 'ta' ? 'அதிகாரப்பூர்வ அரசு API அல்ல' : 'Not official AGMARKNET API'}
                </p>
              )}
              {approxKg !== null && (
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  ({t.approxPerKg}: {formatINR(approxKg)} / {t.unitShort.kg})
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <MovementBadge movement={movement} compact />
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateDisplay(latest.priceDate, lang)}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-100 px-3 py-2.5 text-slate-700">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
                <span className="text-sm font-bold">{t.dataUnavailable}</span>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </div>
          )}

          {/* Direct View History shortcut (button avoids nested <a> inside <Link>) */}
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                navigate(`/history?commodity=${crop.slug}&market=${market?.slug || 'paravai-madurai'}`);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-agri-50 px-2.5 py-1 text-xs font-bold text-agri-800 ring-1 ring-agri-200 transition hover:bg-agri-100"
            >
              <History className="h-3.5 w-3.5" />
              <span>{lang === 'ta' ? 'வரலாறு பார்' : 'View History'}</span>
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
}

