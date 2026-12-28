import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { ClinicSettings } from '../types';
import { DEFAULT_LOGIN_BG } from '../utils';
import { ClinicLogo } from './ClinicLogo';

interface LoginScreenProps {
  settings: ClinicSettings;
  onLogin: (username: string, pin: string) => void;
}

export function LoginScreen({ settings, onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const bgSrc = settings.loginBg?.trim() || DEFAULT_LOGIN_BG;

  useEffect(() => {
    setBgFailed(false);
  }, [bgSrc]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLogin(username, pin);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #0b2e21 0%, #0f172a 100%)',
      }}
    >
      {/* Latar belakang foto klinik dari pengaturan */}
      {!bgFailed && (
        <img
          src={bgSrc}
          alt={`Latar belakang ${settings.nama}`}
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      {/* Overlay scrim hijau gelap agar kartu login kontras & mudah dibaca */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(135deg, rgba(15, 76, 53, 0.56) 0%, rgba(15, 23, 42, 0.66) 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/25 bg-white/95 p-7 text-slate-900 shadow-2xl backdrop-blur-md">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <ClinicLogo idSuffix="login" />
        </div>

        <div className="text-center">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            {settings.nama}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {settings.info}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div>
            <label
              htmlFor="loginUser"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Username
            </label>
            <input
              id="loginUser"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              autoComplete="username"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20"
            />
          </div>

          <div>
            <label
              htmlFor="loginPin"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              PIN
            </label>
            <div className="relative">
              <input
                id="loginPin"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan PIN"
                inputMode="numeric"
                autoComplete="current-password"
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1b6b4a] focus:outline-none focus:ring-2 focus:ring-[#1b6b4a]/20 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b6b4a] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f4c35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b6b4a]"
          >
            <LogIn className="h-4 w-4" />
            Masuk ke Sistem
          </button>
        </form>
      </div>
    </div>
  );
}
