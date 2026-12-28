import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Stethoscope,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ClinicSettings, QueueItem } from '../types';
import { getTodayISO } from '../utils';
import { ClinicLogo } from './ClinicLogo';

interface LayarAntreanTabProps {
  settings: ClinicSettings;
  queue: QueueItem[];
  calledQueueId: number | null;
  calledAt: string;
  onCallQueue: (id: number | null) => void;
  onExamineQueue: (id: number) => void;
}

const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [
      { freq: 523.25, start: 0, dur: 0.35 }, // C5
      { freq: 659.25, start: 0.24, dur: 0.55 }, // E5
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, ctx.currentTime + n.start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + n.start);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + n.start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + n.start);
      osc.stop(ctx.currentTime + n.start + n.dur + 0.05);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // browser memblokir audio otomatis sebelum interaksi pengguna
  }
}

export function LayarAntreanTab({
  settings,
  queue,
  calledQueueId,
  calledAt,
  onCallQueue,
  onExamineQueue,
}: LayarAntreanTabProps) {
  const [now, setNow] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const lastPlayedAtRef = useRef<string>(calledAt);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Mainkan chime otomatis saat nomor panggilan berubah (termasuk sinkronisasi antar tab)
  useEffect(() => {
    if (calledAt && calledAt !== lastPlayedAtRef.current) {
      lastPlayedAtRef.current = calledAt;
      if (soundEnabled && calledQueueId != null) {
        playChime();
      }
    }
  }, [calledAt, calledQueueId, soundEnabled]);

  const today = getTodayISO();
  const todayQueue = useMemo(
    () => queue.filter((a) => a.isoDate === today),
    [queue, today]
  );

  const waitingList = useMemo(
    () => todayQueue.filter((a) => a.status !== 'Selesai'),
    [todayQueue]
  );

  const completedCount = todayQueue.length - waitingList.length;

  const activeItem = useMemo(() => {
    if (calledQueueId != null) {
      const found = waitingList.find((a) => a.id === calledQueueId);
      if (found) return found;
    }
    return null;
  }, [calledQueueId, waitingList]);

  const nextWaiting = useMemo(() => {
    if (!activeItem) return waitingList;
    return waitingList.filter((a) => a.id !== activeItem.id);
  }, [waitingList, activeItem]);

  const handleToggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // tetap gunakan fallback CSS fixed inset-0 z-50 di dalam iFrame
    }
  }, [isFullscreen]);

  const handleCallNext = () => {
    if (waitingList.length === 0) return;
    if (!activeItem) {
      onCallQueue(waitingList[0].id);
      if (soundEnabled) playChime();
      return;
    }
    const idx = waitingList.findIndex((a) => a.id === activeItem.id);
    const nextItem = waitingList[(idx + 1) % waitingList.length];
    onCallQueue(nextItem.id);
    if (soundEnabled) playChime();
  };

  const handleRecall = () => {
    if (!activeItem) return;
    onCallQueue(activeItem.id);
    if (soundEnabled) playChime();
  };

  const clockText = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const dateText = `${ID_DAYS[now.getDay()]}, ${now.getDate()} ${
    ID_MONTHS[now.getMonth()]
  } ${now.getFullYear()}`;

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-950 text-white'
          : 'overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 text-white shadow-sm dark:border-slate-800'
      }
    >
      {/* Top Bar Display */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#0f4c35] via-[#14593e] to-[#0f3d2b] px-6 py-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <ClinicLogo idSuffix="tvDisplay" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-bold tracking-tight text-white">
              {settings.nama}
            </h2>
            <p className="truncate text-xs text-emerald-100/90">
              Layar Panggil Antrean Ruang Tunggu
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right">
            <div className="font-mono text-2xl font-bold tracking-wider text-white tabular-nums sm:text-3xl">
              {clockText}
            </div>
            <div className="text-xs text-emerald-100/85">{dateText}</div>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'Matikan suara bel' : 'Aktifkan suara bel'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            {soundEnabled ? (
              <Volume2 className="h-4.5 w-4.5" />
            ) : (
              <VolumeX className="h-4.5 w-4.5 text-emerald-200/70" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                Keluar Layar Penuh
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                Layar Penuh
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Display Area */}
      <div className="grid flex-1 grid-cols-1 gap-5 p-6 lg:grid-cols-12">
        {/* Sedang Dipanggil / Diperiksa */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-slate-900 to-[#0a2319] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
              <BellRing className="h-4 w-4" />
              Sedang Dipanggil / Diperiksa
            </div>
            <div className="text-xs font-medium text-slate-400 tabular-nums">
              Selesai: {completedCount} · Menunggu: {waitingList.length}
            </div>
          </div>

          <div className="my-10 text-center">
            {activeItem ? (
              <>
                <div className="font-mono text-7xl font-black tracking-tight text-emerald-300 tabular-nums sm:text-8xl lg:text-9xl">
                  {activeItem.noAntrean}
                </div>
                <div className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
                  {activeItem.nama}
                </div>
                <div className="mt-2 font-mono text-sm text-emerald-100/75">
                  No. RM {activeItem.noRM}
                </div>
                {activeItem.keluhan && activeItem.keluhan !== '-' && (
                  <div className="mt-3 text-sm text-slate-300">
                    Keluhan: {activeItem.keluhan}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="font-mono text-6xl font-bold text-slate-600 sm:text-7xl">
                  --
                </div>
                <div className="mt-4 font-display text-xl font-semibold text-slate-300">
                  Belum ada nomor antrean yang dipanggil
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {waitingList.length > 0
                    ? 'Klik tombol "Panggil Berikutnya" untuk memanggil pasien pertama.'
                    : 'Antrean hari ini masih kosong.'}
                </p>
              </>
            )}
          </div>

          {/* Kontrol Operator */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 border-t border-white/10 pt-5">
            <button
              type="button"
              disabled={waitingList.length === 0}
              onClick={handleCallNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1b6b4a] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4" />
              Panggil Berikutnya
            </button>

            <button
              type="button"
              disabled={!activeItem}
              onClick={handleRecall}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCw className="h-4 w-4" />
              Panggil Ulang
            </button>

            {activeItem && !isFullscreen && (
              <button
                type="button"
                onClick={() => onExamineQueue(activeItem.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500"
              >
                <Stethoscope className="h-4 w-4" />
                Periksa Pasien
              </button>
            )}
          </div>
        </div>

        {/* Daftar Menunggu Berikutnya */}
        <div className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-display text-base font-bold text-white">
              Antrean Menunggu Berikutnya
            </h3>
            <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
              {nextWaiting.length} pasien
            </span>
          </div>

          {nextWaiting.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center text-sm text-slate-500">
              {activeItem
                ? 'Tidak ada antrean lain yang menunggu.'
                : 'Belum ada pasien menunggu hari ini.'}
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto pr-1 max-h-[460px]">
              {nextWaiting.map((item, idx) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                    idx === 0
                      ? 'border-emerald-500/40 bg-emerald-950/35'
                      : 'border-slate-800 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums shrink-0">
                      {item.noAntrean}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">
                        {item.nama}
                      </div>
                      <div className="truncate text-xs text-slate-400">
                        {item.noRM}
                        {item.keluhan && item.keluhan !== '-' ? ` · ${item.keluhan}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onCallQueue(item.id);
                      if (soundEnabled) playChime();
                    }}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                  >
                    Panggil
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="border-t border-slate-800 bg-slate-950 px-6 py-3 text-center text-xs text-slate-400">
        Mohon perhatikan nomor antrean Anda · Silakan menuju ruang pemeriksaan saat nomor Anda dipanggil · {settings.info}
      </div>
    </div>
  );
}
