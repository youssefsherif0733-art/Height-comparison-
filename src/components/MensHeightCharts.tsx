import React, { useMemo, useState } from 'react';
import {
  COUNTRY_HEIGHTS,
  CountryHeight,
  GLOBAL_BENCHMARK,
  HEIGHT_BRACKETS,
  REGION_FILTERS,
  RegionGroup,
  SILHOUETTE_HEIGHTS_CM,
  formatBracketLabel,
  getBracketForHeight,
  getOrdinal,
  normalCDF,
  normalPDF,
  zScore,
} from '../lib/heightStats';
import {
  UnitMode,
  formatAbsDelta,
  formatHeight,
  formatHeightShort,
} from '../lib/proportions';
import { HeightPollCard } from './HeightPollCard';

interface MensHeightChartsProps {
  manHeight: number;
  onSelectHeight: (cm: number) => void;
  unit: UnitMode;
}

export const MensHeightCharts: React.FC<MensHeightChartsProps> = ({
  manHeight,
  onSelectHeight,
  unit,
}) => {
  const [regionFilter, setRegionFilter] = useState<RegionGroup>('All');
  const [benchmarkId, setBenchmarkId] = useState<string>('global');
  const [hoveredCountryId, setHoveredCountryId] = useState<string | null>(null);
  const [hoveredSilhouetteCm, setHoveredSilhouetteCm] = useState<number | null>(null);

  const benchmark: CountryHeight = useMemo(() => {
    if (benchmarkId === 'global') return GLOBAL_BENCHMARK;
    return COUNTRY_HEIGHTS.find((c) => c.id === benchmarkId) ?? GLOBAL_BENCHMARK;
  }, [benchmarkId]);

  const filteredCountries = useMemo(() => {
    if (regionFilter === 'All') return COUNTRY_HEIGHTS;
    return COUNTRY_HEIGHTS.filter((c) => c.region === regionFilter);
  }, [regionFilter]);

  // Bell curve stats for active height vs selected benchmark
  const percentile = normalCDF(manHeight, benchmark.meanCm, benchmark.sdCm) * 100;
  const tallerPct = Math.max(0, 100 - percentile);
  const z = zScore(manHeight, benchmark.meanCm, benchmark.sdCm);
  const activeBracket = getBracketForHeight(manHeight);

  // Country bar scale
  const barMinCm = 160;
  const barMaxCm = 190;
  const barPct = (cm: number) =>
    Math.max(0, Math.min(100, ((cm - barMinCm) / (barMaxCm - barMinCm)) * 100));

  // SVG Bell curve geometry
  const curveW = 540;
  const curveH = 260;
  const padL = 32;
  const padR = 24;
  const padT = 28;
  const padB = 46;
  const plotW = curveW - padL - padR;
  const plotH = curveH - padT - padB;
  const minX = 148;
  const maxX = 204;
  const xOf = (cm: number) => padL + ((cm - minX) / (maxX - minX)) * plotW;

  const peakDensity = normalPDF(benchmark.meanCm, benchmark.meanCm, benchmark.sdCm);
  const yOf = (density: number) =>
    padT + plotH - (density / (peakDensity * 1.12)) * plotH;

  const samplePoints = useMemo(() => {
    const pts: { cm: number; x: number; y: number }[] = [];
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const cm = minX + (i / steps) * (maxX - minX);
      const d = normalPDF(cm, benchmark.meanCm, benchmark.sdCm);
      pts.push({ cm, x: xOf(cm), y: yOf(d) });
    }
    return pts;
  }, [benchmark.meanCm, benchmark.sdCm]);

  const fullCurvePath = samplePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const clampedManX = Math.max(minX, Math.min(maxX, manHeight));
  const shadedPts = samplePoints.filter((p) => p.cm <= clampedManX);
  const manDensity = normalPDF(clampedManX, benchmark.meanCm, benchmark.sdCm);
  const shadedPath =
    shadedPts.length > 0
      ? `${shadedPts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')} L ${xOf(clampedManX).toFixed(1)} ${yOf(manDensity).toFixed(1)} L ${xOf(clampedManX).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xOf(minX).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const curveTicksCm = [155, 165, 175, 185, 195];

  // Silhouette lineup geometry
  const lineupW = 1040;
  const lineupH = 290;
  const lineupGroundY = 236;
  const lineupTop = 34;
  const maxLineupCm = 208;
  const sPxPerCm = (lineupGroundY - lineupTop) / maxLineupCm;
  const sYOf = (cm: number) => lineupGroundY - cm * sPxPerCm;
  const lineupStartX = 96;
  const lineupEndX = 980;
  const stepX = (lineupEndX - lineupStartX) / (SILHOUETTE_HEIGHTS_CM.length - 1);

  return (
    <section
      id="charts"
      className="max-w-[1200px] mx-auto px-6 py-16 md:py-20 border-t border-[#E2E6EC]"
    >
      {/* Section Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="font-display text-[28px] md:text-[34px] leading-tight tracking-tight text-[#171A1F] text-balance">
            Men&rsquo;s Height Poll &amp; Global Charts
          </h2>
          <p className="mt-2 text-[15px] text-[#525B68] max-w-2xl">
            Vote in the bracket poll, compare average male heights across 15 countries, check your percentile curve, and click any silhouette below to update the walking stage above.
          </p>
        </div>
        <div className="text-xs text-[#525B68] flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-num whitespace-nowrap shrink-0">
          <span className="text-[#26415E] font-medium">
            {formatHeight(manHeight, unit)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{getOrdinal(percentile)} pct ({benchmark.name})</span>
          <span aria-hidden="true">·</span>
          <span>{formatBracketLabel(activeBracket, unit)}</span>
        </div>
      </div>

      {/* Primary Interactive Poll Card */}
      <HeightPollCard
        manHeight={manHeight}
        onSelectHeight={onSelectHeight}
        unit={unit}
        benchmark={benchmark}
      />

      {/* 2-Column Analytical Charts Row */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Average Height by Country */}
        <div className="lg:col-span-6 bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E7EBF0]">
            <div>
              <h3 className="font-display text-[20px] leading-tight text-[#171A1F]">
                Average Height by Country
              </h3>
              <p className="mt-1 text-xs text-[#525B68]">
                Click a country bar to set it as the bell-curve benchmark.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBenchmarkId('global')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                benchmarkId === 'global'
                  ? 'bg-[#26415E] border-[#26415E] text-white'
                  : 'bg-[#F8F9FB] border-[#E2E6EC] text-[#525B68] hover:text-[#171A1F]'
              }`}
            >
              Global avg ({formatHeightShort(GLOBAL_BENCHMARK.meanCm, unit)})
            </button>
          </div>

          {/* Region filters */}
          <div
            role="group"
            aria-label="Filter countries by region"
            className="flex flex-wrap items-center gap-1 mt-4 mb-5"
          >
            {REGION_FILTERS.map((region) => {
              const active = regionFilter === region;
              return (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#171A1F] text-white'
                      : 'bg-[#F0F2F5] text-[#525B68] hover:text-[#171A1F]'
                  }`}
                >
                  {region}
                </button>
              );
            })}
          </div>

          {/* Horizontal ranked bars with vertical manHeight reference line */}
          <div className="relative flex-1 space-y-2.5">
            {filteredCountries.map((country) => {
              const isSelected = benchmarkId === country.id;
              const isHovered = hoveredCountryId === country.id;
              const diff = manHeight - country.meanCm;

              return (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => setBenchmarkId(country.id)}
                  onMouseEnter={() => setHoveredCountryId(country.id)}
                  onMouseLeave={() => setHoveredCountryId(null)}
                  className="w-full text-left grid grid-cols-[118px_1fr_68px] sm:grid-cols-[132px_1fr_82px] items-center gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] rounded-sm py-0.5"
                >
                  <span
                    className={`text-xs truncate transition-colors ${
                      isSelected
                        ? 'font-semibold text-[#26415E]'
                        : 'text-[#171A1F] group-hover:text-[#26415E]'
                    }`}
                  >
                    {country.name}
                  </span>

                  <div className="relative h-5 bg-[#F2F4F7] rounded-[3px] overflow-hidden">
                    <div
                      className={`h-full rounded-[3px] transition-all duration-300 ${
                        isSelected
                          ? 'bg-[#26415E]'
                          : isHovered
                            ? 'bg-[#5B7692]'
                            : 'bg-[#AEBAC8]'
                      }`}
                      style={{ width: `${barPct(country.meanCm)}%` }}
                    />
                    {/* Active manHeight vertical marker */}
                    {manHeight >= barMinCm && manHeight <= barMaxCm && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 w-[1.5px] bg-[#171A1F]/70"
                        style={{ left: `${barPct(manHeight)}%` }}
                      />
                    )}
                  </div>

                  <span className="font-mono-num text-[11.5px] text-right text-[#171A1F]">
                    {isHovered ? (
                      <span
                        className={
                          diff >= 0 ? 'text-[#26415E] font-medium' : 'text-[#94545E] font-medium'
                        }
                      >
                        {diff >= 0 ? '+' : '−'}
                        {formatAbsDelta(diff, unit)}
                      </span>
                    ) : (
                      formatHeight(country.meanCm, unit)
                    )}
                  </span>
                </button>
              );
            })}

            {/* Axis caption */}
            <div className="grid grid-cols-[118px_1fr_68px] sm:grid-cols-[132px_1fr_82px] gap-3 pt-2 text-[10px] font-mono-num text-[#667080]">
              <span className="text-left">NCD-RisC age 19</span>
              <div className="flex justify-between">
                <span>{formatHeightShort(barMinCm, unit)}</span>
                <span>{formatHeightShort(175, unit)}</span>
                <span>{formatHeightShort(barMaxCm, unit)}</span>
              </div>
              <span className="text-right">Avg / Δ</span>
            </div>
          </div>
        </div>

        {/* Right: Percentile Distribution Bell Curve */}
        <div className="lg:col-span-6 bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E7EBF0]">
            <div>
              <h3 className="font-display text-[20px] leading-tight text-[#171A1F]">
                Percentile Bell Curve
              </h3>
              <p className="mt-1 text-xs text-[#525B68]">
                {benchmark.name} adult male spread (mean {formatHeight(benchmark.meanCm, unit)}, SD {formatAbsDelta(benchmark.sdCm, unit)}).
              </p>
            </div>
            <label htmlFor="benchmark-select" className="sr-only">
              Select reference population
            </label>
            <select
              id="benchmark-select"
              value={benchmarkId}
              onChange={(e) => setBenchmarkId(e.target.value)}
              className="text-xs font-medium text-[#171A1F] bg-[#F8F9FB] border border-[#D7DEE8] rounded-md px-2.5 py-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E]"
            >
              <option value="global">Global average</option>
              {COUNTRY_HEIGHTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({formatHeight(c.meanCm, unit)})
                </option>
              ))}
            </select>
          </div>

          {/* Bell curve SVG */}
          <div className="mt-4 flex-1 flex flex-col justify-center">
            <svg
              viewBox={`0 0 ${curveW} ${curveH}`}
              className="w-full h-auto block"
              role="img"
              aria-label={`Normal distribution bell curve showing ${formatHeight(manHeight, unit)} at the ${getOrdinal(percentile)} percentile for ${benchmark.name}`}
            >
              {/* Bracket vertical guide ticks */}
              {HEIGHT_BRACKETS.filter((b) => b.minCm > minX && b.minCm < maxX).map((b) => (
                <line
                  key={`b-tick-${b.id}`}
                  x1={xOf(b.minCm)}
                  y1={padT + 8}
                  x2={xOf(b.minCm)}
                  y2={padT + plotH}
                  stroke="#E7EBF0"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
              ))}

              {/* Shaded percentile area up to manHeight */}
              {shadedPath && (
                <path d={shadedPath} fill="#26415E" fillOpacity="0.14" />
              )}

              {/* Full distribution curve */}
              <path
                d={fullCurvePath}
                fill="none"
                stroke="#4B627B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              {/* Mean marker line */}
              <line
                x1={xOf(benchmark.meanCm)}
                y1={yOf(peakDensity)}
                x2={xOf(benchmark.meanCm)}
                y2={padT + plotH}
                stroke="#667080"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={xOf(benchmark.meanCm)}
                y={yOf(peakDensity) - 7}
                textAnchor="middle"
                fontSize="10"
                className="font-mono-num"
                fill="#525B68"
              >
                Avg {formatHeight(benchmark.meanCm, unit)}
              </text>

              {/* Active manHeight vertical marker */}
              <line
                x1={xOf(clampedManX)}
                y1={padT}
                x2={xOf(clampedManX)}
                y2={padT + plotH}
                stroke="#26415E"
                strokeWidth="2"
              />
              <circle
                cx={xOf(clampedManX)}
                cy={yOf(manDensity)}
                r="4.5"
                fill="#26415E"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={Math.max(padL + 42, Math.min(curveW - padR - 42, xOf(clampedManX)))}
                y={padT - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                className="font-mono-num"
                fill="#26415E"
              >
                {formatHeight(manHeight, unit)} · {getOrdinal(percentile)}
              </text>

              {/* Base x-axis */}
              <line
                x1={padL}
                y1={padT + plotH}
                x2={curveW - padR}
                y2={padT + plotH}
                stroke="#9AA4B2"
                strokeWidth="1.2"
              />
              {curveTicksCm.map((cm) => (
                <g key={`xtick-${cm}`}>
                  <line
                    x1={xOf(cm)}
                    y1={padT + plotH}
                    x2={xOf(cm)}
                    y2={padT + plotH + 5}
                    stroke="#9AA4B2"
                    strokeWidth="1"
                  />
                  <text
                    x={xOf(cm)}
                    y={padT + plotH + 19}
                    textAnchor="middle"
                    fontSize="10.5"
                    className="font-mono-num"
                    fill="#525B68"
                  >
                    {formatHeightShort(cm, unit)}
                  </text>
                </g>
              ))}
              <text
                x={padL + plotW / 2}
                y={curveH - 6}
                textAnchor="middle"
                fontSize="10"
                fill="#667080"
              >
                Height ({unit === 'cm' ? 'barefoot centimeters' : 'barefoot feet & inches'})
              </text>
            </svg>
          </div>

          {/* 4-cell concise stat strip */}
          <div className="mt-4 pt-4 border-t border-[#E7EBF0] grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[11px] text-[#525B68]">Percentile</p>
              <p className="mt-0.5 font-mono-num text-base font-semibold text-[#26415E]">
                {getOrdinal(percentile)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#525B68]">Shorter</p>
              <p className="mt-0.5 font-mono-num text-base font-medium text-[#171A1F]">
                {percentile.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#525B68]">Taller</p>
              <p className="mt-0.5 font-mono-num text-base font-medium text-[#171A1F]">
                {tallerPct.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#525B68]">Z-score</p>
              <p className="mt-0.5 font-mono-num text-base font-medium text-[#171A1F]">
                {z >= 0 ? '+' : '−'}
                {Math.abs(z).toFixed(2)}σ
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width Scaled Male Silhouette Lineup */}
      <div className="mt-6 bg-white border border-[#E2E6EC] rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-[20px] leading-tight text-[#171A1F]">
              Side-by-Side Male Silhouette Lineup
            </h3>
            <p className="mt-1 text-xs text-[#525B68]">
              Scaled linearly from 160 cm to 200 cm on one shared ground line. Click any figure to set the active height above.
            </p>
          </div>
          {hoveredSilhouetteCm !== null && (
            <span className="font-mono-num text-xs text-[#26415E] whitespace-nowrap shrink-0">
              {formatHeight(hoveredSilhouetteCm, unit)} vs. {formatHeight(manHeight, unit)}:{' '}
              {hoveredSilhouetteCm - manHeight >= 0 ? '+' : '−'}
              {formatAbsDelta(hoveredSilhouetteCm - manHeight, unit)}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineupW} ${lineupH}`}
            className="w-full min-w-[680px] h-auto block select-none"
            role="img"
            aria-label="Proportional standing lineup of men from 160 cm to 200 cm"
          >
            {/* Horizontal grid ticks */}
            {[160, 170, 180, 190, 200].map((cm) => {
              const y = sYOf(cm);
              return (
                <g key={`lg-${cm}`}>
                  <line
                    x1={52}
                    y1={y}
                    x2={lineupW - 20}
                    y2={y}
                    stroke="#ECEFF4"
                    strokeWidth="1"
                  />
                  <text
                    x={44}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    className="font-mono-num"
                    fill="#667080"
                  >
                    {formatHeightShort(cm, unit)}
                  </text>
                </g>
              );
            })}

            {/* Active manHeight crown line across entire lineup */}
            <line
              x1={52}
              y1={sYOf(manHeight)}
              x2={lineupW - 20}
              y2={sYOf(manHeight)}
              stroke="#26415E"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.7"
            />

            {/* Shared ground plane */}
            <line
              x1={48}
              y1={lineupGroundY}
              x2={lineupW - 18}
              y2={lineupGroundY}
              stroke="#8D98A8"
              strokeWidth="1.4"
            />

            {/* Silhouettes every 5 cm */}
            {SILHOUETTE_HEIGHTS_CM.map((cm, idx) => {
              const cx = lineupStartX + idx * stepX;
              const isNearest = Math.abs(cm - manHeight) <= 2.4;
              const isExact = Math.round(manHeight) === cm;
              const isHovered = hoveredSilhouetteCm === cm;

              const hPx = cm * sPxPerCm;
              const headH = hPx / 7.5;
              const headR = headH * 0.48;
              const headW = headH * 0.36;
              const crownY = sYOf(cm);
              const shoulderY = sYOf(cm * 0.82);
              const hipY = sYOf(cm * 0.52);
              const crotchY = sYOf(cm * 0.47);
              const shoulderHalf = cm * 0.125 * sPxPerCm;
              const hipHalf = cm * 0.088 * sPxPerCm;

              const fillColor =
                isExact || isNearest
                  ? '#26415E'
                  : isHovered
                    ? '#4B6784'
                    : '#B9C4D2';

              return (
                <g
                  key={cm}
                  role="button"
                  tabIndex={0}
                  aria-label={`Set man height to ${formatHeight(cm, unit)}`}
                  onClick={() => onSelectHeight(cm)}
                  onMouseEnter={() => setHoveredSilhouetteCm(cm)}
                  onMouseLeave={() => setHoveredSilhouetteCm(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectHeight(cm);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Invisible wider click target */}
                  <rect
                    x={cx - stepX * 0.42}
                    y={lineupTop}
                    width={stepX * 0.84}
                    height={lineupH - lineupTop}
                    fill="transparent"
                  />

                  {/* Subtle selection backdrop column */}
                  {(isExact || isNearest) && (
                    <rect
                      x={cx - 28}
                      y={crownY - 12}
                      width={56}
                      height={lineupGroundY - crownY + 12}
                      rx={4}
                      fill="#26415E"
                      fillOpacity="0.06"
                    />
                  )}

                  {/* Head */}
                  <ellipse
                    cx={cx}
                    cy={crownY + headR}
                    rx={headW}
                    ry={headR}
                    fill={fillColor}
                    className="transition-colors duration-150"
                  />

                  {/* Neck + Torso + Arms + Legs unified clean silhouette */}
                  <path
                    d={`
                      M ${cx - headW * 0.48} ${crownY + headH * 0.86}
                      L ${cx + headW * 0.48} ${crownY + headH * 0.86}
                      L ${cx + headW * 0.56} ${shoulderY}
                      Q ${cx + shoulderHalf} ${shoulderY + 2} ${cx + shoulderHalf + 3} ${shoulderY + 12}
                      L ${cx + shoulderHalf + 4} ${hipY + 8}
                      L ${cx + hipHalf + 4} ${hipY + 8}
                      L ${cx + hipHalf + 3} ${shoulderY + 24}
                      L ${cx + hipHalf} ${hipY}
                      L ${cx + hipHalf * 0.88} ${lineupGroundY}
                      L ${cx + hipHalf * 0.18} ${lineupGroundY}
                      L ${cx + hipHalf * 0.16} ${crotchY}
                      L ${cx - hipHalf * 0.16} ${crotchY}
                      L ${cx - hipHalf * 0.18} ${lineupGroundY}
                      L ${cx - hipHalf * 0.88} ${lineupGroundY}
                      L ${cx - hipHalf} ${hipY}
                      L ${cx - hipHalf - 3} ${shoulderY + 24}
                      L ${cx - hipHalf - 4} ${hipY + 8}
                      L ${cx - shoulderHalf - 4} ${hipY + 8}
                      L ${cx - shoulderHalf - 3} ${shoulderY + 12}
                      Q ${cx - shoulderHalf} ${shoulderY + 2} ${cx - headW * 0.56} ${shoulderY}
                      Z
                    `}
                    fill={fillColor}
                    className="transition-colors duration-150"
                  />

                  {/* Height label */}
                  <text
                    x={cx}
                    y={lineupGroundY + 20}
                    textAnchor="middle"
                    className="font-mono-num"
                    fontSize={isExact || isNearest ? '11.5' : '10.5'}
                    fontWeight={isExact || isNearest ? '600' : '400'}
                    fill={isExact || isNearest ? '#26415E' : '#525B68'}
                  >
                    {formatHeightShort(cm, unit)}
                  </text>

                  {/* Tiny active indicator */}
                  {(isExact || isNearest) && (
                    <text
                      x={cx}
                      y={lineupGroundY + 34}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="500"
                      fill="#26415E"
                    >
                      {isExact ? 'Selected' : 'Nearest'}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <p className="mt-4 text-xs text-[#667080]">
        Country averages reflect modeled age-19 adult male means from the NCD Risk Factor Collaboration (NCD-RisC, pooled global data ending 2019). Percentile curves apply a normal approximation using typical adult male standard deviation (~6.6–7.6 cm).
      </p>
    </section>
  );
};
