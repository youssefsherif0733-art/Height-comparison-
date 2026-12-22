import { UnitMode } from './proportions';

export type RegionGroup =
  | 'All'
  | 'Europe'
  | 'Americas'
  | 'MENA'
  | 'Asia-Pacific'
  | 'Africa'
  | 'Oceania';

export interface CountryHeight {
  id: string;
  name: string;
  region: Exclude<RegionGroup, 'All'>;
  meanCm: number;
  sdCm: number;
}

export const GLOBAL_BENCHMARK: CountryHeight = {
  id: 'global',
  name: 'Global average',
  region: 'Europe',
  meanCm: 173.0,
  sdCm: 7.5,
};

/**
 * Modeled age-19 adult male average heights (NCD-RisC pooled global study, ending 2019).
 * Standard deviations represent typical adult male population spread (~7.0–7.5 cm).
 */
export const COUNTRY_HEIGHTS: CountryHeight[] = [
  { id: 'nl', name: 'Netherlands', region: 'Europe', meanCm: 183.8, sdCm: 7.4 },
  { id: 'de', name: 'Germany', region: 'Europe', meanCm: 180.3, sdCm: 7.3 },
  { id: 'au', name: 'Australia', region: 'Oceania', meanCm: 178.8, sdCm: 7.3 },
  { id: 'ca', name: 'Canada', region: 'Americas', meanCm: 178.7, sdCm: 7.4 },
  { id: 'gb', name: 'United Kingdom', region: 'Europe', meanCm: 178.2, sdCm: 7.3 },
  { id: 'us', name: 'United States', region: 'Americas', meanCm: 176.9, sdCm: 7.6 },
  { id: 'tr', name: 'Turkey', region: 'MENA', meanCm: 176.4, sdCm: 7.2 },
  { id: 'br', name: 'Brazil', region: 'Americas', meanCm: 175.7, sdCm: 7.4 },
  { id: 'cn', name: 'China', region: 'Asia-Pacific', meanCm: 175.7, sdCm: 7.0 },
  { id: 'kr', name: 'South Korea', region: 'Asia-Pacific', meanCm: 175.5, sdCm: 6.9 },
  { id: 'eg', name: 'Egypt', region: 'MENA', meanCm: 174.6, sdCm: 7.2 },
  { id: 'jp', name: 'Japan', region: 'Asia-Pacific', meanCm: 172.1, sdCm: 6.6 },
  { id: 'ng', name: 'Nigeria', region: 'Africa', meanCm: 171.6, sdCm: 7.4 },
  { id: 'sa', name: 'Saudi Arabia', region: 'MENA', meanCm: 170.7, sdCm: 7.2 },
  { id: 'in', name: 'India', region: 'Asia-Pacific', meanCm: 166.5, sdCm: 7.1 },
];

export const REGION_FILTERS: RegionGroup[] = [
  'All',
  'Europe',
  'Americas',
  'MENA',
  'Asia-Pacific',
  'Africa',
  'Oceania',
];

export interface HeightBracket {
  id: string;
  minCm: number; // inclusive (-Infinity for first)
  maxCm: number; // exclusive (Infinity for last)
  midpointCm: number;
  labelCm: string;
  labelFt: string;
  descriptor: string;
}

export const HEIGHT_BRACKETS: HeightBracket[] = [
  {
    id: 'under-165',
    minCm: -Infinity,
    maxCm: 165,
    midpointCm: 162,
    labelCm: 'Under 165 cm',
    labelFt: 'Under 5\'5"',
    descriptor: 'Compact',
  },
  {
    id: '165-169',
    minCm: 165,
    maxCm: 170,
    midpointCm: 167,
    labelCm: '165–169 cm',
    labelFt: '5\'5"–5\'6½"',
    descriptor: 'Below avg',
  },
  {
    id: '170-174',
    minCm: 170,
    maxCm: 175,
    midpointCm: 172,
    labelCm: '170–174 cm',
    labelFt: '5\'7"–5\'8½"',
    descriptor: 'Lower-mid',
  },
  {
    id: '175-179',
    minCm: 175,
    maxCm: 180,
    midpointCm: 175,
    labelCm: '175–179 cm',
    labelFt: '5\'9"–5\'10½"',
    descriptor: 'Mid-range',
  },
  {
    id: '180-184',
    minCm: 180,
    maxCm: 185,
    midpointCm: 182,
    labelCm: '180–184 cm',
    labelFt: '5\'11"–6\'0½"',
    descriptor: 'Upper-mid',
  },
  {
    id: '185-189',
    minCm: 185,
    maxCm: 190,
    midpointCm: 187,
    labelCm: '185–189 cm',
    labelFt: '6\'1"–6\'2½"',
    descriptor: 'Tall',
  },
  {
    id: '190-plus',
    minCm: 190,
    maxCm: Infinity,
    midpointCm: 193,
    labelCm: '190+ cm',
    labelFt: '6\'3"+',
    descriptor: 'Very tall',
  },
];

export function formatBracketLabel(bracket: HeightBracket, unit: UnitMode): string {
  return unit === 'cm' ? bracket.labelCm : bracket.labelFt;
}

export function getBracketForHeight(cm: number): HeightBracket {
  return (
    HEIGHT_BRACKETS.find((b) => cm >= b.minCm && cm < b.maxCm) ??
    HEIGHT_BRACKETS[3]
  );
}

/** Abramowitz & Stegun approximation of erf(x) (max error < 1.5e-7). */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalPDF(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

export function normalCDF(x: number, mean: number, sd: number): number {
  return 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)));
}

export function zScore(x: number, mean: number, sd: number): number {
  return (x - mean) / sd;
}

export function getExpectedBracketShares(
  mean: number,
  sd: number
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of HEIGHT_BRACKETS) {
    const low = b.minCm === -Infinity ? 0 : normalCDF(b.minCm, mean, sd);
    const high = b.maxCm === Infinity ? 1 : normalCDF(b.maxCm, mean, sd);
    out[b.id] = Math.max(0, (high - low) * 100);
  }
  return out;
}

export function getOrdinal(n: number): string {
  const rounded = Math.round(n);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rounded}th`;
  switch (rounded % 10) {
    case 1:
      return `${rounded}st`;
    case 2:
      return `${rounded}nd`;
    case 3:
      return `${rounded}rd`;
    default:
      return `${rounded}th`;
  }
}

export const SILHOUETTE_HEIGHTS_CM = [160, 165, 170, 175, 180, 185, 190, 195, 200];
