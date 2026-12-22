import React from 'react';
import {
  Landmarks,
  UnitMode,
  describeCrownRelation,
  describeEyeRelation,
  formatAbsDelta,
  formatHeight,
} from '../lib/proportions';

interface VisualDescriptionProps {
  man: Landmarks;
  woman: Landmarks;
  unit: UnitMode;
}

export const VisualDescription: React.FC<VisualDescriptionProps> = ({
  man,
  woman,
  unit,
}) => {
  const diffCm = man.totalHeight - woman.totalHeight;
  const shoulderDiffCm = man.shoulder - woman.shoulder;
  const eyeDiffCm = man.eyes - woman.eyes;
  const crownVsEyesCm = woman.crown - man.eyes;
  const isDefault =
    Math.abs(man.barefootHeight - 175) < 0.2 &&
    Math.abs(woman.barefootHeight - 163) < 0.2 &&
    man.shoeCm === 0 &&
    woman.shoeCm === 0;

  return (
    <section
      id="description"
      className="max-w-[1200px] mx-auto px-6 py-16 md:py-20 border-t border-[#E2E6EC]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-4">
          <h2 className="font-display text-[28px] md:text-[32px] leading-tight tracking-tight text-[#171A1F] text-balance">
            How the Height Difference Looks in Everyday Stride
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#525B68]">
            {isDefault
              ? 'At 175 cm next to 163 cm, the 12 cm gap reads as a clear, balanced step rather than a dramatic contrast. Neither person needs to adjust posture while walking or talking.'
              : `At ${formatHeight(man.totalHeight, unit)} next to ${formatHeight(woman.totalHeight, unit)}, the ${formatAbsDelta(diffCm, unit)} difference shifts every landmark—from natural eye contact to arm angle when walking close.`}
          </p>
          <div className="mt-6 pt-5 border-t border-[#E2E6EC] space-y-2.5 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[#525B68]">Height gap</span>
              <span className="font-mono-num text-[#171A1F] font-medium">
                {formatAbsDelta(diffCm, unit)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[#525B68]">Her crown vs. his eyes</span>
              <span className="font-mono-num text-[#171A1F]">
                {crownVsEyesCm >= 0 ? '+' : '−'}
                {formatAbsDelta(crownVsEyesCm, unit)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[#525B68]">Eye-line difference</span>
              <span className="font-mono-num text-[#171A1F]">
                {formatAbsDelta(eyeDiffCm, unit)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[#525B68]">Shoulder step</span>
              <span className="font-mono-num text-[#171A1F]">
                {formatAbsDelta(shoulderDiffCm, unit)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10">
          <article className="space-y-2.5">
            <h3 className="text-[16px] font-semibold text-[#171A1F]">
              01. Head, Eyes &amp; Sightlines
            </h3>
            <p className="text-[15px] leading-relaxed text-[#424B57]">
              Standing level in the same footwear, the top of the{' '}
              {formatHeight(woman.totalHeight, unit)} woman&rsquo;s head sits{' '}
              <strong>{describeCrownRelation(woman.crown, man)}</strong> on the{' '}
              {formatHeight(man.totalHeight, unit)} man. Looking straight ahead,
              his gaze skims right across her crown and hair part; her eyes rest{' '}
              <strong>{describeEyeRelation(woman.eyes, man)}</strong>. During
              casual conversation on a walk, turning slightly toward each other
              feels effortless—a slight downward nod from him and a gentle
              upward glance from her.
            </p>
          </article>

          <article className="space-y-2.5">
            <h3 className="text-[16px] font-semibold text-[#171A1F]">
              02. Shoulders &amp; Natural Spacing
            </h3>
            <p className="text-[15px] leading-relaxed text-[#424B57]">
              With roughly {formatAbsDelta(shoulderDiffCm, unit)} separating
              their shoulder lines, they stand close without elbow collisions.
              His outer arm swings slightly above the curve of her shoulder and
              upper sleeve; if he rests an arm around her shoulders, his elbow
              relaxes naturally instead of drooping or hiking up. When holding
              hands, his wrist meets hers just above hip height with only a
              gentle, barely noticeable upward slope toward his side.
            </p>
          </article>

          <article className="space-y-2.5">
            <h3 className="text-[16px] font-semibold text-[#171A1F]">
              03. Everyday Posture in Motion
            </h3>
            <p className="text-[15px] leading-relaxed text-[#424B57]">
              In relaxed everyday walking, neither silhouette appears strained.
              At 175 cm and 163 cm, both carry an ordinary adult torso-to-leg
              ratio, so their waistlines and hips sit close enough that their
              steps look harmonious. Because every stride drops the body roughly
              2 cm at double-support contact and rises back to standing height
              at mid-stance, walking slightly out of sync momentarily shrinks or
              widens the visual head gap by a couple of centimeters.
            </p>
          </article>

          <article className="space-y-2.5">
            <h3 className="text-[16px] font-semibold text-[#171A1F]">
              04. Stride Length &amp; Cadence
            </h3>
            <p className="text-[15px] leading-relaxed text-[#424B57]">
              A natural walking step measures roughly 41–42% of body height:
              about{' '}
              <span className="font-mono-num">
                {formatAbsDelta(man.strideLength, unit)}
              </span>{' '}
              for him versus{' '}
              <span className="font-mono-num">
                {formatAbsDelta(woman.strideLength, unit)}
              </span>{' '}
              for her. That{' '}
              <span className="font-mono-num">
                {formatAbsDelta(man.strideLength - woman.strideLength, unit)}
              </span>{' '}
              difference per step means he either softens his pace slightly or
              she takes a lightly quicker rhythm to stay shoulder to shoulder.
              From behind, the steady pair reads calm, compact, and visually
              even—with her heels adding as little as 5 cm bringing her head
              above his brow.
            </p>
          </article>
        </div>
      </div>

      {/* Angle-by-angle cue strip */}
      <div className="mt-12 pt-8 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h4 className="text-sm font-semibold text-[#171A1F]">From the front</h4>
          <p className="mt-1.5 text-sm leading-relaxed text-[#525B68]">
            The vertical gap reads right in the negative space beside his jaw
            and cheek. Their knees cross within a few centimeters of the same
            line, making their leg swing feel visually tied together.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-[#171A1F]">From the side</h4>
          <p className="mt-1.5 text-sm leading-relaxed text-[#525B68]">
            When walking side by side in profile, his shoulder frame rises
            cleanly behind hers. Her forward head carriage aligns directly with
            his jaw and chin line across flat pavement.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-[#171A1F]">From behind</h4>
          <p className="mt-1.5 text-sm leading-relaxed text-[#525B68]">
            Without facial features to anchor scale, the eye tracks shoulder
            slope and ear height. The 12 cm drop forms a subtle, natural diagonal
            rather than a sharp step down.
          </p>
        </div>
      </div>
    </section>
  );
};
