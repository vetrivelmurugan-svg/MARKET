/**
 * Browser Web Speech API helper for Tamil & English voice reading and voice search.
 * Gracefully handles devices/browsers that lack Tamil speech synthesis.
 */

export const isSpeechSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

export const stopSpeaking = () => {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
};

export const speakText = (text, lang = 'ta', { onStart, onEnd, onError } = {}) => {
  if (!isSpeechSupported()) {
    onError?.('unsupported');
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const preferredPrefix = lang === 'ta' ? 'ta' : 'en';
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(preferredPrefix === 'ta' ? 'ta-in' : 'en-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(preferredPrefix));

    if (matchingVoice) {
      utterance.voice = matchingVoice;
      utterance.lang = matchingVoice.lang;
    } else {
      utterance.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    }

    // Slightly slower rate so elderly and low-literacy listeners hear prices clearly
    utterance.rate = lang === 'ta' ? 0.88 : 0.94;
    utterance.pitch = 1.0;

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onError?.('speech_error');

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onError?.('speech_error');
    return false;
  }
};

export const buildCropSpeechMessage = ({ crop, market, latest, movement, lang = 'ta' }) => {
  const cropName = lang === 'ta' ? crop?.nameTa || crop?.nameEn : crop?.nameEn || crop?.nameTa;
  const marketName = lang === 'ta' ? market?.nameTa || market?.nameEn : market?.nameEn || market?.nameTa;

  if (!latest) {
    return lang === 'ta'
      ? `${marketName} சந்தையில் ${cropName} விலை தகவல் தற்போது இல்லை.`
      : `Price data for ${cropName} at ${marketName} is currently unavailable.`;
  }

  const unitWordTa =
    latest.unit === 'quintal' ? 'குவிண்டாலுக்கு' : latest.unit === 'tonne' ? 'டன்னுக்கு' : 'கிலோவுக்கு';
  const unitWordEn = `per ${latest.unit}`;

  let movementText = '';
  if (movement?.direction === 'up' && movement.diff !== null) {
    movementText =
      lang === 'ta'
        ? `முந்தைய அறிக்கை நாளை விட ${Math.abs(movement.diff)} ரூபாய் உயர்ந்துள்ளது.`
        : `Price increased by ${Math.abs(movement.diff)} rupees compared to the previous reporting day.`;
  } else if (movement?.direction === 'down' && movement.diff !== null) {
    movementText =
      lang === 'ta'
        ? `முந்தைய அறிக்கை நாளை விட ${Math.abs(movement.diff)} ரூபாய் குறைந்துள்ளது.`
        : `Price decreased by ${Math.abs(movement.diff)} rupees compared to the previous reporting day.`;
  } else if (movement?.direction === 'unchanged') {
    movementText =
      lang === 'ta' ? 'முந்தைய அறிக்கை நாளை விட விலையில் மாற்றம் இல்லை.' : 'No change from the previous reporting day.';
  }

  if (lang === 'ta') {
    return `${marketName}. ${cropName} விலை, ${unitWordTa} ${latest.modalPrice} ரூபாய். அறிக்கை தேதி ${latest.priceDate}. ${movementText}`;
  }

  return `${marketName}. ${cropName} price is ${latest.modalPrice} rupees ${unitWordEn}. Reporting date ${latest.priceDate}. ${movementText}`;
};

export const isVoiceSearchSupported = () =>
  typeof window !== 'undefined' &&
  ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

export const startVoiceSearch = ({ lang = 'ta', onResult, onError, onEnd }) => {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    onError?.('unsupported');
    return null;
  }
  const recognition = new SpeechRec();
  recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    onResult?.(transcript.trim());
  };
  recognition.onerror = () => onError?.('error');
  recognition.onend = () => onEnd?.();
  recognition.start();
  return recognition;
};

