import React, { useState } from 'react';
import { PhotoReference } from '../lib/proportions';

interface PhotoViewerProps {
  photo: PhotoReference;
  showGuides: boolean;
}

export const PhotoViewer: React.FC<PhotoViewerProps> = ({ photo, showGuides }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="aspect-[4/3] w-full bg-[#EEF1F5] flex flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-medium text-[#171A1F]">{photo.title}</p>
        <p className="mt-1 text-xs text-[#525B68] max-w-sm">{photo.caption}</p>
      </div>
    );
  }

  const g = photo.guides;

  return (
    <div className="relative w-full aspect-[4/3] bg-[#E9EDF2] overflow-hidden">
      <img
        src={photo.src}
        alt={photo.alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />

      {/* Toggleable visual alignment reference overlay */}
      {showGuides && (
        <div
          className="absolute inset-0 pointer-events-none"
          aria-hidden="true"
        >
          {/* Man crown */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-[#26415E]/80"
            style={{ top: `${g.manCrownPct}%` }}
          >
            <span
              className="absolute -top-5 px-1.5 py-0.5 text-[11px] font-mono-num bg-white/90 text-[#26415E] rounded-sm"
              style={{ left: `${g.labelXMan}%`, transform: 'translateX(-50%)' }}
            >
              Man crown · 175 cm
            </span>
          </div>

          {/* Man eyes */}
          <div
            className="absolute left-0 right-0 border-t border-dotted border-[#26415E]/65"
            style={{ top: `${g.manEyesPct}%` }}
          >
            <span className="absolute right-3 -top-4 px-1 text-[10px] font-mono-num bg-white/85 text-[#26415E]">
              Man eyes
            </span>
          </div>

          {/* Woman crown */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-[#94545E]/85"
            style={{ top: `${g.womanCrownPct}%` }}
          >
            <span
              className="absolute -top-5 px-1.5 py-0.5 text-[11px] font-mono-num bg-white/90 text-[#94545E] rounded-sm"
              style={{ left: `${g.labelXWoman}%`, transform: 'translateX(-50%)' }}
            >
              Woman crown · 163 cm
            </span>
          </div>

          {/* Woman eyes */}
          <div
            className="absolute left-0 right-0 border-t border-dotted border-[#94545E]/65"
            style={{ top: `${g.womanEyesPct}%` }}
          >
            <span className="absolute right-3 top-0.5 px-1 text-[10px] font-mono-num bg-white/85 text-[#94545E]">
              Woman eyes
            </span>
          </div>

          {/* Ground line */}
          <div
            className="absolute left-0 right-0 border-t border-[#171A1F]/70"
            style={{ top: `${g.groundPct}%` }}
          >
            <span className="absolute left-3 -top-4 px-1 text-[10px] font-mono-num bg-white/85 text-[#171A1F]">
              Level ground plane
            </span>
          </div>
        </div>
      )}

      {/* Subtle bottom scrim caption */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-5 pt-10 pb-4 text-white">
        <p className="text-sm font-medium">{photo.title}</p>
        <p className="text-xs text-white/85 mt-0.5 leading-relaxed max-w-2xl">
          {photo.observation}
        </p>
      </div>
    </div>
  );
};
