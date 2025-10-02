import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { TextInput } from './components/TextInput';
import { Select } from './components/Select';
import { Button } from './components/Button';
import { AuctionItem, UserCredentials } from './types';
import { PriceIcon } from './components/icons/PriceIcon';
import { ClockIcon } from './components/icons/ClockIcon';
import { LinkIcon } from './components/icons/LinkIcon';
import { LoginModal } from './components/LoginModal';
import { translations, Language } from './translations';

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        sendData: (data: string) => void;
        ready: () => void;
      };
    };
  }
}

const COOLDOWN_PERIOD_MS = 2 * 60 * 60 * 1000; // 2 hours

const initialFormState: AuctionItem = {
  giftLink: '',
  startingPrice: '',
  currency: 'IQD',
  duration: '1',
};

export default function App() {
  const [formData, setFormData] = useState<AuctionItem>(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [cooldownEndTime, setCooldownEndTime] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState('');
  const [lang, setLang] = useState<Language>('en');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  useEffect(() => {
    window.Telegram?.WebApp?.ready();
  }, []);
  
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const lastAuctionTimestamp = localStorage.getItem('lastAuctionTimestamp');
    if (lastAuctionTimestamp) {
      const endTime = parseInt(lastAuctionTimestamp, 10) + COOLDOWN_PERIOD_MS;
      if (endTime > Date.now()) {
        setCooldownEndTime(endTime);
      } else {
        localStorage.removeItem('lastAuctionTimestamp');
      }
    }
  }, []);

  useEffect(() => {
    if (!cooldownEndTime) return;

    const updateTimer = () => {
      const now = Date.now();
      const remaining = cooldownEndTime - now;

      if (remaining <= 0) {
        setTimeLeft('');
        setCooldownEndTime(null);
        localStorage.removeItem('lastAuctionTimestamp');
        clearInterval(timerInterval);
      } else {
        const hours = Math.floor(remaining / (1000 * 60 * 60));
        const minutes = Math.floor((remaining / (1000 * 60)) % 60);
        const seconds = Math.floor((remaining / 1000) % 60);
        setTimeLeft(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      }
    };

    const timerInterval = setInterval(updateTimer, 1000);
    updateTimer();

    return () => clearInterval(timerInterval);
  }, [cooldownEndTime]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    
    if (!formData.giftLink || !formData.startingPrice) {
        setError(translations[lang].form.validationError);
        return;
    }

    setIsSubmitting(true);

    if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.sendData) {
      try {
        window.Telegram.WebApp.sendData(JSON.stringify(formData));
        const now = Date.now();
        localStorage.setItem('lastAuctionTimestamp', String(now));
        setCooldownEndTime(now + COOLDOWN_PERIOD_MS);
        setSuccessMessage(translations[lang].form.submitSuccess);
      } catch (err) {
        setError(translations[lang].form.submitError);
        console.error('Telegram.WebApp.sendData error:', err);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      console.log('Telegram Web App script not found. Simulating submission:', formData);
      setTimeout(() => {
        setIsSubmitting(false);
        setSuccessMessage(translations[lang].form.submitSuccessSimulation);
        const now = Date.now();
        localStorage.setItem('lastAuctionTimestamp', String(now));
        setCooldownEndTime(now + COOLDOWN_PERIOD_MS);
      }, 1500);
    }
  };

  const handleLogin = (user: string, pass: string) => {
    setAuthError(null);
    setAuthSuccess(null);
    // IMPORTANT: Storing credentials in localStorage is insecure and for demonstration purposes only.
    // In a production application, you MUST validate credentials on a secure backend server.
    const storedUsers: UserCredentials[] = JSON.parse(localStorage.getItem('users') || '[]');
    const foundUser = storedUsers.find(u => u.username === user);

    if (foundUser && foundUser.password === pass) {
      setIsAuthenticated(true);
    } else {
      setAuthError(translations[lang].login.error);
    }
  };

  const handleSignUp = (user: string, pass: string): boolean => {
    setAuthError(null);
    setAuthSuccess(null);

    // IMPORTANT: In a production app, this logic should be on a backend server.
    const storedUsers: UserCredentials[] = JSON.parse(localStorage.getItem('users') || '[]');
    const userExists = storedUsers.some(u => u.username === user);

    if (userExists) {
        setAuthError(translations[lang].signup.validation.usernameExists);
        return false;
    }

    const newUser = { username: user, password: pass };
    localStorage.setItem('users', JSON.stringify([...storedUsers, newUser]));
    
    setAuthSuccess(translations[lang].signup.success);
    setTimeout(() => {
        setIsAuthenticated(true);
    }, 1500); // Give user time to see success message
    
    return true;
  };

  const toggleLanguage = () => {
    setLang(prevLang => (prevLang === 'en' ? 'ar' : 'en'));
  };

  const T = translations[lang];
  const durationOptions = T.form.durationOptions;
  const currencyOptions = T.form.currencyOptions;

  const isCooldownActive = cooldownEndTime !== null;
  const isFormDisabled = isCooldownActive || isSubmitting;

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans p-4 flex flex-col items-center">
      {!isAuthenticated ? (
        <LoginModal 
          onLogin={handleLogin} 
          onSignUp={handleSignUp}
          error={authError} 
          success={authSuccess}
          lang={lang} 
          translations={translations} 
        />
      ) : (
        <div className="w-full max-w-2xl mx-auto">
          <Header lang={lang} onLanguageChange={toggleLanguage} translations={translations} />
          <main className="mt-8">
            <form onSubmit={handleSubmit} className="bg-gray-800 shadow-2xl rounded-xl p-6 md:p-8 space-y-6">
              <h2 className="text-2xl font-bold text-center text-gray-100">{T.form.title}</h2>
              
              {error && <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg text-center" role="alert">{error}</div>}
              {successMessage && <div className="bg-green-900 border border-green-700 text-green-200 px-4 py-3 rounded-lg text-center" role="alert">{successMessage}</div>}

              {isCooldownActive && (
                <div className="bg-yellow-900/50 border border-yellow-700 text-yellow-200 px-4 py-3 rounded-lg text-center" role="status">
                  <p className="font-medium">{T.cooldown.title}</p>
                  <p className="text-sm">{T.cooldown.message}</p>
                  <p className="text-2xl font-mono tracking-wider mt-2">{timeLeft}</p>
                </div>
              )}

              <TextInput
                id="giftLink"
                name="giftLink"
                label={T.form.giftLinkLabel}
                value={formData.giftLink}
                onChange={handleInputChange}
                placeholder={T.form.giftLinkPlaceholder}
                required
                icon={<LinkIcon />}
                disabled={isFormDisabled}
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <TextInput
                  id="startingPrice"
                  name="startingPrice"
                  label={T.form.priceLabel}
                  type="number"
                  value={formData.startingPrice}
                  onChange={handleInputChange}
                  placeholder={T.form.pricePlaceholder}
                  required
                  icon={<PriceIcon />}
                  disabled={isFormDisabled}
                />
                <Select
                  id="currency"
                  name="currency"
                  label={T.form.currencyLabel}
                  value={formData.currency}
                  onChange={handleInputChange}
                  options={currencyOptions}
                  disabled={isFormDisabled}
                />
              </div>

              <Select
                id="duration"
                name="duration"
                label={T.form.durationLabel}
                value={formData.duration}
                onChange={handleInputChange}
                options={durationOptions}
                icon={<ClockIcon />}
                disabled={isFormDisabled}
              />
              
              <Button type="submit" disabled={isFormDisabled} className="w-full !py-3 text-lg">
                {isSubmitting ? T.buttons.submitting : isCooldownActive ? `${T.buttons.cooldown} (${timeLeft})` : T.buttons.create}
              </Button>
            </form>
          </main>
        </div>
      )}
    </div>
  );
}
