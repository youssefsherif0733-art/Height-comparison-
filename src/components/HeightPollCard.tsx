import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RotateCcw } from 'lucide-react';
import {
  CountryHeight,
  HEIGHT_BRACKETS,
  formatBracketLabel,
  getBracketForHeight,
  getExpectedBracketShares,
} from '../lib/heightStats';
import { UnitMode } from '../lib/proportions';

export type PollViewMode = 'compare' | 'votes' | 'population';

interface StoredPollState {
  counts: Record<string, number>;
  myVoteId: string | null;
}

const STORAGE_KEY = 'stridescale_mens_height_poll_v1';

function createEmptyCounts(): Record<string, number> {
  const c: Record<string, number> = {};
  for (const b of HEIGHT_BRACKETS) c[b.id] = 0;
  return c;
}

function loadPollState(): StoredPollState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { counts: createEmptyCounts(), myVoteId: null };
    const parsed = JSON.parse(raw) as Partial<StoredPollState>;
    const counts = createEmptyCounts();
    if (parsed.counts && typeof parsed.counts === 'object') {
      for (const b of HEIGHT_BRACKETS) {
        const val = parsed.counts[b.id];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          counts[b.id] = Math.floor(val);
        }
      }
    }
    const myVoteId =
      typeof parsed.myVoteId === 'string' &&
      HEIGHT_BRACKETS.some((b) => b.id === parsed.myVoteId)
        ? parsed.myVoteId
        : null;
    return { counts, myVoteId };
  } catch {
    return { counts: createEmptyCounts(), myVoteId: null };
  }
}

interface HeightPollCardProps {
  manHeight: number;
  onSelectHeight: (cm: number) => void;
  unit: UnitMode;
  benchmark: CountryHeight;
}

export const HeightPollCard: React.FC<HeightPollCardProps> = ({
  manHeight,
  onSelectHeight,
  unit,
  benchmark,
}) => {
  const [pollState, setPollState] = useState<StoredPollState>(() =>
    typeof window !== 'undefined'
      ? loadPollState()
      : { counts: createEmptyCounts(), myVoteId: null }
  );
  const [draftBracketId, setDraftBracketId] = useState<string>(
    () => getBracketForHeight(manHeight).id
  );
  const [isEditing, setIsEditing] = useState(true);
  const [viewMode, setViewMode] = useState<PollViewMode>('compare');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pollState));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [pollState]);

  useEffect(() => {
    // Keep staged option aligned when user picks a different height from slider/lineup
    if (!pollState.myVoteId) {
      setDraftBracketId(getBracketForHeight(manHeight).id);
    }
  }, [manHeight, pollState.myVoteId]);

  const totalVotes = useMemo(
    () => Object.values(pollState.counts).reduce((sum, n) => sum + n, 0),
    [pollState.counts]
  );

  const populationShares = useMemo(
    () => getExpectedBracketShares(benchmark.meanCm, benchmark.sdCm),
    [benchmark.meanCm, benchmark.sdCm]
  );

  const activeStageBracketId = getBracketForHeight(manHeight).id;

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const castVote = (bracketId: string, addAsAdditional = false) => {
    setPollState((prev) => {
      const nextCounts = { ...prev.counts };
      if (!addAsAdditional && prev.myVoteId && nextCounts[prev.myVoteId] > 0) {
        nextCounts[prev.myVoteId] -= 1;
      }
      nextCounts[bracketId] = (nextCounts[bracketId] ?? 0) + 1;
      return {
        counts: nextCounts,
        myVoteId: addAsAdditional ? prev.myVoteId ?? bracketId : bracketId,
      };
    });
    const chosen = HEIGHT_BRACKETS.find((b) => b.id === bracketId);
    if (chosen) {
      onSelectHeight(chosen.midpointCm);
      flashStatus(
        addAsAdditional
          ? `Added entry for ${formatBracketLabel(chosen, unit)}`
          : `Vote saved: ${formatBracketLabel(chosen, unit)}`
      );
    }
    setIsEditing(false);
  };

  const resetPoll = () => {
    setPollState({ counts: createEmptyCounts(), myVoteId: null });
    setDraftBracketId(getBracketForHeight(manHeight).id);
    setIsEditing(true);
    flashStatus('Poll reset');
  };

  // Show results bars immediately if user voted or toggled to Global/Compare, else interactive voting rows
  const showResultBars =
    !isEditing || viewMode === 'population' || totalVotes > 0;

  // Dynamic scale max so bars fill cleanly and stay proportional
  const maxPct = useMemo(() => {
    let m = 28;
    for (const b of HEIGHT_BRACKETS) {
      const popPct = populationShares[b.id] ?? 0;
      const votePct =
        totalVotes > 0 ? ((pollState.counts[b.id] ?? 0) / totalVotes) * 100 : 0;
      if (viewMode !== 'votes') m = Math.max(m, popPct);
      if (viewMode !== 'population') m = Math.max(m, votePct);
    }
    return Math.min(100, Math.ceil((m + 4) / 10) * 10);
  }, [pollState.counts, populationShares, totalVotes, viewMode]);

  return (
    <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
      {/* Poll header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E7EBF0]">
        <div>
          <h3 className="font-display text-[22px] leading-tight text-[#171A1F]">
            Men&rsquo;s Height Poll
          </h3>
          <p className="mt-1.5 text-sm text-[#525B68] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Select your height bracket and cast a vote</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[#171A1F] font-medium">
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Baseline: {benchmark.name}</span>
          </p>
        </div>

        <div
          role="group"
          aria-label="Poll display mode"
          className="flex items-center gap-1 p-1 bg-[#F0F2F5] rounded-md self-start md:self-auto"
        >
          {(
            [
              { id: 'compare', label: 'Compare Both' },
              { id: 'votes', label: 'Poll Votes' },
              { id: 'population', label: 'Population %' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === mode.id
                  ? 'bg-white text-[#171A1F] shadow-xs'
                  : 'text-[#525B68] hover:text-[#171A1F]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Poll rows */}
      <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Height brackets">
        {HEIGHT_BRACKETS.map((b) => {
          const votes = pollState.counts[b.id] ?? 0;
          const votePct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
          const popPct = populationShares[b.id] ?? 0;
          const isMyVote = pollState.myVoteId === b.id;
          const isDraft = draftBracketId === b.id;
          const isActiveStage = activeStageBracketId === b.id;

          const primaryPct =
            viewMode === 'population' ? popPct : votePct;
          const primaryWidthPct = Math.min(100, (primaryPct / maxPct) * 100);
          const popMarkerLeftPct = Math.min(100, (popPct / maxPct) * 100);

          const highlighted = isEditing ? isDraft : isMyVote || isActiveStage;

          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={isEditing ? isDraft : isMyVote}
              onClick={() => {
                setDraftBracketId(b.id);
                onSelectHeight(b.midpointCm);
              }}
              className={`group relative w-full text-left rounded-md border overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] ${
                highlighted
                  ? 'border-[#26415E] bg-[#F8FAFC]'
                  : 'border-[#E2E6EC] bg-white hover:border-[#B6C0CD]'
              }`}
            >
              {/* Animated poll fill bar */}
              {showResultBars && (
                <div
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 transition-all duration-300 ease-out ${
                    isMyVote || (viewMode === 'population' && isActiveStage)
                      ? 'bg-[#26415E]/15'
                      : 'bg-[#E9EDF3]'
                  }`}
                  style={{ width: `${primaryWidthPct}%` }}
                />
              )}

              {/* Expected population benchmark tick (in Compare Both mode) */}
              {viewMode === 'compare' && (
                <div
                  aria-hidden="true"
                  title={`${benchmark.name} estimate: ${popPct.toFixed(1)}%`}
                  className="absolute inset-y-0 w-[2px] bg-[#26415E]/45 transition-all duration-300 ease-out"
                  style={{ left: `${popMarkerLeftPct}%` }}
                />
              )}

              {/* Foreground row content */}
              <div className="relative px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      highlighted
                        ? 'border-[#26415E] bg-[#26415E] text-white'
                        : 'border-[#B5BECB] bg-white group-hover:border-[#667080]'
                    }`}
                  >
                    {highlighted && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>

                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                    <span className="font-mono-num text-sm font-medium text-[#171A1F]">
                      {formatBracketLabel(b, unit)}
                    </span>
                    <span className="text-xs text-[#525B68]">
                      {b.descriptor}
                    </span>
                    {isMyVote && (
                      <span className="text-[11px] font-medium text-[#26415E]">
                        · Your vote
                      </span>
                    )}
                    {!isMyVote && isActiveStage && (
                      <span className="text-[11px] text-[#525B68]">
                        · On stage
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right font-mono-num">
                  {viewMode !== 'population' && (
                    <div className="text-xs text-[#525B68] hidden sm:block">
                      {votes} {votes === 1 ? 'vote' : 'votes'}
                    </div>
                  )}

                  {viewMode === 'compare' ? (
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-sm font-semibold text-[#171A1F] w-12">
                        {totalVotes > 0 ? `${votePct.toFixed(0)}%` : '—'}
                      </span>
                      <span className="text-[11px] text-[#525B68] w-16">
                        est. {popPct.toFixed(0)}%
                      </span>
                    </div>
                  ) : viewMode === 'votes' ? (
                    <span className="text-sm font-semibold text-[#171A1F] w-12">
                      {totalVotes > 0 ? `${votePct.toFixed(0)}%` : '0%'}
                    </span>
                  ) : (
                    <span className="text-sm font-semibold text-[#171A1F] w-14">
                      {popPct.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Poll action footer */}
      <div className="mt-5 pt-4 border-t border-[#E7EBF0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isEditing ? (
            <button
              type="button"
              onClick={() => castVote(draftBracketId, false)}
              className="px-4 py-2 text-xs font-medium text-white bg-[#26415E] rounded-md hover:bg-[#1E344C] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E] focus-visible:ring-offset-1"
            >
              {pollState.myVoteId ? 'Update my vote' : 'Cast vote'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 text-xs font-medium text-[#171A1F] bg-[#F0F2F5] rounded-md hover:bg-[#E2E6EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26415E]"
            >
              Change vote
            </button>
          )}

          <button
            type="button"
            onClick={() => castVote(draftBracketId, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#26415E] border border-[#D4DCE6] bg-white rounded-md hover:bg-[#F5F7FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add response</span>
          </button>

          {totalVotes > 0 && (
            <button
              type="button"
              onClick={resetPoll}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#525B68] hover:text-[#171A1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          {statusMessage && (
            <span className="text-xs text-[#26415E] font-medium">
              {statusMessage}
            </span>
          )}
        </div>

        <p className="text-xs text-[#525B68]">
          {viewMode === 'compare' && (
            <span>
              Vertical tick marks {benchmark.name} estimate ·{' '}
            </span>
          )}
          Votes save locally in this browser.
        </p>
      </div>
    </div>
  );
};
