import React from 'react';

export default function Header({
  activeCall,
  callDuration,
  activeTab,
  setActiveTab,
  backendHealth,
  onStartNewCall,
  callsCount
}) {
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const tab = (name, label, extra = null) => (
    <button
      onClick={() => setActiveTab(name)}
      aria-current={activeTab === name ? 'page' : undefined}
      className={`h-14 px-1 border-b-[3px] text-base flex items-center gap-1.5 ${
        activeTab === name
          ? 'border-ink-900 text-ink-900 font-semibold'
          : 'border-transparent text-ink-500 hover:text-ink-900'
      }`}
    >
      {label}
      {extra}
    </button>
  );

  return (
    <header className="bg-ink-900 text-white sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-bold text-lg">Meridian call guide</span>
          {activeCall && (
            <span className="hidden sm:inline text-base text-ink-300 truncate">
              On a call with <span className="text-white font-medium">{activeCall.prospect_name}</span>, {activeCall.company}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {activeCall && (
            <span className="text-lg font-semibold tabular-nums text-signal" aria-label="Call length">
              {formatDuration(callDuration)}
            </span>
          )}
          {!activeCall && (
            <button
              onClick={onStartNewCall}
              className="px-4 py-1.5 bg-signal hover:bg-[#e8b43a] text-ink-900 text-base font-semibold rounded-md"
            >
              New call
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border-b border-ink-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex gap-6 text-ink-900">
          {tab('live', 'Live call')}
          {tab('past', 'Past calls', typeof callsCount === 'number' && callsCount > 0 && (
            <span className="text-sm text-ink-500">({callsCount})</span>
          ))}
        </div>
      </div>
    </header>
  );
}
