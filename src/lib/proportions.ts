export type UnitMode = 'cm' | 'ft';
export type ViewAngle = 'front' | 'side' | 'back';
export type PostureMode = 'walking' | 'holding' | 'standing';
export type StageTab = 'simulator' | 'photo-front' | 'photo-side' | 'photo-back';

export interface ShoeOption {
  id: string;
  label: string;
  cm: number;
}

export const MAN_SHOES: ShoeOption[] = [
  { id: 'barefoot', label: 'Barefoot', cm: 0 },
  { id: 'sneakers', label: 'Sneakers', cm: 2.5 },
  { id: 'dress', label: 'Dress shoes', cm: 3.0 },
  { id: 'boots', label: 'Boots', cm: 3.8 },
];

export const WOMAN_SHOES: ShoeOption[] = [
  { id: 'barefoot', label: 'Barefoot', cm: 0 },
  { id: 'sneakers', label: 'Sneakers', cm: 2.5 },
  { id: 'low-heel', label: 'Low heels', cm: 5.0 },
  { id: 'heels', label: 'Heels', cm: 8.0 },
];

export interface Landmarks {
  totalHeight: number;
  barefootHeight: number;
  shoeCm: number;
  headHeight: number;
  crown: number;
  eyes: number;
  nose: number;
  mouth: number;
  chin: number;
  shoulder: number;
  chest: number;
  elbow: number;
  waist: number;
  wrist: number;
  hip: number;
  crotch: number;
  knee: number;
  ankle: number;
  shoulderWidth: number;
  hipWidth: number;
  headWidth: number;
  strideLength: number;
}

/**
 * Anthropometric landmark calculations grounded in standard adult ratios.
 * Vertical positions are measured in centimeters from ground level (y = 0).
 */
export function computeLandmarks(
  barefootCm: number,
  shoeCm: number,
  sex: 'man' | 'woman'
): Landmarks {
  const isMan = sex === 'man';
  const headHeight = isMan ? barefootCm / 7.5 : barefootCm / 7.35;
  const b = (ratio: number) => shoeCm + barefootCm * ratio;

  const crown = shoeCm + barefootCm;
  const eyes = shoeCm + barefootCm - headHeight * (isMan ? 0.48 : 0.47);
  const nose = shoeCm + barefootCm - headHeight * (isMan ? 0.67 : 0.66);
  const mouth = shoeCm + barefootCm - headHeight * (isMan ? 0.78 : 0.77);
  const chin = shoeCm + barefootCm - headHeight;
  const shoulder = b(isMan ? 0.82 : 0.818);
  const chest = b(isMan ? 0.722 : 0.715);
  const elbow = b(isMan ? 0.618 : 0.628);
  const waist = b(isMan ? 0.60 : 0.615);
  const hip = b(isMan ? 0.525 : 0.53);
  const wrist = b(isMan ? 0.482 : 0.495);
  const crotch = b(isMan ? 0.47 : 0.466);
  const knee = b(isMan ? 0.285 : 0.28);
  const ankle = shoeCm + barefootCm * 0.043;

  return {
    totalHeight: crown,
    barefootHeight: barefootCm,
    shoeCm,
    headHeight,
    crown,
    eyes,
    nose,
    mouth,
    chin,
    shoulder,
    chest,
    elbow,
    waist,
    wrist,
    hip,
    crotch,
    knee,
    ankle,
    shoulderWidth: barefootCm * (isMan ? 0.258 : 0.232),
    hipWidth: barefootCm * (isMan ? 0.19 : 0.205),
    headWidth: headHeight * (isMan ? 0.71 : 0.69),
    strideLength: barefootCm * (isMan ? 0.415 : 0.415),
  };
}

export function formatHeight(cm: number, unit: UnitMode): string {
  if (unit === 'cm') {
    return `${Number.isInteger(cm) ? cm : cm.toFixed(1)} cm`;
  }
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = totalInches - feet * 12;
  if (inches >= 11.95) {
    feet += 1;
    inches = 0;
  }
  return `${feet}'${inches.toFixed(1)}"`;
}

export function formatHeightShort(cm: number, unit: UnitMode): string {
  if (unit === 'cm') {
    return `${Math.round(cm)} cm`;
  }
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return `${feet}'${inches}"`;
}

export function formatDelta(deltaCm: number, unit: UnitMode): string {
  if (unit === 'cm') {
    const abs = Math.abs(deltaCm).toFixed(1);
    return `${deltaCm > 0.04 ? '+' : deltaCm < -0.04 ? '−' : ''}${abs} cm`;
  }
  const inches = deltaCm / 2.54;
  const abs = Math.abs(inches).toFixed(1);
  return `${deltaCm > 0.04 ? '+' : deltaCm < -0.04 ? '−' : ''}${abs} in`;
}

export function formatAbsDelta(deltaCm: number, unit: UnitMode): string {
  if (unit === 'cm') {
    return `${Math.abs(deltaCm).toFixed(1)} cm`;
  }
  return `${Math.abs(deltaCm / 2.54).toFixed(1)} in`;
}

export function describeCrownRelation(shorterCrown: number, taller: Landmarks): string {
  if (shorterCrown >= taller.crown + 1.5) return 'above his head';
  if (shorterCrown >= taller.crown - 2) return 'level with top of his head';
  if (shorterCrown >= taller.eyes + 2.5) return 'forehead level';
  if (shorterCrown >= taller.eyes - 2) return 'right around eye level';
  if (shorterCrown >= taller.nose - 1.5) return 'bridge of nose level';
  if (shorterCrown >= taller.mouth - 1.5) return 'around mouth level';
  if (shorterCrown >= taller.chin - 2.5) return 'around chin level';
  if (shorterCrown >= taller.shoulder + 4) return 'upper chest / neck level';
  if (shorterCrown >= taller.shoulder - 3) return 'right near shoulder level';
  if (shorterCrown >= taller.chest - 2) return 'upper chest level';
  return 'lower chest level';
}

export function describeEyeRelation(womanEyes: number, man: Landmarks): string {
  if (womanEyes >= man.eyes + 2) return 'above his eye line';
  if (womanEyes >= man.eyes - 2.5) return 'nearly level with his eyes';
  if (womanEyes >= man.nose - 2) return 'near his nose level';
  if (womanEyes >= man.mouth - 1.5) return 'near his mouth level';
  if (womanEyes >= man.chin - 3) return 'near his chin and jawline';
  if (womanEyes >= man.shoulder + 4) return 'near his collarbone';
  return 'around shoulder height';
}

export interface PhotoReference {
  id: StageTab;
  title: string;
  angleLabel: string;
  src: string;
  alt: string;
  caption: string;
  observation: string;
  /** Approximate image-percentage coordinates for optional horizontal alignment guides */
  guides: {
    manCrownPct: number;
    womanCrownPct: number;
    manEyesPct: number;
    womanEyesPct: number;
    groundPct: number;
    labelXMan: number;
    labelXWoman: number;
  };
}

export const PHOTO_REFERENCES: PhotoReference[] = [
  {
    id: 'photo-front',
    title: 'Front View Walking',
    angleLabel: 'Straight-on eye-height camera',
    src: '/src/assets/images/couple_walking_front_1797934439442.jpg',
    alt: 'A 175 cm man in a slate navy overshirt walking straight toward the camera side by side with a 163 cm woman in a dusty rose cardigan, both wearing flat white sneakers on a level concrete promenade.',
    caption: 'Both figures share the same flat concrete plane in matching flat sneakers so the 12 cm step reads cleanly without perspective tilt.',
    observation: 'Her crown sits just below his brow and eye line; her shoulders rest noticeably beneath his, leaving comfortable space between their arms in motion.',
    guides: {
      manCrownPct: 10.6,
      womanCrownPct: 19.0,
      manEyesPct: 16.5,
      womanEyesPct: 24.4,
      groundPct: 90.0,
      labelXMan: 26,
      labelXWoman: 73,
    },
  },
  {
    id: 'photo-side',
    title: 'Side Profile Stride',
    angleLabel: 'Perpendicular walkway view',
    src: '/src/assets/images/couple_walking_side_1797934443070.jpg',
    alt: 'Side-profile photograph of a 175 cm man and a 163 cm woman walking left to right in mid-stride along a flat pale stone walkway.',
    caption: 'Walking across the frame slightly staggered makes each full gait cycle, knee bend, and subtle torso lean easy to read without occlusion.',
    observation: 'Notice how natural the slightly longer step of a 175 cm frame looks next to a 163 cm stride—nearly synchronized cadence with a gentle downward gaze.',
    guides: {
      manCrownPct: 12.2,
      womanCrownPct: 22.8,
      manEyesPct: 17.5,
      womanEyesPct: 27.6,
      groundPct: 89.2,
      labelXMan: 24,
      labelXWoman: 75,
    },
  },
  {
    id: 'photo-back',
    title: 'Rear Promenade View',
    angleLabel: 'Level rear tracking perspective',
    src: '/src/assets/images/couple_walking_back_1797934443247.jpg',
    alt: 'Rear-view photograph of a 175 cm man and a 163 cm woman walking away side by side along a level architectural promenade.',
    caption: 'From behind, the eye is drawn straight to shoulder height and the vertical spacing between the backs of their heads.',
    observation: 'Her shoulders line up around his upper shoulder blade; walking closely side by side feels balanced and unhurried with neither person stooping.',
    guides: {
      manCrownPct: 17.4,
      womanCrownPct: 24.2,
      manEyesPct: 22.5,
      womanEyesPct: 29.2,
      groundPct: 87.5,
      labelXMan: 28,
      labelXWoman: 72,
    },
  },
];
