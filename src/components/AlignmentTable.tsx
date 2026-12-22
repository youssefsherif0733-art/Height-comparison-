import React from 'react';
import {
  Landmarks,
  UnitMode,
  formatDelta,
  formatHeight,
} from '../lib/proportions';

interface AlignmentTableProps {
  man: Landmarks;
  woman: Landmarks;
  unit: UnitMode;
}

export const AlignmentTable: React.FC<AlignmentTableProps> = ({
  man,
  woman,
  unit,
}) => {
  const rows = [
    { label: 'Top of head (crown)', m: man.crown, w: woman.crown, note: 'With current footwear' },
    { label: 'Eye level', m: man.eyes, w: woman.eyes, note: 'Primary conversation sightline' },
    { label: 'Nose base', m: man.nose, w: woman.nose, note: 'Mid-face alignment' },
    { label: 'Chin / jawline', m: man.chin, w: woman.chin, note: 'Approx. 1 head below crown' },
    { label: 'Shoulder (acromion)', m: man.shoulder, w: woman.shoulder, note: 'Arm-around-shoulder line' },
    { label: 'Chest / sternum', m: man.chest, w: woman.chest, note: 'Mid-upper torso' },
    { label: 'Elbow (relaxed)', m: man.elbow, w: woman.elbow, note: 'Linked-arm walking height' },
    { label: 'Waist', m: man.waist, w: woman.waist, note: 'Natural belt/torso fold' },
    { label: 'Hip joint', m: man.hip, w: woman.hip, note: 'Swing pivot in stride' },
    { label: 'Knee', m: man.knee, w: woman.knee, note: 'Mid-leg hinge height' },
    { label: 'Estimated stride length', m: man.strideLength, w: woman.strideLength, note: 'Casual everyday walk (~41.5% height)' },
  ];

  return (
    <section
      id="alignment"
      className="max-w-[1200px] mx-auto px-6 py-16 md:py-20 border-t border-[#E2E6EC]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="font-display text-[28px] md:text-[32px] leading-tight tracking-tight text-[#171A1F]">
            Body Landmark Comparison
          </h2>
          <p className="mt-2 text-[15px] text-[#525B68]">
            Estimated heights from level ground using standard adult proportions. Adjust sliders or footwear above to update live.
          </p>
        </div>
        <div className="text-xs text-[#525B68] font-mono-num whitespace-nowrap shrink-0">
          Ratio {(man.totalHeight / woman.totalHeight).toFixed(3)} : 1
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[560px]">
          <thead>
            <tr className="border-b border-[#CBD2DC] text-xs font-medium text-[#525B68]">
              <th className="py-3 pr-4 font-medium">Landmark</th>
              <th className="py-3 px-4 font-medium text-[#26415E]">
                Man ({formatHeight(man.totalHeight, unit)})
              </th>
              <th className="py-3 px-4 font-medium text-[#94545E]">
                Woman ({formatHeight(woman.totalHeight, unit)})
              </th>
              <th className="py-3 px-4 font-medium">Difference</th>
              <th className="py-3 pl-4 font-medium">Real-world note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7EBF0] text-sm">
            {rows.map((row) => (
              <tr
                key={row.label}
                className="hover:bg-white/70 transition-colors"
              >
                <td className="py-3 pr-4 font-medium text-[#171A1F]">
                  {row.label}
                </td>
                <td className="py-3 px-4 font-mono-num text-[#26415E]">
                  {formatHeight(row.m, unit)}
                </td>
                <td className="py-3 px-4 font-mono-num text-[#94545E]">
                  {formatHeight(row.w, unit)}
                </td>
                <td className="py-3 px-4 font-mono-num text-[#171A1F]">
                  {formatDelta(row.m - row.w, unit)}
                </td>
                <td className="py-3 pl-4 text-[#525B68] text-[13px]">
                  {row.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
