import { useEffect, useState } from 'react';
import { Sprout, ShieldCheck, PhoneCall, Database, Server } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { SpeakButton } from '../components/SpeakButton.jsx';
import { fetchHealthStatus, fetchSourcesStatus } from '../services/api.js';

export function HelpPage() {
  const { t } = useApp();
  const [health, setHealth] = useState(null);
  const [sources, setSources] = useState([]);

  useEffect(() => {
    fetchHealthStatus()
      .then((res) => setHealth(res))
      .catch(() => setHealth(null));
    fetchSourcesStatus()
      .then((res) => setSources(res?.sources || []))
      .catch(() => setSources([]));
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-3xl border-2 border-agri-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-900 sm:text-3xl">
            <Sprout className="h-8 w-8 text-agri-600" />
            <span>{t.helpTitle}</span>
          </h1>
          <SpeakButton text={`${t.aboutBody} ${t.sourceBody}`} label={t.listenGuide} />
        </div>

        <div className="mt-6 space-y-5">
          <div className="rounded-2xl bg-agri-50 p-5">
            <h2 className="text-lg font-extrabold text-agri-900">{t.aboutHeading}</h2>
            <p className="mt-2 text-base font-medium leading-relaxed text-slate-700">
              {t.aboutBody}
            </p>
          </div>

          <div className="rounded-2xl border border-agri-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-agri-900">
              <ShieldCheck className="h-5 w-5 text-agri-600" />
              <span>{t.sourceHeading}</span>
            </h2>
            <p className="mt-2 text-base font-medium leading-relaxed text-slate-700">
              {t.sourceBody}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <PhoneCall className="h-5 w-5 text-agri-600" />
              <span>{t.contactHeading}</span>
            </h2>
            <p className="mt-2 text-base font-medium text-slate-700">{t.contactBody}</p>
          </div>
        </div>
      </section>

      {/* Live System Readiness Card */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-extrabold text-agri-900">
            <Server className="h-5 w-5 text-agri-600" />
            <span>Backend API Status</span>
          </div>
          <p className="mt-2 text-base font-bold text-slate-800">
            {health ? `Connected (${health.service})` : t.serverNotConnected}
          </p>
        </div>

        <div className="rounded-3xl border-2 border-agri-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-extrabold text-agri-900">
            <Database className="h-5 w-5 text-agri-600" />
            <span>Database & Source Status</span>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-700">
            MongoDB: <span className="capitalize">{health?.database?.status || '—'}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-slate-700">
            data.gov.in API Key: {health?.dataSource?.apiKeyConfigured ? 'Configured' : 'Not set yet'}
          </p>
        </div>
      </section>

      {/* Honest Data Sources Registry */}
      {sources.length > 0 && (
        <section className="rounded-3xl border-2 border-agri-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-extrabold text-agri-900">Agricultural Data Source Status</h2>
          <div className="mt-4 space-y-3">
            {sources.map((s) => (
              <div
                key={s.code}
                className="flex flex-col gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-extrabold text-slate-900">{s.sourceName}</p>
                  <p className="text-xs font-medium text-slate-600">{s.notes}</p>
                </div>
                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    s.connectionStatus === 'configured' || s.connectionStatus === 'ready'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {s.connectionStatus.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

