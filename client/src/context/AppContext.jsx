import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io as socketIO } from 'socket.io-client';
import { translations } from '../i18n/translations.js';
import { fetchMarkets } from '../services/api.js';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => localStorage.getItem('vc_lang') || 'ta');
  const [markets, setMarkets] = useState([]);
  const [selectedMarketSlug, setSelectedMarketSlugState] = useState(
    () => localStorage.getItem('vc_market') || 'paravai-madurai'
  );
  const [lastLiveEvent, setLastLiveEvent] = useState(null);
  const [toast, setToast] = useState(null);

  const t = translations[lang] || translations.ta;

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((current) => (current && current.message === message ? null : current));
    }, 4000);
  }, []);

  const setLang = useCallback((nextLang) => {
    const valid = nextLang === 'en' ? 'en' : 'ta';
    setLangState(valid);
    localStorage.setItem('vc_lang', valid);
    document.documentElement.lang = valid;
  }, []);

  const setSelectedMarketSlug = useCallback((slug) => {
    setSelectedMarketSlugState(slug);
    localStorage.setItem('vc_market', slug);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let active = true;
    fetchMarkets()
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setMarkets(res.data);
        }
      })
      .catch(() => {
        // Handled cleanly on pages showing connection warning
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || '';
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    // Only open a Socket.IO connection when a backend URL is configured or running locally
    if (!socketUrl && !isLocalHost) {
      return undefined;
    }

    const socket = socketIO(socketUrl || window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('prices:updated', (payload) => {
      setLastLiveEvent({ ...payload, receivedAt: Date.now() });
      showToast(translations[localStorage.getItem('vc_lang') || 'ta'].liveUpdated, 'success');
    });

    return () => {
      socket.disconnect();
    };
  }, [showToast]);

  const selectedMarket =
    markets.find((m) => m.slug === selectedMarketSlug) ||
    markets.find((m) => m.isDefault) ||
    markets[0] || {
      slug: 'paravai-madurai',
      nameEn: 'Paravai Vegetable Market',
      nameTa: 'பரவை காய்கறிச் சந்தை',
      districtEn: 'Madurai',
      districtTa: 'மதுரை',
    };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        markets,
        selectedMarket,
        selectedMarketSlug,
        setSelectedMarketSlug,
        lastLiveEvent,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};

