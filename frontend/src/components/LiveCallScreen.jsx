import React, { useState, useEffect, useRef } from 'react';
import { DEMO_T095_SCRIPT } from '../stagesData.js';
import { Mic, MicOff, AlertCircle, Volume2, Sparkles } from 'lucide-react';

export default function LiveCallScreen({
  activeCall,
  currentStage,
  stages,
  savedStageData,
  onSaveAndNext,
  onPrevStage,
  onEndCall
}) {
  const [selectedOutcome, setSelectedOutcome] = useState('');
  const [prospectWords, setProspectWords] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0); // 0-100 real-time mic volume
  const [voiceError, setVoiceError] = useState(null);

  const isListeningRef = useRef(false);
  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const animFrameRef = useRef(null);
  const textareaRef = useRef(null);

  const stageNum = currentStage?.stage_number || 1;
  const isDemoCall = Boolean(
    activeCall?.prospect_name?.toLowerCase().includes('dhanchand') || activeCall?.isDemo
  );

  // Sync stage data when current stage changes
  useEffect(() => {
    if (!currentStage) return;

    if (savedStageData) {
      setSelectedOutcome(savedStageData.what_happened || currentStage.what_happened_options[0]);
      setProspectWords(savedStageData.prospect_words || '');
    } else if (isDemoCall && DEMO_T095_SCRIPT[stageNum]) {
      setSelectedOutcome(DEMO_T095_SCRIPT[stageNum].what_happened);
      setProspectWords(DEMO_T095_SCRIPT[stageNum].prospect_words);
    } else {
      const defaultOpt = currentStage.what_happened_options[0] || '';
      setSelectedOutcome(defaultOpt);
      const defaultRelText = currentStage.relative_texts?.[defaultOpt] || '';
      setProspectWords(defaultRelText);
    }

    // Stop listening when switching stages
    stopListening();
    setVoiceError(null);
  }, [currentStage?.stage_number, savedStageData, isDemoCall]);

  // Clean up all audio/recognition resources on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // If typing in textarea, allow cmd/ctrl+enter to advance
      if (document.activeElement === textareaRef.current) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          handleNext();
        }
        return;
      }

      // Spacebar toggles microphone transcription
      if (e.code === 'Space') {
        e.preventDefault();
        toggleVoice();
        return;
      }

      // 1-4 hotkeys for the 4 outcomes
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (currentStage?.what_happened_options[idx]) {
          handleSelectOutcome(currentStage.what_happened_options[idx]);
        }
        return;
      }

      // Enter advances to next stage
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
        return;
      }

      // Left arrow goes back
      if (e.key === 'ArrowLeft' && stageNum > 1) {
        e.preventDefault();
        onPrevStage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedOutcome, prospectWords, isListening, currentStage, stageNum]);

  if (!currentStage) return null;

  const nextStage = stages.find((s) => s.stage_number === stageNum + 1);

  // Tapping an outcome selects it AND sets the relative text in the text box
  const handleSelectOutcome = (option) => {
    setSelectedOutcome(option);
    const relText = currentStage.relative_texts?.[option];
    if (relText) {
      setProspectWords(relText);
    }
  };

  // Stop listening and tear down audio stream
  const stopListening = () => {
    isListeningRef.current = false;
    setIsListening(false);
    setAudioLevel(0);

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }

    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      } catch (e) {}
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch (e) {}
      audioContextRef.current = null;
    }
  };

  // Start listening with live volume meter and speech recognition
  const startListening = async () => {
    // 1. Clear text box immediately as requested by user
    setProspectWords('');
    setVoiceError(null);

    // 2. Request mic access to wake hardware & drive live sound bars
    let stream = null;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          const audioCtx = new AudioContextClass();
          audioContextRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const updateMeter = () => {
            if (!isListeningRef.current) return;
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            animFrameRef.current = requestAnimationFrame(updateMeter);
          };
          updateMeter();
        }
      }
    } catch (err) {
      console.warn('Microphone permission check warning:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setVoiceError('Microphone permission denied. Click the lock/tune icon near your browser address bar to allow mic access.');
        return;
      }
    }

    // 3. Initialize SpeechRecognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Speech recognition is not supported in this browser. Please use Google Chrome, Safari, or Microsoft Edge.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      // Use device or Indian English
      recognition.lang = navigator.language || 'en-IN';

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        let fullTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          fullTranscript += event.results[i][0].transcript;
        }
        if (fullTranscript.trim()) {
          setProspectWords(fullTranscript.trim());
        }
      };

      recognition.onerror = (event) => {
        console.warn('SpeechRecognition event error:', event.error);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone permission blocked. Please allow microphone in browser settings.');
          stopListening();
        } else if (event.error === 'network') {
          setVoiceError('Speech recognition network error. (Note: Brave browser blocks Google Speech by default; enable it in brave://settings/privacy or use Chrome).');
        } else if (event.error === 'no-speech') {
          // Normal pause, keep listening
        }
      };

      recognition.onend = () => {
        // Auto-restart if user still wants to listen (Chrome closes on brief silence)
        if (isListeningRef.current) {
          try {
            recognition.start();
          } catch (e) {
            // Already started or busy
          }
        } else {
          stopListening();
        }
      };

      recognitionRef.current = recognition;
      isListeningRef.current = true;
      setIsListening(true);
      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setVoiceError('Could not start recognition: ' + err.message);
      stopListening();
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleNext = () => {
    const outcomeToSave = selectedOutcome || currentStage.what_happened_options[0] || 'Completed';
    onSaveAndNext({
      stage_number: stageNum,
      what_happened: outcomeToSave,
      prospect_words: prospectWords
    });
  };

  const handleQuoteClick = (quoteText) => {
    const clean = quoteText.replace(/^["'“]|["'”]$/g, '');
    setProspectWords(clean);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8 text-ink-900">
      <p className="sm:hidden text-base text-ink-600 -mb-4">
        <span className="font-semibold text-ink-900">{activeCall.prospect_name}</span>, {activeCall.company}
      </p>

      {/* Stage Number & Title */}
      <div className="space-y-1">
        <div className="text-base text-ink-500">
          Stage {stageNum} of {stages.length}
        </div>
        <h3 className="text-3xl font-bold text-ink-900">
          {currentStage.name}
        </h3>
        <p className="text-lg text-ink-700 leading-relaxed pt-1 max-w-[62ch]">
          {currentStage.purpose}
        </p>
      </div>

      {/* They may say (Clickable Quotes) */}
      <div className="space-y-2">
        <div className="text-lg font-semibold text-ink-900">
          They may say
        </div>
        <div className="space-y-1.5">
          {currentStage.they_may_say.map((quote, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleQuoteClick(quote)}
              className="block w-full text-left text-lg text-ink-700 hover:text-ink-900 hover:bg-ink-50 border-l-4 border-ink-200 hover:border-ink-900 pl-3 py-1"
            >
              “{quote.replace(/^["'“]|["'”]$/g, '')}”
            </button>
          ))}
        </div>
      </div>

      {/* What happened (4 Options with Relative Quick Text) */}
      <div className="space-y-2">
        <div className="text-lg font-semibold text-ink-900 flex items-baseline justify-between">
          <span>What happened</span>
          <span className="text-sm text-ink-500 font-normal">Press 1 to 4, or tap</span>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {currentStage.what_happened_options.map((option, idx) => {
            const isSelected = selectedOutcome === option;
            const relText = currentStage.relative_texts?.[option];

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectOutcome(option)}
                aria-pressed={isSelected}
                className={`p-3 rounded-md text-left border-2 flex flex-col ${
                  isSelected
                    ? 'bg-signal-soft border-ink-900 text-ink-900'
                    : 'bg-white text-ink-800 border-ink-200 hover:border-ink-400'
                }`}
              >
                <span className="font-semibold text-base flex gap-2">
                  <kbd className={`font-sans text-sm w-6 h-6 shrink-0 rounded flex items-center justify-center ${
                    isSelected ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600'
                  }`}>{idx + 1}</kbd>
                  {option}
                </span>
                {relText && (
                  <span className="text-sm text-ink-600 mt-1 line-clamp-2 pl-8">“{relText}”</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Their words (with Voice Transcription & Audio Wave) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-base">
          <label htmlFor="their-words" className="text-lg font-semibold text-ink-900 flex items-center gap-1.5">
            <span>Their words</span>
            {stageNum === 5 && (
              <span className="text-xs text-ink-500 font-normal">
                (verbatim notes)
              </span>
            )}
          </label>

          {/* Voice Toggle Button with Live Sound Visualizer */}
          <div className="flex items-center gap-2">
            {isListening && (
              /* Real-time Voice Decibel Waveform */
              <div 
                className="flex items-center gap-0.5 h-5 px-2 bg-red-50 border border-red-200 rounded-md"
                title={`Mic input active: volume ${audioLevel}%`}
              >
                <div 
                  className="w-1 bg-red-500 rounded-full transition-all duration-75" 
                  style={{ height: `${Math.max(4, Math.round((audioLevel / 100) * 16))}px` }} 
                />
                <div 
                  className="w-1 bg-red-600 rounded-full transition-all duration-75" 
                  style={{ height: `${Math.max(6, Math.round((audioLevel / 100) * 20))}px` }} 
                />
                <div 
                  className="w-1 bg-red-500 rounded-full transition-all duration-75" 
                  style={{ height: `${Math.max(4, Math.round((audioLevel / 100) * 14))}px` }} 
                />
              </div>
            )}

            <button
              type="button"
              onClick={toggleVoice}
              className={`text-sm px-2.5 py-1 rounded-md transition flex items-center gap-1.5 font-medium border ${
                isListening
                  ? 'bg-red-600 border-red-600 text-white font-semibold shadow-xs'
                  : 'bg-white border-ink-200 text-ink-700 hover:text-ink-900 hover:border-ink-300'
              }`}
              title="Click or press Spacebar to toggle microphone transcription"
            >
              {isListening ? (
                <>
                  <MicOff className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="text-sm">Stop (Space)</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-ink-500" />
                  <span className="text-sm">Transcribe (Space)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Transcribing State Notice */}
        {isListening && (
          <div className="text-xs text-red-700 font-medium flex items-center justify-between bg-red-50/60 border border-red-200/80 px-2.5 py-1 rounded-md">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
              <span>Listening to customer... Speak into your microphone.</span>
            </span>
            <span className="text-xs text-ink-500">
              {audioLevel > 5 ? 'Mic audio detected' : 'Waiting for voice...'}
            </span>
          </div>
        )}

        {/* Error notice if microphone blocked */}
        {voiceError && (
          <div className="text-xs text-ink-900 bg-signal-soft border border-signal p-2.5 rounded-lg space-y-1">
            <div className="flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ink-700" />
              <span className="font-medium">{voiceError}</span>
            </div>
            <p className="text-xs text-ink-500 pl-5">
              Tip: You can also click any quote in "They may say" or "Quick fill" below to populate instantly.
            </p>
          </div>
        )}

        <textarea
          id="their-words"
          ref={textareaRef}
          value={prospectWords}
          onChange={(e) => setProspectWords(e.target.value)}
          placeholder={
            isListening
              ? "Listening... spoken words will appear here"
              : currentStage.placeholder || "What they said, in their words"
          }
          rows={3}
          className={`w-full bg-white border-2 rounded-md px-3 py-2 text-lg text-ink-900 placeholder-ink-400 focus:outline-none transition font-sans ${
            isListening
              ? 'border-red-400 ring-1 ring-red-400 bg-red-50/10'
              : 'border-ink-300 focus:border-ink-900'
          }`}
        />

      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-ink-200">
        <div>
          {stageNum > 1 && (
            <button
              onClick={onPrevStage}
              className="text-sm text-ink-500 hover:text-ink-800 font-medium transition"
            >
              Back to {stages.find((x) => x.stage_number === stageNum - 1)?.name}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onEndCall({ currentStageNumber: stageNum, currentOutcome: selectedOutcome, currentWords: prospectWords })}
            className="px-4 py-3 text-base font-semibold text-red-700 hover:bg-red-50 rounded-md"
          >
            End call
          </button>

          <button
            onClick={handleNext}
            className="px-6 py-3 bg-ink-900 hover:bg-ink-800 text-white text-base font-semibold rounded-md"
          >
            {stageNum === 8 ? (
              'Complete call'
            ) : (
              <span>Next: {nextStage?.name || `Stage ${stageNum + 1}`}</span>
            )}
          </button>
        </div>
      </div>

    </div>
  );
}
