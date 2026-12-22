import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  MAN_SHOES,
  PHOTO_REFERENCES,
  PostureMode,
  StageTab,
  UnitMode,
  ViewAngle,
  WOMAN_SHOES,
  computeLandmarks,
  describeCrownRelation,
  describeEyeRelation,
  formatAbsDelta,
  formatHeight,
  formatHeightShort,
} from './lib/proportions';
import { ScaledWalkCanvas } from './components/ScaledWalkCanvas';
import { PhotoViewer } from './components/PhotoViewer';
import { VisualDescription } from './components/VisualDescription';
import { AlignmentTable } from './components/AlignmentTable';
import { MensHeightCharts } from './components/MensHeightCharts';

export default function App() {
  const [manHeight, setManHeight] = useState(175);
  const [womanHeight, setWomanHeight] = useState(163);
  const [manShoeId, setManShoeId] = useState('barefoot');
  const [womanShoeId, setWomanShoeId] = useState('barefoot');
  const [unit, setUnit] = useState<UnitMode>('cm');
  const [stageTab, setStageTab] = useState<StageTab>('simulator');
  const [angle, setAngle] = useState<ViewAngle>('front');
  const [posture, setPosture] = useState<PostureMode>('walking');
  const [swapped, setSwapped] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [isPlaying, setIsPlaying] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });
  const [phase, setPhase] = useState(0.75); // natural mid-stride default if paused

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const shouldAnimate =
      stageTab === 'simulator' && posture !== 'standing' && isPlaying;
    if (!shouldAnimate) {
      lastTimeRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
        // Natural ~1.05s full stride cycle (left + right step) at 1x
        setPhase((prev) => (prev + dt * 4.2 * speed) % (Math.PI * 2));
      }
      lastTimeRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [stageTab, posture, isPlaying, speed]);

  const manShoe =
    MAN_SHOES.find((s) => s.id === manShoeId) ?? MAN_SHOES[0];
  const womanShoe =
    WOMAN_SHOES.find((s) => s.id === womanShoeId) ?? WOMAN_SHOES[0];

  const man = useMemo(
    () => computeLandmarks(manHeight, manShoe.cm, 'man'),
    [manHeight, manShoe.cm]
  );
  const woman = useMemo(
    () => computeLandmarks(womanHeight, womanShoe.cm, 'woman'),
    [womanHeight, womanShoe.cm]
  );

  const totalDiff = man.totalHeight - woman.totalHeight;
  const activePhoto = PHOTO_REFERENCES.find((p) => p.id === stageTab);

  const resetToDefault = () => {
    setManHeight(175);
    setWomanHeight(163);
    setManShoeId('barefoot');
    setWomanShoeId('barefoot');
    setPosture('walking');
    setAngle('front');
    setSwapped(false);
    setShowGuides(true);
    setStageTab('simulator');
    setSpeed(1);
    setIsPlaying(true);
  };

  const applyPreset = (
    mCm: number,
    wCm: number,
    mShoe: string,
    wShoe: string
  ) => {
    setManHeight(mCm);
    setWomanHeight(wCm);
    setManShoeId(mShoe);
    setWomanShoeId(wShoe);
    setStageTab('simulator');
  };

  const selectPhoto = (id: StageTab) => {
    setStageTab(id);
    const stageEl = document.getElementById('stage');
    if (stageEl) {
      stageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const phasePercent = Math.round(
    (((phase / (Math.PI * 2)) % 1 + 1) % 1) * 100
  );

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#171A1F] flex flex-col">
      {/* Top Bar Contract: 3 zones, single row */}
      <header className="sticky top-0 z-30 bg-[#F5F6F8]/95 backdrop-blur-sm border-b border-[#E2E6EC]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#stage"
            className="font-display text-[20px] font-semibold tracking-tight text-[#171A1F] whitespace-nowrap shrink-0"
          >
            StrideScale
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525B68]"
          >
            <a
              href="#stage"
              className="hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0"
            >
              Walk Stage
            </a>
            <a
              href="#charts"
              className="hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0"
            >
              Height Poll
            </a>
            <a
              href="#photos"
              className="hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0"
            >
              Photo Views
            </a>
            <a
              href="#description"
              className="hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0"
            >
              Visual Guide
            </a>
            <a
              href="#alignment"
              className="hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0"
            >
              Landmarks
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={resetToDefault}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#171A1F] rounded-md hover:bg-[#2B303A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] focus-visible:ring-offset-2"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset 175 / 163</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Main Interactive Stage + Control Deck */}
        <section
          id="stage"
          className="max-w-[1200px] mx-auto px-6 pt-8 pb-14 md:pt-10 md:pb-16"
        >
          {/* Focused editorial heading */}
          <div className="max-w-3xl mb-7">
            <h1 className="font-display text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.12] tracking-tight text-[#171A1F] text-balance">
              {formatHeightShort(man.totalHeight, unit)} Man &amp;{' '}
              {formatHeightShort(woman.totalHeight, unit)} Woman Walking Side by
              Side
            </h1>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#525B68]">
              <span className="font-mono-num text-[#171A1F] font-medium">
                {formatAbsDelta(totalDiff, unit)} difference
              </span>
              <span aria-hidden="true">·</span>
              <span>Her crown: {describeCrownRelation(woman.crown, man)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                Ratio {(man.totalHeight / woman.totalHeight).toFixed(3)} : 1
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Zone: Interactive Stage (8 cols) */}
            <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              {/* Stage Toolbar */}
              <div className="px-4 py-3 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Stage display mode"
                  className="flex items-center gap-1 p-1 bg-[#F0F2F5] rounded-md overflow-x-auto max-w-full"
                >
                  {(
                    [
                      { id: 'simulator', label: 'Scaled Walk' },
                      { id: 'photo-front', label: 'Front Photo' },
                      { id: 'photo-side', label: 'Side Photo' },
                      { id: 'photo-back', label: 'Rear Photo' },
                    ] as const
                  ).map((tab) => {
                    const active = stageTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStageTab(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] ${
                          active
                            ? 'bg-white text-[#171A1F] shadow-xs'
                            : 'text-[#525B68] hover:text-[#171A1F]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowGuides((v) => !v)}
                    aria-pressed={showGuides}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] ${
                      showGuides
                        ? 'bg-[#F5F7FA] border-[#CBD2DC] text-[#171A1F]'
                        : 'bg-white border-[#E2E6EC] text-[#525B68] hover:text-[#171A1F]'
                    }`}
                  >
                    {showGuides ? (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Guides</span>
                  </button>

                  <div
                    role="group"
                    aria-label="Measurement units"
                    className="flex items-center gap-0.5 p-0.5 bg-[#F0F2F5] rounded-md"
                  >
                    <button
                      type="button"
                      onClick={() => setUnit('cm')}
                      className={`px-2.5 py-1 text-xs font-mono-num rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        unit === 'cm'
                          ? 'bg-white text-[#171A1F] shadow-xs font-medium'
                          : 'text-[#525B68] hover:text-[#171A1F]'
                      }`}
                    >
                      cm
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit('ft')}
                      className={`px-2.5 py-1 text-xs font-mono-num rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        unit === 'ft'
                          ? 'bg-white text-[#171A1F] shadow-xs font-medium'
                          : 'text-[#525B68] hover:text-[#171A1F]'
                      }`}
                    >
                      ft·in
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Stage Viewport */}
              {stageTab === 'simulator' ? (
                <ScaledWalkCanvas
                  man={man}
                  woman={woman}
                  unit={unit}
                  angle={angle}
                  posture={posture}
                  swapped={swapped}
                  phase={phase}
                  showGuides={showGuides}
                />
              ) : (
                activePhoto && (
                  <PhotoViewer photo={activePhoto} showGuides={showGuides} />
                )
              )}

              {/* Bottom Stage Control Bar */}
              {stageTab === 'simulator' ? (
                <div className="px-4 py-3 border-t border-[#E2E6EC] bg-[#FAFBFC] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-[210px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (posture === 'standing') {
                          setPosture('walking');
                          setIsPlaying(true);
                        } else {
                          setIsPlaying((p) => !p);
                        }
                      }}
                      aria-label={isPlaying && posture !== 'standing' ? 'Pause walking' : 'Play walking'}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-w-[82px] text-xs font-medium text-white bg-[#26415E] rounded-md hover:bg-[#1E344C] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E]"
                    >
                      {isPlaying && posture !== 'standing' ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Walk</span>
                        </>
                      )}
                    </button>

                    <div className="flex-1 flex items-center gap-2.5 min-w-[110px]">
                      <label htmlFor="gait-scrubber" className="sr-only">
                        Gait cycle phase
                      </label>
                      <input
                        id="gait-scrubber"
                        type="range"
                        min={0}
                        max={100}
                        value={phasePercent}
                        onChange={(e) => {
                          setIsPlaying(false);
                          if (posture === 'standing') setPosture('walking');
                          setPhase((Number(e.target.value) / 100) * Math.PI * 2);
                        }}
                        className="studio-slider slider-neutral"
                      />
                      <span className="font-mono-num text-[11px] text-[#525B68] w-9 text-right shrink-0">
                        {phasePercent}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {/* View angle */}
                    <div
                      role="group"
                      aria-label="Camera angle"
                      className="flex items-center gap-0.5 p-0.5 bg-[#ECEFF3] rounded-md"
                    >
                      {(
                        [
                          { id: 'front', label: 'Front' },
                          { id: 'side', label: 'Side' },
                          { id: 'back', label: 'Back' },
                        ] as const
                      ).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setAngle(v.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            angle === v.id
                              ? 'bg-white text-[#171A1F] shadow-xs'
                              : 'text-[#525B68] hover:text-[#171A1F]'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>

                    {/* Speed selector */}
                    <div
                      role="group"
                      aria-label="Walk speed"
                      className="flex items-center gap-0.5 p-0.5 bg-[#ECEFF3] rounded-md"
                    >
                      {[0.5, 1, 1.5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSpeed(s)}
                          className={`px-2 py-1 text-xs font-mono-num rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            speed === s
                              ? 'bg-white text-[#171A1F] shadow-xs font-medium'
                              : 'text-[#525B68] hover:text-[#171A1F]'
                          }`}
                        >
                          {s}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                activePhoto && (
                  <div className="px-4 py-3 border-t border-[#E2E6EC] bg-[#FAFBFC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#525B68]">
                    <span>
                      {activePhoto.angleLabel} · Illustrative street photograph in matching flat sneakers (switch to{' '}
                      <button
                        type="button"
                        onClick={() => setStageTab('simulator')}
                        className="underline text-[#171A1F] font-medium cursor-pointer"
                      >
                        Scaled Walk
                      </button>{' '}
                      for exact millimeter ruler scaling).
                    </span>
                  </div>
                )
              )}
            </div>

            {/* Right Zone: Control & Proportion Deck (4 cols) */}
            <aside className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-5">
              {/* Compact live readout */}
              <div className="pb-4 border-b border-[#E7EBF0] flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-[#525B68]">Comparison</p>
                  <p className="mt-1 font-mono-num text-[22px] leading-none font-medium text-[#171A1F]">
                    <span className="text-[#26415E]">
                      {formatHeight(man.totalHeight, unit)}
                    </span>
                    <span className="mx-2 text-[#98A2B0] font-normal text-base">
                      /
                    </span>
                    <span className="text-[#94545E]">
                      {formatHeight(woman.totalHeight, unit)}
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-[#525B68]">Gap</p>
                  <p className="mt-1 font-mono-num text-[17px] leading-none font-medium text-[#171A1F]">
                    {formatAbsDelta(totalDiff, unit)}
                  </p>
                </div>
              </div>

              {/* Man height + shoes */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="man-height"
                    className="text-sm font-semibold text-[#26415E]"
                  >
                    Man height
                  </label>
                  <span className="font-mono-num text-xs text-[#525B68]">
                    {formatHeight(manHeight, unit)}
                    {manShoe.cm > 0
                      ? ` + ${formatAbsDelta(manShoe.cm, unit)}`
                      : ''}
                  </span>
                </div>
                <input
                  id="man-height"
                  type="range"
                  min={155}
                  max={205}
                  step={1}
                  value={manHeight}
                  onChange={(e) => setManHeight(Number(e.target.value))}
                  className="studio-slider slider-man"
                />
                <div className="grid grid-cols-4 gap-1 pt-0.5">
                  {MAN_SHOES.map((shoe) => {
                    const active = shoe.id === manShoeId;
                    return (
                      <button
                        key={shoe.id}
                        type="button"
                        onClick={() => setManShoeId(shoe.id)}
                        className={`px-1.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'bg-[#26415E] border-[#26415E] text-white'
                            : 'bg-[#F8F9FB] border-[#E2E6EC] text-[#525B68] hover:text-[#171A1F]'
                        }`}
                        title={`${shoe.label} (+${shoe.cm} cm)`}
                      >
                        {shoe.label === 'Dress shoes' ? 'Dress' : shoe.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Woman height + shoes */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="woman-height"
                    className="text-sm font-semibold text-[#94545E]"
                  >
                    Woman height
                  </label>
                  <span className="font-mono-num text-xs text-[#525B68]">
                    {formatHeight(womanHeight, unit)}
                    {womanShoe.cm > 0
                      ? ` + ${formatAbsDelta(womanShoe.cm, unit)}`
                      : ''}
                  </span>
                </div>
                <input
                  id="woman-height"
                  type="range"
                  min={145}
                  max={195}
                  step={1}
                  value={womanHeight}
                  onChange={(e) => setWomanHeight(Number(e.target.value))}
                  className="studio-slider slider-woman"
                />
                <div className="grid grid-cols-4 gap-1 pt-0.5">
                  {WOMAN_SHOES.map((shoe) => {
                    const active = shoe.id === womanShoeId;
                    return (
                      <button
                        key={shoe.id}
                        type="button"
                        onClick={() => setWomanShoeId(shoe.id)}
                        className={`px-1.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'bg-[#94545E] border-[#94545E] text-white'
                            : 'bg-[#F8F9FB] border-[#E2E6EC] text-[#525B68] hover:text-[#171A1F]'
                        }`}
                        title={`${shoe.label} (+${shoe.cm} cm)`}
                      >
                        {shoe.label === 'Low heels' ? '5cm heel' : shoe.label === 'Heels' ? '8cm heel' : shoe.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Posture & Swap */}
              <div className="pt-3 border-t border-[#E7EBF0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#525B68]">
                    Posture
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwapped((s) => !s)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#26415E] hover:text-[#171A1F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Swap sides</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F0F2F5] rounded-md">
                  {(
                    [
                      { id: 'walking', label: 'Walking' },
                      { id: 'holding', label: 'Hands' },
                      { id: 'standing', label: 'Standing' },
                    ] as const
                  ).map((p) => {
                    const active = posture === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setPosture(p.id);
                          if (stageTab !== 'simulator') setStageTab('simulator');
                          if (p.id !== 'standing') setIsPlaying(true);
                        }}
                        className={`py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#171A1F] shadow-xs'
                            : 'text-[#525B68] hover:text-[#171A1F]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Footwear Presets */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#525B68] block">
                  Quick scenarios
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyPreset(175, 163, 'barefoot', 'barefoot')}
                    className="px-2.5 py-1.5 text-xs text-left font-medium text-[#171A1F] bg-[#F8F9FB] hover:bg-[#ECEFF3] border border-[#E2E6EC] rounded-md transition-colors cursor-pointer truncate"
                  >
                    175 / 163 exact
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(175, 163, 'sneakers', 'sneakers')}
                    className="px-2.5 py-1.5 text-xs text-left font-medium text-[#171A1F] bg-[#F8F9FB] hover:bg-[#ECEFF3] border border-[#E2E6EC] rounded-md transition-colors cursor-pointer truncate"
                  >
                    Both sneakers
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(175, 163, 'sneakers', 'low-heel')}
                    className="px-2.5 py-1.5 text-xs text-left font-medium text-[#171A1F] bg-[#F8F9FB] hover:bg-[#ECEFF3] border border-[#E2E6EC] rounded-md transition-colors cursor-pointer truncate"
                  >
                    Her in 5 cm heels
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(175, 163, 'dress', 'heels')}
                    className="px-2.5 py-1.5 text-xs text-left font-medium text-[#171A1F] bg-[#F8F9FB] hover:bg-[#ECEFF3] border border-[#E2E6EC] rounded-md transition-colors cursor-pointer truncate"
                  >
                    Dress + 8 cm heels
                  </button>
                </div>
              </div>

              {/* Compact live sightline summary */}
              <div className="pt-4 border-t border-[#E7EBF0] space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-[#525B68]">Her crown vs. his eyes</span>
                  <span className="font-mono-num text-[#171A1F] text-right">
                    {woman.crown - man.eyes >= 0 ? '+' : '−'}
                    {formatAbsDelta(woman.crown - man.eyes, unit)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#525B68]">Her eye line</span>
                  <span className="text-[#171A1F] text-right">
                    {describeEyeRelation(woman.eyes, man)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#525B68]">Shoulder gap</span>
                  <span className="font-mono-num text-[#171A1F] text-right">
                    {formatAbsDelta(man.shoulder - woman.shoulder, unit)}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Men's Height Poll & Global Charts */}
        <MensHeightCharts
          manHeight={manHeight}
          onSelectHeight={setManHeight}
          unit={unit}
        />

        {/* Photo Reference Gallery */}
        <section
          id="photos"
          className="max-w-[1200px] mx-auto px-6 py-14 md:py-18 border-t border-[#E2E6EC]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-[28px] md:text-[32px] leading-tight tracking-tight text-[#171A1F]">
                Side-by-Side Walking Reference Views
              </h2>
              <p className="mt-2 text-[15px] text-[#525B68] max-w-2xl">
                Three everyday camera angles of a 175 cm man and 163 cm woman walking in matching flat sneakers. Select any view to inspect it with horizontal reference guides above.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PHOTO_REFERENCES.map((photo) => {
              const isSelected = stageTab === photo.id;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => selectPhoto(photo.id)}
                  className={`group text-left bg-white rounded-lg overflow-hidden border transition-all cursor-pointer flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] ${
                    isSelected
                      ? 'border-[#26415E] shadow-xs'
                      : 'border-[#E2E6EC] hover:border-[#B6C0CD]'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E9EDF2]">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-[#171A1F]">
                        {photo.title}
                      </h3>
                      <span className="text-xs text-[#525B68] whitespace-nowrap shrink-0">
                        Inspect
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#525B68]">
                      {photo.caption}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Detailed Visual Description */}
        <VisualDescription man={man} woman={woman} unit={unit} />

        {/* Live Landmark Alignment Table */}
        <AlignmentTable man={man} woman={woman} unit={unit} />
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#525B68]">
          <p className="font-display text-sm text-[#171A1F]">StrideScale</p>
          <p>
            Scaled Walk uses exact linear height math grounded in standard adult proportions. Reference photos illustrate natural posture and everyday stride.
          </p>
        </div>
      </footer>
    </div>
  );
}
