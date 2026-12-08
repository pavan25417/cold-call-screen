import React from 'react';

// The call as a path of eight named stages. Finished stages show what happened,
// the current one is marked in signal yellow, and any stage can be revisited.
export default function StageNav({ stages, currentStageNumber, completedStages, onSelectStage }) {
  return (
    <nav aria-label="Call stages" className="w-full bg-ink-50 border-b border-ink-200">
      <ol className="max-w-5xl mx-auto px-4 sm:px-6 flex overflow-x-auto">
        {stages.map((stage) => {
          const isCurrent = stage.stage_number === currentStageNumber;
          const done = completedStages[stage.stage_number];

          return (
            <li key={stage.stage_number} className="flex-1 min-w-[112px]">
              <button
                type="button"
                onClick={() => onSelectStage(stage.stage_number)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`w-full text-left px-2 pt-3 pb-2.5 border-b-4 ${
                  isCurrent
                    ? 'border-signal bg-white'
                    : done
                    ? 'border-ink-900 hover:bg-white'
                    : 'border-transparent hover:bg-white'
                }`}
              >
                <span className="block text-xs text-ink-500">{stage.stage_number}</span>
                <span className={`block text-sm leading-tight ${
                  isCurrent ? 'font-bold text-ink-900' : done ? 'font-semibold text-ink-900' : 'text-ink-500'
                }`}>
                  {stage.name}
                </span>
                <span className="block text-xs text-ink-500 truncate mt-0.5 h-4">
                  {done ? done.what_happened : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
