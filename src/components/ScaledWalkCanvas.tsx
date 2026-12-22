import React from 'react';
import {
  Landmarks,
  PostureMode,
  UnitMode,
  ViewAngle,
  formatAbsDelta,
  formatHeight,
} from '../lib/proportions';

interface ScaledWalkCanvasProps {
  man: Landmarks;
  woman: Landmarks;
  unit: UnitMode;
  angle: ViewAngle;
  posture: PostureMode;
  swapped: boolean;
  phase: number; // 0 .. 2*PI
  showGuides: boolean;
  showShoesLabel?: boolean;
}

interface Joint2D {
  x: number;
  y: number;
}

/**
 * Simple 2-bone analytical IK for side-profile legs (knee always bends forward = +x).
 */
function solveKneeIK(
  hip: Joint2D,
  ankle: Joint2D,
  thighLen: number,
  shinLen: number
): Joint2D {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const rawDist = Math.hypot(dx, dy);
  const maxDist = Math.max(0.01, thighLen + shinLen - 0.15);
  const minDist = Math.abs(thighLen - shinLen) + 0.15;
  const dist = Math.min(maxDist, Math.max(minDist, rawDist));

  const cosA =
    (thighLen * thighLen + dist * dist - shinLen * shinLen) /
    (2 * thighLen * dist);
  const clamped = Math.min(1, Math.max(-1, cosA));
  const angleToTarget = Math.atan2(dy, dx);
  const offset = Math.acos(clamped);

  // Forward bend (+x): pick the solution with smaller angle offset (counter-clockwise toward +x/-y)
  const cand1 = {
    x: hip.x + Math.cos(angleToTarget - offset) * thighLen,
    y: hip.y + Math.sin(angleToTarget - offset) * thighLen,
  };
  const cand2 = {
    x: hip.x + Math.cos(angleToTarget + offset) * thighLen,
    y: hip.y + Math.sin(angleToTarget + offset) * thighLen,
  };
  return cand1.x >= cand2.x ? cand1 : cand2;
}

function getFootStateSide(
  u: number, // 0..1 gait phase for one leg
  halfStrideCm: number,
  shoeCm: number,
  ankleOffsetCm: number
) {
  // u in [0, 0.52]: stance on ground, moving from +halfStride to -halfStride
  // u in (0.52, 1): swing forward in arc
  if (u <= 0.52) {
    const t = u / 0.52;
    const x = halfStrideCm * (1 - 2 * t);
    // Heel strike at t=0, flat mid-stance, toe push-off at t=1
    let pitchDeg = 0;
    let heelLift = 0;
    if (t < 0.16) {
      pitchDeg = -14 * (1 - t / 0.16);
      heelLift = 0.6 * (1 - t / 0.16);
    } else if (t > 0.72) {
      const p = (t - 0.72) / 0.28;
      pitchDeg = 22 * p;
      heelLift = 4.2 * p;
    }
    return {
      x,
      y: shoeCm + ankleOffsetCm + heelLift * 0.45,
      pitchDeg,
      soleGroundY: heelLift * 0.12,
    };
  }
  const s = (u - 0.52) / 0.48;
  const eased = s - Math.sin(2 * Math.PI * s) * 0.08;
  const x = -halfStrideCm + 2 * halfStrideCm * Math.min(1, Math.max(0, eased));
  const lift = Math.sin(Math.PI * s);
  const swingHeight = 9.0 * lift * lift;
  const pitchDeg = 20 * (1 - s) - 12 * s;
  return {
    x,
    y: shoeCm + ankleOffsetCm + swingHeight,
    pitchDeg,
    soleGroundY: swingHeight,
  };
}

export const ScaledWalkCanvas: React.FC<ScaledWalkCanvasProps> = ({
  man,
  woman,
  unit,
  angle,
  posture,
  swapped,
  phase,
  showGuides,
}) => {
  const width = 820;
  const height = 560;
  const groundY = 492;
  const topMargin = 48;
  const rulerX = 68;
  const rightGuideX = 682;

  const tallestCm = Math.max(man.totalHeight, woman.totalHeight);
  const maxScaleCm = Math.max(200, Math.ceil((tallestCm + 18) / 10) * 10);
  const pxPerCm = (groundY - topMargin) / maxScaleCm;
  const yOf = (cm: number) => groundY - cm * pxPerCm;

  const isWalking = posture !== 'standing';
  const walkDipCm = isWalking
    ? Math.max(0, (1 - Math.cos(phase * 2)) * 0.95)
    : 0; // 0 at mid-stance peak, ~1.9 cm dip at double support

  // Centers on the stage
  const centerStageX = 382;
  const lateralSpacingPx =
    angle === 'side'
      ? 112 * (pxPerCm / 2.2) // offset cleanly so both side profiles are legible
      : posture === 'holding'
        ? 118 * (pxPerCm / 2.2)
        : 158 * (pxPerCm / 2.2);

  const clampedSpacing = Math.max(
    angle === 'side' ? 118 : posture === 'holding' ? 104 : 136,
    Math.min(182, lateralSpacingPx)
  );

  const manCenterX =
    angle === 'side'
      ? swapped
        ? centerStageX + clampedSpacing * 0.72
        : centerStageX - clampedSpacing * 0.68
      : swapped
        ? centerStageX + clampedSpacing * 0.56
        : centerStageX - clampedSpacing * 0.56;

  const womanCenterX =
    angle === 'side'
      ? swapped
        ? centerStageX - clampedSpacing * 0.68
        : centerStageX + clampedSpacing * 0.72
      : swapped
        ? centerStageX - clampedSpacing * 0.56
        : centerStageX + clampedSpacing * 0.56;

  // Height gap readout
  const deltaCm = man.totalHeight - woman.totalHeight;
  const higher = man.totalHeight >= woman.totalHeight ? man : woman;
  const lower = man.totalHeight >= woman.totalHeight ? woman : man;
  const higherX =
    man.totalHeight >= woman.totalHeight ? manCenterX : womanCenterX;
  const lowerX =
    man.totalHeight >= woman.totalHeight ? womanCenterX : manCenterX;

  // Ruler ticks
  const majorTicks: number[] = [];
  const minorTicks: number[] = [];
  if (unit === 'cm') {
    for (let cm = 0; cm <= maxScaleCm; cm += 5) {
      if (cm % 20 === 0) majorTicks.push(cm);
      else minorTicks.push(cm);
    }
  } else {
    const maxInches = maxScaleCm / 2.54;
    for (let inch = 0; inch <= maxInches; inch += 3) {
      if (inch % 12 === 0) majorTicks.push(inch * 2.54);
      else minorTicks.push(inch * 2.54);
    }
  }

  // Moving pavement ticks synced to stride
  const avgStrideCm = (man.strideLength + woman.strideLength) / 2;
  const cycleNorm = ((phase / (2 * Math.PI)) % 1 + 1) % 1;
  const sideScrollPx = cycleNorm * (avgStrideCm * 2) * pxPerCm;
  const frontScroll = isWalking ? cycleNorm : 0;

  // Shared hand-holding target midpoint (for front/back views)
  const handHoldY = yOf(
    (man.wrist + woman.wrist) * 0.5 - walkDipCm * 0.55
  );
  const handHoldX = (manCenterX + womanCenterX) * 0.5;

  // Build side-profile figure
  const renderSideFigure = (
    p: Landmarks,
    cx: number,
    sex: 'man' | 'woman',
    isFar: boolean,
    phaseOffset: number
  ) => {
    const isMan = sex === 'man';
    const localPhase = ((phase + phaseOffset) / (2 * Math.PI)) % 1;
    const uNorm = (localPhase + 1) % 1;
    const dip = isWalking
      ? Math.max(0, (1 - Math.cos((phase + phaseOffset) * 2)) * 0.95)
      : 0;

    const uNear = isWalking ? uNorm : 0;
    const uFar = isWalking ? (uNorm + 0.5) % 1 : 0.5;

    const halfStride = isWalking ? p.strideLength * 0.52 : 0;
    const ankleOffset = p.ankle - p.shoeCm;
    const hipYCm = p.hip - dip;
    const thighLen = (p.hip - p.knee) * pxPerCm;
    const shinLen = (p.knee - p.ankle) * pxPerCm;

    const hipJoint: Joint2D = { x: cx, y: yOf(hipYCm) };
    const farFoot = isWalking
      ? getFootStateSide(uFar, halfStride, p.shoeCm, ankleOffset)
      : { x: -3.5, y: p.ankle, pitchDeg: 0, soleGroundY: 0 };
    const nearFoot = isWalking
      ? getFootStateSide(uNear, halfStride, p.shoeCm, ankleOffset)
      : { x: 3.5, y: p.ankle, pitchDeg: 0, soleGroundY: 0 };

    const farAnkle: Joint2D = {
      x: cx + farFoot.x * pxPerCm,
      y: yOf(farFoot.y),
    };
    const nearAnkle: Joint2D = {
      x: cx + nearFoot.x * pxPerCm,
      y: yOf(nearFoot.y),
    };

    const farKnee = solveKneeIK(hipJoint, farAnkle, thighLen, shinLen);
    const nearKnee = solveKneeIK(hipJoint, nearAnkle, thighLen, shinLen);

    // Upper body forward lean during walk
    const leanDeg = isWalking ? 2.8 : 0;
    const shoulderYCm = p.shoulder - dip;
    const headBaseYCm = p.chin - dip;
    const crownYCm = p.crown - dip;
    const eyeYCm = p.eyes - dip;

    const shoulderJoint: Joint2D = {
      x: cx + (isWalking ? 1.8 * pxPerCm : 0),
      y: yOf(shoulderYCm),
    };

    const upperArmLen = (p.shoulder - p.elbow) * pxPerCm;
    const foreArmLen = (p.elbow - p.wrist) * pxPerCm;

    // Counter-phase arm swing
    const nearArmAngle = isWalking ? -Math.sin(uNear * Math.PI * 2) * 0.36 : 0.05;
    const farArmAngle = isWalking ? -Math.sin(uFar * Math.PI * 2) * 0.36 : -0.04;

    const getArmJoints = (baseAngle: number) => {
      const elbow: Joint2D = {
        x: shoulderJoint.x + Math.sin(baseAngle) * upperArmLen,
        y: shoulderJoint.y + Math.cos(baseAngle) * upperArmLen,
      };
      const bend = isWalking ? 0.24 + Math.max(0, baseAngle) * 0.45 : 0.16;
      const wrist: Joint2D = {
        x: elbow.x + Math.sin(baseAngle + bend) * foreArmLen,
        y: elbow.y + Math.cos(baseAngle + bend) * foreArmLen,
      };
      return { elbow, wrist };
    };

    const nearArm = getArmJoints(nearArmAngle);
    const farArm = getArmJoints(farArmAngle);

    // Colors matching the generated photos
    const topColor = isMan ? '#2F4863' : '#9B5E67';
    const topDark = isMan ? '#23374C' : '#7E4951';
    const innerColor = '#F4F5F7';
    const pantsColor = isMan ? '#3A3E45' : '#4A4E57';
    const pantsDark = isMan ? '#2A2E34' : '#373B42';
    const skinColor = '#E7C8B5';
    const skinDark = '#D7B29C';
    const hairColor = isMan ? '#2A2623' : '#573B2E';
    const shoeColor = '#F2F3F5';
    const soleColor = '#D2D6DC';

    const drawShoeSide = (
      ankle: Joint2D,
      pitchDeg: number,
      darker: boolean
    ) => {
      const shoeLen = (isMan ? 26 : 22.5) * pxPerCm;
      const shoeH = Math.max(3.5, p.shoeCm * pxPerCm + 2.5 * pxPerCm);
      const isHeel = !isMan && p.shoeCm >= 4.5;
      const heelH = Math.max(2, p.shoeCm * pxPerCm);
      const bodyFill = darker ? '#DCE0E6' : shoeColor;
      return (
        <g
          transform={`translate(${ankle.x.toFixed(1)}, ${ankle.y.toFixed(1)}) rotate(${pitchDeg.toFixed(1)})`}
        >
          {isHeel ? (
            <path
              d={`M ${-shoeLen * 0.25} 0 L ${-shoeLen * 0.22} ${ankleOffset * pxPerCm} L ${-shoeLen * 0.08} ${ankleOffset * pxPerCm} L ${-shoeLen * 0.08} ${heelH * 0.25} L ${shoeLen * 0.24} ${ankleOffset * pxPerCm * 0.7} L ${shoeLen * 0.76} ${ankleOffset * pxPerCm} L ${shoeLen * 0.68} ${ankleOffset * pxPerCm * 0.45} L ${shoeLen * 0.12} ${-1} Z`}
              fill={darker ? '#2E3138' : '#3E424A'}
              stroke="#1E2025"
              strokeWidth="0.6"
            />
          ) : (
            <g>
              <path
                d={`M ${-shoeLen * 0.26} ${-1} Q ${-shoeLen * 0.28} ${ankleOffset * pxPerCm * 0.65} ${-shoeLen * 0.2} ${ankleOffset * pxPerCm - 1} L ${shoeLen * 0.76} ${ankleOffset * pxPerCm - 1} Q ${shoeLen * 0.8} ${ankleOffset * pxPerCm * 0.4} ${shoeLen * 0.42} ${ankleOffset * pxPerCm * 0.22} L ${shoeLen * 0.12} ${-1} Z`}
                fill={bodyFill}
                stroke="#B8C0CA"
                strokeWidth="0.8"
              />
              <rect
                x={-shoeLen * 0.25}
                y={ankleOffset * pxPerCm - Math.max(2.2, shoeH * 0.28)}
                width={shoeLen * 1.01}
                height={Math.max(2.2, shoeH * 0.28)}
                rx="1"
                fill={soleColor}
              />
            </g>
          )}
        </g>
      );
    };

    const drawLegSide = (
      knee: Joint2D,
      ankle: Joint2D,
      color: string,
      foot: { pitchDeg: number; x: number; y: number },
      darker: boolean
    ) => {
      const thighW = (isMan ? 15.8 : 14.5) * pxPerCm;
      const calfW = (isMan ? 11.4 : 10.2) * pxPerCm;
      return (
        <g>
          {drawShoeSide(ankle, foot.pitchDeg, darker)}
          <line
            x1={hipJoint.x}
            y1={hipJoint.y}
            x2={knee.x}
            y2={knee.y}
            stroke={color}
            strokeWidth={thighW}
            strokeLinecap="round"
          />
          <line
            x1={knee.x}
            y1={knee.y}
            x2={ankle.x}
            y2={ankle.y}
            stroke={color}
            strokeWidth={calfW}
            strokeLinecap="round"
          />
        </g>
      );
    };

    const drawArmSide = (
      arm: { elbow: Joint2D; wrist: Joint2D },
      color: string,
      handColor: string
    ) => {
      const upperW = (isMan ? 9.8 : 8.2) * pxPerCm;
      const foreW = (isMan ? 8.2 : 6.8) * pxPerCm;
      return (
        <g>
          <line
            x1={shoulderJoint.x}
            y1={shoulderJoint.y + 3}
            x2={arm.elbow.x}
            y2={arm.elbow.y}
            stroke={color}
            strokeWidth={upperW}
            strokeLinecap="round"
          />
          <line
            x1={arm.elbow.x}
            y1={arm.elbow.y}
            x2={arm.wrist.x}
            y2={arm.wrist.y}
            stroke={color}
            strokeWidth={foreW}
            strokeLinecap="round"
          />
          <ellipse
            cx={arm.wrist.x + 2}
            cy={arm.wrist.y + 3.5}
            rx={3.4 * pxPerCm * 0.45}
            ry={5.2 * pxPerCm * 0.45}
            fill={handColor}
          />
        </g>
      );
    };

    const torsoTopY = yOf(shoulderYCm);
    const torsoBotY = yOf(p.hip - dip - 2.5);
    const headR = p.headHeight * 0.5 * pxPerCm;
    const headCY = yOf(crownYCm - p.headHeight * 0.5);
    const eyeY = yOf(eyeYCm);
    const chinY = yOf(headBaseYCm);
    const torsoDepth = (isMan ? 11.8 : 10.6) * pxPerCm;

    return (
      <g
        opacity={isFar ? 0.88 : 1}
        aria-label={isMan ? 'Man side profile' : 'Woman side profile'}
      >
        {/* Ground contact shadow */}
        <ellipse
          cx={cx}
          cy={groundY + 2}
          rx={(isWalking ? 24 : 18) * pxPerCm}
          ry={3.8}
          fill="#171A1F"
          opacity="0.11"
        />

        {/* Far arm */}
        {drawArmSide(farArm, topDark, skinDark)}

        {/* Far leg */}
        {drawLegSide(farKnee, farAnkle, pantsDark, farFoot, true)}

        {/* Torso tilted slightly forward */}
        <g transform={`rotate(${leanDeg} ${hipJoint.x} ${hipJoint.y})`}>
          {/* Neck */}
          <rect
            x={shoulderJoint.x - 4.2 * pxPerCm}
            y={chinY - 4}
            width={8.4 * pxPerCm}
            height={Math.max(10, torsoTopY - chinY + 12)}
            rx={3.5 * pxPerCm}
            fill={skinColor}
          />

          {/* Jacket/Cardigan side body */}
          <path
            d={`M ${shoulderJoint.x - torsoDepth * 0.92} ${torsoTopY + 1}
                Q ${shoulderJoint.x} ${torsoTopY - 6} ${shoulderJoint.x + torsoDepth * 0.85} ${torsoTopY + 5}
                L ${hipJoint.x + torsoDepth * 0.82} ${torsoBotY + (isMan ? 8 : 2)}
                L ${hipJoint.x - torsoDepth * 0.98} ${torsoBotY + (isMan ? 10 : 4)}
                Z`}
            fill={topColor}
          />
          {/* Subtle white tee peek at front */}
          <path
            d={`M ${shoulderJoint.x + torsoDepth * 0.56} ${torsoTopY + 4}
                L ${shoulderJoint.x + torsoDepth * 0.86} ${torsoTopY + 6}
                L ${hipJoint.x + torsoDepth * 0.82} ${torsoBotY + (isMan ? 4 : -1)}
                L ${hipJoint.x + torsoDepth * 0.58} ${torsoBotY + (isMan ? 4 : -1)}
                Z`}
            fill={innerColor}
          />

          {/* Head profile */}
          <g transform={`translate(${shoulderJoint.x + 1.2 * pxPerCm}, 0)`}>
            {/* Woman hair behind neck */}
            {!isMan && (
              <path
                d={`M ${-headR * 0.88} ${headCY - headR * 0.1}
                    Q ${-headR * 1.15} ${chinY + 12} ${-headR * 0.75} ${torsoTopY + 18}
                    L ${-headR * 0.08} ${torsoTopY + 12}
                    Q ${-headR * 0.15} ${chinY} ${-headR * 0.1} ${headCY} Z`}
                fill={hairColor}
              />
            )}
            {/* Face silhouette */}
            <path
              d={`M ${-headR * 0.25} ${headCY - headR}
                  C ${headR * 0.72} ${headCY - headR} ${headR * 0.86} ${headCY - headR * 0.25} ${headR * 0.78} ${eyeY - 2}
                  L ${headR * 1.01} ${eyeY + headR * 0.34}
                  L ${headR * 0.76} ${eyeY + headR * 0.45}
                  Q ${headR * 0.82} ${chinY - 4} ${headR * 0.48} ${chinY}
                  Q ${-headR * 0.25} ${chinY + 2} ${-headR * 0.78} ${headCY + headR * 0.45}
                  Q ${-headR * 1.0} ${headCY - headR * 0.75} ${-headR * 0.25} ${headCY - headR} Z`}
              fill={skinColor}
            />
            {/* Hair crown */}
            {isMan ? (
              <path
                d={`M ${-headR * 0.86} ${headCY + headR * 0.18}
                    Q ${-headR * 1.05} ${headCY - headR * 0.95} ${-headR * 0.05} ${headCY - headR * 1.06}
                    Q ${headR * 0.65} ${headCY - headR * 1.02} ${headR * 0.76} ${headCY - headR * 0.46}
                    Q ${headR * 0.45} ${headCY - headR * 0.68} ${headR * 0.1} ${headCY - headR * 0.56}
                    Q ${-headR * 0.12} ${headCY - headR * 0.22} ${-headR * 0.22} ${headCY + headR * 0.22}
                    Q ${-headR * 0.55} ${headCY + headR * 0.35} ${-headR * 0.86} ${headCY + headR * 0.18} Z`}
                fill={hairColor}
              />
            ) : (
              <path
                d={`M ${-headR * 0.92} ${headCY + headR * 0.25}
                    Q ${-headR * 1.08} ${headCY - headR * 1.02} ${0} ${headCY - headR * 1.08}
                    Q ${headR * 0.68} ${headCY - headR * 1.02} ${headR * 0.78} ${headCY - headR * 0.45}
                    Q ${headR * 0.32} ${headCY - headR * 0.62} ${-headR * 0.08} ${headCY - headR * 0.28}
                    L ${-headR * 0.28} ${torsoTopY + 14}
                    L ${-headR * 0.88} ${torsoTopY + 10} Z`}
                fill={hairColor}
              />
            )}
            {/* Subtle eye line marker */}
            <circle cx={headR * 0.5} cy={eyeY} r={1.8} fill="#2A2623" />
            <line
              x1={headR * 0.34}
              y1={eyeY - 4}
              x2={headR * 0.68}
              y2={eyeY - 3.5}
              stroke="#2A2623"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
        </g>

        {/* Near leg */}
        {drawLegSide(nearKnee, nearAnkle, pantsColor, nearFoot, false)}

        {/* Near arm */}
        {drawArmSide(nearArm, topColor, skinColor)}
      </g>
    );
  };

  // Build front or rear figure
  const renderFrontBackFigure = (
    p: Landmarks,
    cx: number,
    sex: 'man' | 'woman',
    isBack: boolean,
    innerSide: 'left' | 'right',
    phaseOffset: number
  ) => {
    const isMan = sex === 'man';
    const localPhase = phase + phaseOffset;
    const dip = isWalking
      ? Math.max(0, (1 - Math.cos(localPhase * 2)) * 0.95)
      : 0;
    const swing = isWalking ? Math.sin(localPhase) : 0; // -1 .. +1
    const shoulderTiltDeg = isWalking ? swing * 1.45 : 0;
    const hipTiltDeg = isWalking ? -swing * 1.65 : 0;
    const swayX = isWalking ? Math.sin(localPhase) * 1.4 * pxPerCm * 0.5 : 0;

    // Colors matching generated photos
    const topColor = isMan ? '#2F4863' : '#9B5E67';
    const topShadow = isMan ? '#24384E' : '#804A52';
    const innerColor = '#F4F5F7';
    const pantsColor = isMan ? '#3A3E45' : '#4A4E57';
    const pantsShadow = isMan ? '#2B2F35' : '#393D44';
    const skinColor = '#E7C8B5';
    const hairColor = isMan ? '#2A2623' : '#573B2E';
    const shoeColor = '#F2F3F5';
    const soleColor = '#D2D6DC';

    const halfShoulder = (p.shoulderWidth * 0.5) * pxPerCm;
    const halfHip = (p.hipWidth * 0.5) * pxPerCm;
    const headRY = p.headHeight * 0.5 * pxPerCm;
    const headRX = p.headWidth * 0.5 * pxPerCm;

    const crownY = yOf(p.crown - dip);
    const eyeY = yOf(p.eyes - dip);
    const noseY = yOf(p.nose - dip);
    const mouthY = yOf(p.mouth - dip);
    const chinY = yOf(p.chin - dip);
    const shoulderY = yOf(p.shoulder - dip);
    const hipY = yOf(p.hip - dip);
    const crotchY = yOf(p.crotch - dip);
    const headCY = crownY + headRY;

    // Leg alternating lift (front view: one leg slightly foreshortened forward, other stepping back)
    const leftLiftCm = isWalking ? Math.max(0, swing) * 4.8 : 0;
    const rightLiftCm = isWalking ? Math.max(0, -swing) * 4.8 : 0;
    const legXOffset = halfHip * 0.62;
    const thighW = (isMan ? 14.5 : 13.6) * pxPerCm;
    const ankleW = (isMan ? 9.8 : 8.8) * pxPerCm;

    const drawShoeFront = (
      sx: number,
      liftCm: number,
      darker: boolean,
      isRightLeg: boolean
    ) => {
      const footY = yOf(p.shoeCm + liftCm);
      const soleBottom = yOf(liftCm);
      const footW = (isMan ? 10.6 : 9.2) * pxPerCm;
      const shoeH = Math.max(4, soleBottom - footY + 4.5 * pxPerCm * 0.7);
      const isHeel = !isMan && p.shoeCm >= 4.5;
      const toeX = isRightLeg ? sx + footW * 0.08 : sx - footW * 0.08;
      return (
        <g>
          {isHeel ? (
            <g>
              <path
                d={`M ${toeX - footW * 0.42} ${footY - 2}
                    L ${toeX + footW * 0.42} ${footY - 2}
                    L ${toeX + footW * 0.36} ${soleBottom}
                    L ${toeX - footW * 0.36} ${soleBottom} Z`}
                fill={darker ? '#2E3138' : '#3E424A'}
              />
              <rect
                x={toeX - footW * 0.2}
                y={footY + shoeH * 0.15}
                width={footW * 0.4}
                height={Math.max(3, soleBottom - footY - 1)}
                fill="#1E2025"
                opacity="0.7"
              />
            </g>
          ) : (
            <g>
              <rect
                x={toeX - footW * 0.48}
                y={soleBottom - Math.max(5.5, shoeH)}
                width={footW * 0.96}
                height={Math.max(5.5, shoeH)}
                rx={footW * 0.34}
                fill={darker ? '#DEE2E8' : shoeColor}
                stroke="#B8C0CA"
                strokeWidth="0.8"
              />
              <rect
                x={toeX - footW * 0.48}
                y={soleBottom - Math.max(2.6, p.shoeCm * pxPerCm * 0.9)}
                width={footW * 0.96}
                height={Math.max(2.6, p.shoeCm * pxPerCm * 0.9)}
                rx="1.2"
                fill={soleColor}
              />
            </g>
          )}
        </g>
      );
    };

    const drawArmFront = (side: 'left' | 'right') => {
      const sign = side === 'left' ? -1 : 1;
      const sx = cx + swayX + sign * (halfShoulder - 2.2 * pxPerCm);
      const sy = shoulderY + 4 + sign * Math.tan((shoulderTiltDeg * Math.PI) / 180) * halfShoulder * 0.6;
      const isHoldingInner = posture === 'holding' && side === innerSide;

      if (isHoldingInner) {
        const elbowX = sx + (handHoldX - sx) * 0.45 + sign * 2;
        const elbowY = (sy + handHoldY) * 0.5 + 8;
        const upperW = (isMan ? 9.4 : 7.8) * pxPerCm;
        const foreW = (isMan ? 7.8 : 6.4) * pxPerCm;
        return (
          <g>
            <line
              x1={sx}
              y1={sy}
              x2={elbowX}
              y2={elbowY}
              stroke={topColor}
              strokeWidth={upperW}
              strokeLinecap="round"
            />
            <line
              x1={elbowX}
              y1={elbowY}
              x2={handHoldX}
              y2={handHoldY}
              stroke={topColor}
              strokeWidth={foreW}
              strokeLinecap="round"
            />
          </g>
        );
      }

      const armSwing = side === 'left' ? -swing : swing;
      const depthLift = isWalking ? armSwing * 4.5 * pxPerCm * 0.45 : 0;
      const elbowX = sx + sign * (2.6 * pxPerCm);
      const elbowY = yOf(p.elbow - dip) + depthLift * 0.4;
      const wristX = sx + sign * (4.2 * pxPerCm - Math.abs(armSwing) * 1.4);
      const wristY = yOf(p.wrist - dip) + depthLift;
      const upperW = (isMan ? 9.6 : 8.0) * pxPerCm;
      const foreW = (isMan ? 8.0 : 6.6) * pxPerCm;
      return (
        <g>
          <line
            x1={sx}
            y1={sy}
            x2={elbowX}
            y2={elbowY}
            stroke={armSwing < -0.25 ? topShadow : topColor}
            strokeWidth={upperW}
            strokeLinecap="round"
          />
          <line
            x1={elbowX}
            y1={elbowY}
            x2={wristX}
            y2={wristY}
            stroke={armSwing < -0.25 ? topShadow : topColor}
            strokeWidth={foreW}
            strokeLinecap="round"
          />
          <ellipse
            cx={wristX}
            cy={wristY + 4}
            rx={3.4 * pxPerCm * 0.45}
            ry={4.8 * pxPerCm * 0.45}
            fill={skinColor}
          />
        </g>
      );
    };

    const leftLegX = cx + swayX - legXOffset;
    const rightLegX = cx + swayX + legXOffset;
    const leftKneeY = yOf(p.knee - dip + leftLiftCm * 0.42);
    const rightKneeY = yOf(p.knee - dip + rightLiftCm * 0.42);
    const leftAnkleY = yOf(p.ankle + leftLiftCm);
    const rightAnkleY = yOf(p.ankle + rightLiftCm);

    const drawLeg = (
      lx: number,
      kneeY: number,
      ankleY: number,
      liftCm: number,
      isBackSwing: boolean,
      isRightLeg: boolean
    ) => (
      <g>
        {drawShoeFront(lx, liftCm, isBackSwing, isRightLeg)}
        <path
          d={`M ${lx - thighW * 0.5} ${crotchY - 6}
              L ${lx + thighW * 0.5} ${crotchY - 6}
              L ${lx + ankleW * 0.56} ${ankleY}
              L ${lx - ankleW * 0.56} ${ankleY} Z`}
          fill={isBackSwing ? pantsShadow : pantsColor}
        />
        {/* Subtle knee fold highlight */}
        <line
          x1={lx - ankleW * 0.25}
          y1={kneeY}
          x2={lx + ankleW * 0.25}
          y2={kneeY}
          stroke="#FFFFFF"
          strokeOpacity="0.09"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>
    );

    const torsoLeft = cx + swayX - halfShoulder;
    const torsoRight = cx + swayX + halfShoulder;
    const hemY = yOf(p.hip - dip - (isMan ? 3.5 : 1.5));

    return (
      <g aria-label={isMan ? 'Man standing/walking' : 'Woman standing/walking'}>
        {/* Contact shadow */}
        <ellipse
          cx={cx + swayX}
          cy={groundY + 2}
          rx={(halfShoulder + 10)}
          ry={4}
          fill="#171A1F"
          opacity="0.11"
        />

        {/* Legs */}
        <g transform={`rotate(${hipTiltDeg} ${cx + swayX} ${hipY})`}>
          {drawLeg(leftLegX, leftKneeY, leftAnkleY, leftLiftCm, swing > 0.2 && !isBack, false)}
          {drawLeg(rightLegX, rightKneeY, rightAnkleY, rightLiftCm, swing < -0.2 && !isBack, true)}
          {/* Pelvis trouser bridge */}
          <rect
            x={cx + swayX - halfHip}
            y={hipY - 4}
            width={halfHip * 2}
            height={crotchY - hipY + 8}
            rx={6}
            fill={pantsColor}
          />
        </g>

        {/* Arms */}
        {drawArmFront('left')}
        {drawArmFront('right')}

        {/* Upper Torso + Head */}
        <g transform={`rotate(${shoulderTiltDeg} ${cx + swayX} ${shoulderY})`}>
          {/* Woman rear hair drapes behind upper shoulders */}
          {!isMan && (
            <path
              d={`M ${cx + swayX - headRX * 1.18} ${headCY}
                  Q ${cx + swayX - headRX * 1.38} ${chinY + 12} ${cx + swayX - headRX * 1.15} ${shoulderY + 22}
                  L ${cx + swayX + headRX * 1.15} ${shoulderY + 22}
                  Q ${cx + swayX + headRX * 1.38} ${chinY + 12} ${cx + swayX + headRX * 1.18} ${headCY} Z`}
              fill={hairColor}
            />
          )}

          {/* Neck */}
          <rect
            x={cx + swayX - (isMan ? 5.2 : 4.4) * pxPerCm}
            y={chinY - 4}
            width={(isMan ? 10.4 : 8.8) * pxPerCm}
            height={Math.max(10, shoulderY - chinY + 14)}
            rx={4}
            fill={skinColor}
          />

          {/* Jacket / cardigan body */}
          <path
            d={`M ${torsoLeft + 2} ${shoulderY + 4}
                Q ${cx + swayX} ${shoulderY - 8} ${torsoRight - 2} ${shoulderY + 4}
                L ${cx + swayX + halfHip * (isMan ? 1.12 : 1.06)} ${hemY}
                L ${cx + swayX - halfHip * (isMan ? 1.12 : 1.06)} ${hemY} Z`}
            fill={topColor}
          />

          {/* Shirt detail: front shows open overshirt/cardigan over white tee; back shows subtle yoke */}
          {!isBack ? (
            <g>
              <path
                d={`M ${cx + swayX - (isMan ? 7.6 : 6.4) * pxPerCm} ${shoulderY + 2}
                    Q ${cx + swayX} ${shoulderY + 10} ${cx + swayX + (isMan ? 7.6 : 6.4) * pxPerCm} ${shoulderY + 2}
                    L ${cx + swayX + (isMan ? 6.4 : 5.2) * pxPerCm} ${hemY}
                    L ${cx + swayX - (isMan ? 6.4 : 5.2) * pxPerCm} ${hemY} Z`}
                fill={innerColor}
              />
              {/* Subtle placket buttons */}
              <line
                x1={cx + swayX - (isMan ? 7.6 : 6.4) * pxPerCm}
                y1={shoulderY + 4}
                x2={cx + swayX - (isMan ? 6.4 : 5.2) * pxPerCm}
                y2={hemY}
                stroke={topShadow}
                strokeWidth="1.2"
              />
              <line
                x1={cx + swayX + (isMan ? 7.6 : 6.4) * pxPerCm}
                y1={shoulderY + 4}
                x2={cx + swayX + (isMan ? 6.4 : 5.2) * pxPerCm}
                y2={hemY}
                stroke={topShadow}
                strokeWidth="1.2"
              />
            </g>
          ) : (
            <line
              x1={torsoLeft + 10}
              y1={shoulderY + 18}
              x2={torsoRight - 10}
              y2={shoulderY + 18}
              stroke={topShadow}
              strokeWidth="1.2"
              strokeOpacity="0.65"
            />
          )}

          {/* Ears */}
          <ellipse
            cx={cx + swayX - headRX}
            cy={eyeY + 3}
            rx={2.2}
            ry={4.8}
            fill={skinColor}
          />
          <ellipse
            cx={cx + swayX + headRX}
            cy={eyeY + 3}
            rx={2.2}
            ry={4.8}
            fill={skinColor}
          />

          {/* Head */}
          <ellipse
            cx={cx + swayX}
            cy={headCY}
            rx={headRX}
            ry={headRY}
            fill={isBack && isMan ? hairColor : skinColor}
          />

          {/* Hair */}
          {isBack ? (
            isMan ? (
              <path
                d={`M ${cx + swayX - headRX} ${headCY + headRY * 0.25}
                    Q ${cx + swayX} ${headCY + headRY * 0.58} ${cx + swayX + headRX} ${headCY + headRY * 0.25}
                    L ${cx + swayX + headRX * 0.92} ${headCY + headRY * 0.85}
                    L ${cx + swayX - headRX * 0.92} ${headCY + headRY * 0.85} Z`}
                fill={skinColor}
              />
            ) : (
              <path
                d={`M ${cx + swayX - headRX * 1.15} ${headCY - headRY * 0.15}
                    A ${headRX * 1.15} ${headRY * 0.98} 0 0 1 ${cx + swayX + headRX * 1.15} ${headCY - headRY * 0.15}
                    L ${cx + swayX + headRX * 1.24} ${shoulderY + 24}
                    Q ${cx + swayX} ${shoulderY + 30} ${cx + swayX - headRX * 1.24} ${shoulderY + 24} Z`}
                fill={hairColor}
              />
            )
          ) : (
            <g>
              {isMan ? (
                <path
                  d={`M ${cx + swayX - headRX * 1.02} ${headCY - headRY * 0.1}
                      Q ${cx + swayX - headRX * 1.05} ${crownY - 3} ${cx + swayX} ${crownY - 2}
                      Q ${cx + swayX + headRX * 1.05} ${crownY - 3} ${cx + swayX + headRX * 1.02} ${headCY - headRY * 0.1}
                      Q ${cx + swayX + headRX * 0.5} ${crownY + headRY * 0.42} ${cx + swayX} ${crownY + headRY * 0.36}
                      Q ${cx + swayX - headRX * 0.5} ${crownY + headRY * 0.42} ${cx + swayX - headRX * 1.02} ${headCY - headRY * 0.1} Z`}
                  fill={hairColor}
                />
              ) : (
                <path
                  d={`M ${cx + swayX - headRX * 1.12} ${headCY + headRY * 0.1}
                      Q ${cx + swayX - headRX * 1.1} ${crownY - 4} ${cx + swayX} ${crownY - 2.5}
                      Q ${cx + swayX + headRX * 1.1} ${crownY - 4} ${cx + swayX + headRX * 1.12} ${headCY + headRY * 0.1}
                      Q ${cx + swayX + headRX * 0.72} ${crownY + headRY * 0.52} ${cx + swayX + headRX * 0.14} ${crownY + headRY * 0.38}
                      Q ${cx + swayX - headRX * 0.52} ${crownY + headRY * 0.5} ${cx + swayX - headRX * 1.12} ${headCY + headRY * 0.1} Z`}
                  fill={hairColor}
                />
              )}

              {/* Facial features (clean minimal editorial cues) */}
              <line
                x1={cx + swayX - headRX * 0.52}
                y1={eyeY - 4.2}
                x2={cx + swayX - headRX * 0.18}
                y2={eyeY - 4.6}
                stroke="#3A2F2A"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.7"
              />
              <line
                x1={cx + swayX + headRX * 0.18}
                y1={eyeY - 4.6}
                x2={cx + swayX + headRX * 0.52}
                y2={eyeY - 4.2}
                stroke="#3A2F2A"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.7"
              />
              <circle cx={cx + swayX - headRX * 0.34} cy={eyeY} r={1.85} fill="#2A2623" />
              <circle cx={cx + swayX + headRX * 0.34} cy={eyeY} r={1.85} fill="#2A2623" />
              <path
                d={`M ${cx + swayX} ${eyeY + 3} L ${cx + swayX - 1.5} ${noseY} L ${cx + swayX + 1.5} ${noseY}`}
                fill="none"
                stroke="#C19A82"
                strokeWidth="1"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + swayX - 4.2} ${mouthY} Q ${cx + swayX} ${mouthY + 2} ${cx + swayX + 4.2} ${mouthY}`}
                fill="none"
                stroke="#AE786B"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      </g>
    );
  };

  // Smart horizontal guide labels (avoid overlap on right edge)
  const guideItems: {
    key: string;
    label: string;
    cm: number;
    color: string;
    dash: string;
  }[] = [
    { key: 'man-crown', label: `Man crown`, cm: man.crown, color: '#26415E', dash: '4 4' },
    { key: 'man-eyes', label: `Man eyes`, cm: man.eyes, color: '#26415E', dash: '2 4' },
    { key: 'woman-crown', label: `Woman crown`, cm: woman.crown, color: '#94545E', dash: '4 4' },
    { key: 'woman-eyes', label: `Woman eyes`, cm: woman.eyes, color: '#94545E', dash: '2 4' },
    { key: 'man-shoulder', label: `Man shoulder`, cm: man.shoulder, color: '#5A738E', dash: '2 5' },
    { key: 'woman-shoulder', label: `Woman shoulder`, cm: woman.shoulder, color: '#B27B84', dash: '2 5' },
  ].sort((a, b) => yOf(a.cm) - yOf(b.cm));

  // De-overlap right-edge text label positions only (line stays at exact mathematical y!)
  const placedLabelYs: number[] = [];
  const labelOffsets = guideItems.map((item) => {
    const exactY = yOf(item.cm);
    let labelY = exactY;
    for (const prev of placedLabelYs) {
      if (labelY - prev < 15) {
        labelY = prev + 15;
      }
    }
    placedLabelYs.push(labelY);
    return { ...item, exactY, labelY };
  });

  // Top gap bracket x position right between the two figures
  const bracketX =
    angle === 'side'
      ? (manCenterX + womanCenterX) / 2
      : (manCenterX + womanCenterX) / 2;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Exact scaled comparison of a ${formatHeight(man.totalHeight, unit)} man and a ${formatHeight(woman.totalHeight, unit)} woman walking side by side (${angle} view)`}
      >
        <defs>
          <linearGradient id="stageBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="86%" stopColor="#F8F9FB" />
            <stop offset="100%" stopColor="#EEF1F5" />
          </linearGradient>
          <linearGradient id="floorBand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E9EDF2" />
            <stop offset="100%" stopColor="#F4F6F9" />
          </linearGradient>
          <clipPath id="floorClip">
            <rect x={rulerX} y={groundY} width={width - rulerX} height={height - groundY} />
          </clipPath>
        </defs>

        {/* Clean studio backdrop */}
        <rect x="0" y="0" width={width} height={height} fill="url(#stageBg)" />

        {/* Subtle architectural wall grid lines aligned to ruler */}
        {majorTicks.map((cm) => {
          const y = yOf(cm);
          if (y < topMargin - 4 || y > groundY) return null;
          return (
            <line
              key={`grid-${cm}`}
              x1={rulerX}
              y1={y}
              x2={rightGuideX}
              y2={y}
              stroke="#E9EDF2"
              strokeWidth="1"
            />
          );
        })}

        {/* Pavement surface below groundY */}
        <rect
          x={rulerX}
          y={groundY}
          width={width - rulerX}
          height={height - groundY}
          fill="url(#floorBand)"
        />
        <g clipPath="url(#floorClip)">
          {angle === 'side' ? (
            // Moving vertical expansion joints synced to stride length
            Array.from({ length: 14 }).map((_, i) => {
              const spacing = (avgStrideCm * 2 * pxPerCm) / 2;
              const x = rulerX + i * spacing - (sideScrollPx % spacing) + spacing;
              return (
                <line
                  key={`tile-${i}`}
                  x1={x}
                  y1={groundY}
                  x2={x - 14}
                  y2={height}
                  stroke="#D3DAE4"
                  strokeWidth="1"
                />
              );
            })
          ) : (
            // Perspective walkway lines for front/back motion
            <>
              <line x1={centerStageX - 180} y1={groundY} x2={centerStageX - 280} y2={height} stroke="#D3DAE4" strokeWidth="1" />
              <line x1={centerStageX + 180} y1={groundY} x2={centerStageX + 280} y2={height} stroke="#D3DAE4" strokeWidth="1" />
              <line x1={centerStageX} y1={groundY} x2={centerStageX} y2={height} stroke="#D3DAE4" strokeWidth="1" strokeDasharray="4 6" />
              {[0, 0.33, 0.66].map((offset) => {
                const raw = angle === 'front'
                  ? (frontScroll + offset) % 1
                  : (1 - frontScroll + offset) % 1;
                const y = groundY + raw * raw * (height - groundY);
                return (
                  <line
                    key={`hjoint-${offset}`}
                    x1={rulerX}
                    y1={y}
                    x2={width}
                    y2={y}
                    stroke="#CFD7E2"
                    strokeWidth="1"
                    opacity={Math.min(1, raw * 1.4)}
                  />
                );
              })}
            </>
          )}
        </g>

        {/* Ground datum line */}
        <line
          x1={rulerX - 10}
          y1={groundY}
          x2={width - 16}
          y2={groundY}
          stroke="#98A2B0"
          strokeWidth="1.4"
        />

        {/* Vertical Metric / Imperial Ruler */}
        <line
          x1={rulerX}
          y1={topMargin - 6}
          x2={rulerX}
          y2={groundY}
          stroke="#B0B8C5"
          strokeWidth="1.2"
        />
        {minorTicks.map((cm) => {
          const y = yOf(cm);
          if (y < topMargin - 2 || y > groundY) return null;
          return (
            <line
              key={`min-${cm}`}
              x1={rulerX - 4}
              y1={y}
              x2={rulerX}
              y2={y}
              stroke="#B0B8C5"
              strokeWidth="1"
            />
          );
        })}
        {majorTicks.map((cm) => {
          const y = yOf(cm);
          if (y < topMargin - 2 || y > groundY + 1) return null;
          const label =
            unit === 'cm'
              ? `${Math.round(cm)}`
              : `${Math.round(cm / 2.54 / 12)}'0"`;
          return (
            <g key={`maj-${cm}`}>
              <line
                x1={rulerX - 9}
                y1={y}
                x2={rulerX}
                y2={y}
                stroke="#667080"
                strokeWidth="1.2"
              />
              <text
                x={rulerX - 14}
                y={y + 3.5}
                textAnchor="end"
                className="font-mono-num"
                fontSize="10.5"
                fill="#525B68"
              >
                {label}
              </text>
            </g>
          );
        })}
        <text
          x={rulerX - 14}
          y={topMargin - 16}
          textAnchor="end"
          className="font-mono-num"
          fontSize="10"
          fill="#667080"
        >
          {unit === 'cm' ? 'cm' : 'ft'}
        </text>

        {/* Horizontal Reference Guide Lines (behind figures so silhouette stays crisp) */}
        {showGuides &&
          labelOffsets.map((g) => (
            <g key={g.key}>
              <line
                x1={rulerX}
                y1={g.exactY}
                x2={rightGuideX}
                y2={g.exactY}
                stroke={g.color}
                strokeWidth="1"
                strokeDasharray={g.dash}
                opacity="0.45"
              />
              {/* Subtle connector elbow if de-overlapped */}
              <path
                d={`M ${rightGuideX} ${g.exactY} L ${rightGuideX + 10} ${g.labelY}`}
                fill="none"
                stroke={g.color}
                strokeWidth="0.9"
                opacity="0.45"
              />
              <text
                x={rightGuideX + 14}
                y={g.labelY + 3}
                fontSize="10.5"
                fill={g.color}
                fontWeight="500"
              >
                {g.label}
              </text>
              <text
                x={width - 14}
                y={g.labelY + 3}
                textAnchor="end"
                className="font-mono-num"
                fontSize="10"
                fill="#525B68"
              >
                {formatHeight(g.cm, unit)}
              </text>
            </g>
          ))}

        {/* Render figures */}
        {angle === 'side' ? (
          swapped ? (
            <>
              {renderSideFigure(woman, womanCenterX, 'woman', true, 0.45)}
              {renderSideFigure(man, manCenterX, 'man', false, 0)}
            </>
          ) : (
            <>
              {renderSideFigure(man, manCenterX, 'man', true, 0)}
              {renderSideFigure(woman, womanCenterX, 'woman', false, 0.45)}
            </>
          )
        ) : (
          <>
            {swapped ? (
              <>
                {renderFrontBackFigure(woman, womanCenterX, 'woman', angle === 'back', 'right', 0.3)}
                {renderFrontBackFigure(man, manCenterX, 'man', angle === 'back', 'left', 0)}
              </>
            ) : (
              <>
                {renderFrontBackFigure(man, manCenterX, 'man', angle === 'back', 'right', 0)}
                {renderFrontBackFigure(woman, womanCenterX, 'woman', angle === 'back', 'left', 0.3)}
              </>
            )}
            {/* Joined hands node when Holding Hands */}
            {posture === 'holding' && (
              <ellipse
                cx={handHoldX}
                cy={handHoldY + 2}
                rx={5.5}
                ry={6.5}
                fill="#E0BEAA"
                stroke="#B9917A"
                strokeWidth="0.9"
              />
            )}
          </>
        )}

        {/* Exact height gap bracket between crowns */}
        {showGuides && Math.abs(deltaCm) >= 0.4 && (
          <g>
            {/* Subtle ticks from crowns toward the bracket */}
            <line
              x1={higherX}
              y1={yOf(higher.crown)}
              x2={bracketX}
              y2={yOf(higher.crown)}
              stroke="#171A1F"
              strokeWidth="1"
              opacity="0.35"
              strokeDasharray="2 3"
            />
            <line
              x1={lowerX}
              y1={yOf(lower.crown)}
              x2={bracketX}
              y2={yOf(lower.crown)}
              stroke="#171A1F"
              strokeWidth="1"
              opacity="0.35"
              strokeDasharray="2 3"
            />
            {/* Vertical delta bar */}
            <line
              x1={bracketX}
              y1={yOf(higher.crown)}
              x2={bracketX}
              y2={yOf(lower.crown)}
              stroke="#171A1F"
              strokeWidth="1.4"
            />
            <line
              x1={bracketX - 5}
              y1={yOf(higher.crown)}
              x2={bracketX + 5}
              y2={yOf(higher.crown)}
              stroke="#171A1F"
              strokeWidth="1.4"
            />
            <line
              x1={bracketX - 5}
              y1={yOf(lower.crown)}
              x2={bracketX + 5}
              y2={yOf(lower.crown)}
              stroke="#171A1F"
              strokeWidth="1.4"
            />
            {/* Clean label directly above the taller crown line */}
            <rect
              x={bracketX - 38}
              y={Math.max(8, yOf(higher.crown) - 24)}
              width={76}
              height={18}
              rx={4}
              fill="#FFFFFF"
              stroke="#D2D8E0"
              strokeWidth="1"
            />
            <text
              x={bracketX}
              y={Math.max(20, yOf(higher.crown) - 11.5)}
              textAnchor="middle"
              className="font-mono-num"
              fontSize="10.5"
              fontWeight="500"
              fill="#171A1F"
            >
              Δ {formatAbsDelta(deltaCm, unit)}
            </text>
          </g>
        )}

        {/* Foot-level name & height labels */}
        <g>
          <text
            x={manCenterX}
            y={groundY + 28}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="600"
            fill="#26415E"
          >
            Man
          </text>
          <text
            x={manCenterX}
            y={groundY + 45}
            textAnchor="middle"
            className="font-mono-num"
            fontSize="11.5"
            fill="#525B68"
          >
            {formatHeight(man.totalHeight, unit)}
            {man.shoeCm > 0 ? ' (w/ shoes)' : ''}
          </text>

          <text
            x={womanCenterX}
            y={groundY + 28}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="600"
            fill="#94545E"
          >
            Woman
          </text>
          <text
            x={womanCenterX}
            y={groundY + 45}
            textAnchor="middle"
            className="font-mono-num"
            fontSize="11.5"
            fill="#525B68"
          >
            {formatHeight(woman.totalHeight, unit)}
            {woman.shoeCm > 0 ? ' (w/ shoes)' : ''}
          </text>
        </g>
      </svg>
    </div>
  );
};
