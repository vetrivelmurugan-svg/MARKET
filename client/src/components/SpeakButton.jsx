import { useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import { speakText, stopSpeaking } from '../utils/speech.js';
import { useApp } from '../context/AppContext.jsx';

export function SpeakButton({
  text,
  label,
  size = 'md',
  className = '',
  stopPropagation = false,
}) {
  const { lang, t, showToast } = useApp();
  const [speaking, setSpeaking] = useState(false);

  const handleClick = (event) => {
    if (stopPropagation) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakText(text, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => {
        setSpeaking(false);
        showToast(t.voiceUnsupported, 'warning');
      },
    });
    if (!ok) {
      setSpeaking(false);
      showToast(t.voiceUnsupported, 'warning');
    }
  };

  const sizeStyles =
    size === 'lg'
      ? 'px-5 py-3.5 text-base gap-2.5 min-h-[52px]'
      : size === 'icon'
      ? 'h-12 w-12 justify-center'
      : 'px-4 py-2.5 text-sm gap-2 min-h-[44px]';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={speaking ? t.stopVoice : label || t.tapToHear}
      title={speaking ? t.stopVoice : label || t.tapToHear}
      className={`inline-flex items-center rounded-2xl font-bold shadow-sm transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-agri-500 focus:ring-offset-2 ${
        speaking
          ? 'bg-amber-500 text-white hover:bg-amber-600'
          : 'bg-agri-600 text-white hover:bg-agri-700'
      } ${sizeStyles} ${className}`}
    >
      {speaking ? (
        <Square className={size === 'lg' ? 'h-6 w-6 fill-current' : 'h-5 w-5 fill-current'} />
      ) : (
        <Volume2 className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'} />
      )}
      {size !== 'icon' && <span>{speaking ? t.stopVoice : label || t.listenGuide}</span>}
    </button>
  );
}

