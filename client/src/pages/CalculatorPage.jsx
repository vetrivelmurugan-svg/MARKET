import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calculator, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { fetchCrops, fetchCropPriceDetail } from '../services/api.js';
import { SpeakButton } from '../components/SpeakButton.jsx';
import { formatINR } from '../utils/format.js';

export function CalculatorPage() {
  const { lang, t, selectedMarketSlug, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || 'tomato');
  const [quantity, setQuantity] = useState('100');
  const [sellingPrice, setSellingPrice] = useState(searchParams.get('price') || '');
  const [transportCost, setTransportCost] = useState('500');
  const [otherExpenses, setOtherExpenses] = useState('200');
  const [loadingPrice, setLoadingPrice] = useState(false);

  useEffect(() => {
    fetchCrops().then((res) => setCrops(res?.data || []));
  }, []);

  const qty = Math.max(0, Number(quantity) || 0);
  const price = Math.max(0, Number(sellingPrice) || 0);
  const transport = Math.max(0, Number(transportCost) || 0);
  const other = Math.max(0, Number(otherExpenses) || 0);

  const revenue = qty * price;
  const totalExpenses = transport + other;
  const estimatedProfit = revenue - totalExpenses;
  const selectedCrop = crops.find((c) => c.slug === cropSlug);

  const handleUseLatestPrice = async () => {
    setLoadingPrice(true);
    try {
      const res = await fetchCropPriceDetail(cropSlug, selectedMarketSlug);
      if (res?.available && res?.latest?.modalPrice) {
        setSellingPrice(String(res.latest.modalPrice));
      } else {
        showToast(t.dataUnavailable, 'warning');
      }
    } catch {
      showToast(t.serverNotConnected, 'warning');
    } finally {
      setLoadingPrice(false);
    }
  };

  const resultSpeech =
    lang === 'ta'
      ? `மதிப்பிடப்பட்ட கணக்கு. மொத்த வருமானம் ${revenue} ரூபாய். மொத்த செலவு ${totalExpenses} ரூபாய். ${
          estimatedProfit >= 0
            ? `மதிப்பிடப்பட்ட லாபம் ${estimatedProfit} ரூபாய்.`
            : `மதிப்பிடப்பட்ட நஷ்டம் ${Math.abs(estimatedProfit)} ரூபாய்.`
        } இது மதிப்பீடு மட்டுமே.`
      : `Estimate summary. Expected revenue is ${revenue} rupees. Total expenses ${totalExpenses} rupees. ${
          estimatedProfit >= 0
            ? `Estimated profit is ${estimatedProfit} rupees.`
            : `Estimated loss is ${Math.abs(estimatedProfit)} rupees.`
        } This is only an estimate.`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
              <Calculator className="h-7 w-7 text-agri-600" />
              <span>{t.calcTitle}</span>
            </h1>
            <p className="mt-1 text-base font-medium text-slate-600">{t.calcSubtitle}</p>
          </div>
          <SpeakButton text={resultSpeech} label={t.listenGuide} />
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <span>{t.calcEstimateWarning}</span>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-sm font-extrabold text-agri-900">{t.selectCrop}</label>
            <div className="mt-1.5 flex items-center gap-3">
              {selectedCrop && (
                <img
                  src={selectedCrop.imageUrl}
                  alt={selectedCrop.nameEn}
                  className="h-14 w-14 rounded-2xl border border-agri-200 object-cover"
                />
              )}
              <select
                value={cropSlug}
                onChange={(e) => setCropSlug(e.target.value)}
                className="min-h-[52px] flex-1 rounded-2xl border-2 border-agri-300 bg-agri-50 px-3 text-base font-bold text-agri-900"
              >
                {crops.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {lang === 'ta' ? `${c.nameTa} (${c.nameEn})` : `${c.nameEn} (${c.nameTa})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-sm font-extrabold text-agri-900">{t.calcQuantity}</label>
            <input
              type="number"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-lg font-extrabold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['50', '100', '250', '500'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuantity(preset)}
                  className="rounded-xl bg-agri-100 px-3 py-1 text-xs font-extrabold text-agri-800 hover:bg-agri-200"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-extrabold text-agri-900">{t.calcExpectedPrice}</label>
            <input
              type="number"
              min="0"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="0"
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-lg font-extrabold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUseLatestPrice}
              disabled={loadingPrice}
              className="mt-2 rounded-xl bg-agri-100 px-3 py-1 text-xs font-extrabold text-agri-800 hover:bg-agri-200"
            >
              {loadingPrice ? t.loading : t.useLatestPrice}
            </button>
          </div>

          <div>
            <label className="text-sm font-extrabold text-agri-900">{t.calcTransport}</label>
            <input
              type="number"
              min="0"
              value={transportCost}
              onChange={(e) => setTransportCost(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-lg font-extrabold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="text-sm font-extrabold text-agri-900">{t.calcOtherExpenses}</label>
            <input
              type="number"
              min="0"
              value={otherExpenses}
              onChange={(e) => setOtherExpenses(e.target.value)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-lg font-extrabold focus:border-agri-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Big Clear Visual Output */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border-2 border-agri-200 bg-white p-5 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-600">{t.calcRevenue}</p>
          <p className="mt-2 text-3xl font-extrabold text-agri-800">{formatINR(revenue)}</p>
        </div>
        <div className="rounded-3xl border-2 border-amber-200 bg-white p-5 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-600">{t.calcTotalExpenses}</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-700">{formatINR(totalExpenses)}</p>
        </div>
        <div
          className={`rounded-3xl border-2 p-5 text-center shadow-sm ${
            estimatedProfit >= 0
              ? 'border-green-400 bg-green-600 text-white'
              : 'border-red-400 bg-red-600 text-white'
          }`}
        >
          <p className="text-sm font-bold opacity-95">
            {estimatedProfit >= 0 ? t.calcProfit : t.calcLoss}
          </p>
          <p className="mt-2 text-3xl font-extrabold">{formatINR(Math.abs(estimatedProfit))}</p>
        </div>
      </section>
    </div>
  );
}

