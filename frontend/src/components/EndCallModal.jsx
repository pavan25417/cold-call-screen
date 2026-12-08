import React, { useState } from 'react';
import { X, Check, Loader2 } from 'lucide-react';
import { CALL_OUTCOMES, STAGES } from '../stagesData.js';

export default function EndCallModal({
  isOpen,
  onClose,
  activeCall,
  currentStageNumber,
  currentOutcome,
  currentWords,
  onConfirmClose
}) {
  const [selectedOutcome, setSelectedOutcome] = useState(
    currentStageNumber === 8 || currentStageNumber === 7 ? 'next_step_agreed' : 'follow_up'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [closedResult, setClosedResult] = useState(null);

  React.useEffect(() => {
    if (isOpen) {
      setSelectedOutcome(
        currentStageNumber === 8 || currentStageNumber === 7 ? 'next_step_agreed' : 'follow_up'
      );
      setClosedResult(null);
    }
  }, [isOpen, currentStageNumber]);

  if (!isOpen) return null;

  const getStageName = (num) => {
    const s = STAGES.find((item) => item.stage_number === num);
    return s ? s.name : `Stage ${num}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const result = await onConfirmClose({
        outcome: selectedOutcome,
        final_stage_number: currentStageNumber,
        what_happened: currentOutcome || 'Call concluded',
        prospect_words: currentWords || ''
      });
      setClosedResult(result);
    } catch (err) {
      alert(`Error closing call: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-ink-200 w-full max-w-lg rounded-md p-6 shadow-[0_20px_60px_rgba(19,36,58,.25)] relative space-y-5 text-ink-900">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-ink-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-ink-900">
              {closedResult ? 'Call saved' : 'End the call'}
            </h3>
            <p className="text-sm text-ink-500 mt-0.5">
              {activeCall?.prospect_name}, {activeCall?.company}
            </p>
          </div>
          {!closedResult && (
            <button
              onClick={onClose}
              className="text-ink-400 hover:text-ink-700 transition p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Closed Success State */}
        {closedResult ? (
          <div className="space-y-4 py-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-800">
              <span className="w-5 h-5 rounded-full bg-signal-soft text-ink-900 flex items-center justify-center">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
              <span>
                Ended at stage {closedResult.call?.last_stage || currentStageNumber} ({getStageName(closedResult.call?.last_stage || currentStageNumber)})
              </span>
            </div>

            {/* Generated Summary Display */}
            <div className="bg-ink-50 border border-ink-200 rounded-lg p-3.5 space-y-1">
              <span className="text-xs font-bold text-ink-500 block">
                Summary
              </span>
              <p className="text-base text-ink-900 leading-relaxed font-medium">
                "{closedResult.summary || closedResult.call?.summary}"
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => onClose('view_past')}
                className="flex-1 py-2 px-4 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-semibold transition"
              >
                View in past calls
              </button>
              <button
                onClick={() => onClose('new_call')}
                className="flex-1 py-2 px-4 rounded-lg bg-white hover:bg-ink-50 text-ink-800 text-sm font-semibold border border-ink-300 transition"
              >
                Start new call
              </button>
            </div>
          </div>
        ) : (
          /* Form to select outcome */
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Stage Info */}
            <div className="flex items-center justify-between text-sm py-1.5 px-3 bg-ink-50 border border-ink-200 rounded-lg font-medium text-ink-600">
              <span>Ended at</span>
              <span className="font-bold text-ink-900">
                {currentStageNumber}. {getStageName(currentStageNumber)}
              </span>
            </div>

            {/* Outcome Selection */}
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-ink-700">
                Outcome
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-0.5">
                {CALL_OUTCOMES.map((outcome) => {
                  const isSelected = selectedOutcome === outcome.value;
                  return (
                    <button
                      key={outcome.value}
                      type="button"
                      onClick={() => setSelectedOutcome(outcome.value)}
                      className={`p-2.5 rounded-lg text-left border transition text-sm flex flex-col justify-between ${
                        isSelected
                          ? 'bg-ink-900 text-white border-ink-900 font-semibold'
                          : 'bg-white hover:bg-ink-50 border-ink-200 text-ink-800'
                      }`}
                    >
                      <span className="font-semibold truncate">{outcome.label}</span>
                      <span className={`text-xs line-clamp-1 mt-0.5 font-normal ${
                        isSelected ? 'text-ink-300' : 'text-ink-500'
                      }`}>
                        {outcome.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quiet summary notice */}
            <p className="text-xs text-ink-500 leading-normal">
              Saving writes a one-line summary from your stage 5 notes into the call log.
            </p>

            {/* Submit Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-ink-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-sm font-semibold text-ink-500 hover:text-ink-800 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedOutcome}
                className="px-4 py-2 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-semibold transition flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>End call and save</span>
                )}
              </button>
            </div>

          </form>
        )}

      </div>
    </div>
  );
}
