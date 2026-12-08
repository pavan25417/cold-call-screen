import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header.jsx';
import StageNav from './components/StageNav.jsx';
import LiveCallScreen from './components/LiveCallScreen.jsx';
import PastCallsScreen from './components/PastCallsScreen.jsx';
import StartCallModal from './components/StartCallModal.jsx';
import EndCallModal from './components/EndCallModal.jsx';
import { STAGES } from './stagesData.js';
import { api } from './api.js';
import { PhoneCall, Play, Sparkles, AlertCircle } from 'lucide-react';

export default function App() {
  const [stages, setStages] = useState(STAGES);
  const [activeTab, setActiveTab] = useState('live');
  const [activeCall, setActiveCall] = useState(null);
  const [currentStageNumber, setCurrentStageNumber] = useState(1);
  const [completedStages, setCompletedStages] = useState({});
  const [callDuration, setCallDuration] = useState(0);

  const [callsList, setCallsList] = useState([]);
  const [isLoadingCalls, setIsLoadingCalls] = useState(false);
  const [backendHealth, setBackendHealth] = useState({ status: 'ok' });
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);

  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const [endCallPreData, setEndCallPreData] = useState(null);

  const timerRef = useRef(null);

  // Poll backend health and fetch calls on mount
  useEffect(() => {
    checkHealth();
    loadCalls();

    const healthInterval = setInterval(checkHealth, 30000);
    return () => clearInterval(healthInterval);
  }, []);

  // Timer logic for active call
  useEffect(() => {
    if (activeCall) {
      setCallDuration(0);
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeCall?.id]);

  const checkHealth = async () => {
    const health = await api.checkHealth();
    setBackendHealth(health);
  };

  const loadCalls = async () => {
    setIsLoadingCalls(true);
    try {
      const data = await api.fetchCalls();
      setCallsList(data);
      if (Array.isArray(data)) {
        setBackendHealth((prev) => ({ ...prev, status: 'ok' }));
      }
    } catch (err) {
      console.warn('Failed to load calls list from backend:', err);
    } finally {
      setIsLoadingCalls(false);
    }
  };

  const handleStartCall = async ({ prospect_name, company }) => {
    try {
      const newCall = await api.startCall({ prospect_name, company });
      setActiveCall(newCall);
      setCurrentStageNumber(1);
      setCompletedStages({});
      setActiveTab('live');
    } catch (err) {
      console.error('Failed to start call via API, running local session:', err);
      // Fallback local session if backend offline
      const localCall = {
        id: 'local-' + Date.now(),
        prospect_name,
        company,
        started_at: new Date().toISOString(),
        last_stage: 1
      };
      setActiveCall(localCall);
      setCurrentStageNumber(1);
      setCompletedStages({});
      setActiveTab('live');
    }
  };

  const handleSaveAndNext = ({ stage_number, what_happened, prospect_words }) => {
    // 1. Instant optimistic state update (0ms lag!)
    const updated = {
      ...completedStages,
      [stage_number]: { what_happened, prospect_words }
    };
    setCompletedStages(updated);

    // 2. Advance stage or complete call immediately
    if (stage_number < stages.length) {
      setCurrentStageNumber(stage_number + 1);
    } else {
      setEndCallPreData({
        currentStageNumber: stage_number,
        currentOutcome: what_happened,
        currentWords: prospect_words
      });
      setIsEndModalOpen(true);
    }

    // 3. Persist to backend in background without blocking UI
    if (activeCall?.id && !activeCall.id.startsWith('local-')) {
      api.saveStageResult(activeCall.id, {
        stage_number,
        what_happened,
        prospect_words
      }).catch((err) => {
        console.warn('Could not persist stage to backend in background:', err);
      });
    }
  };

  const handlePrevStage = () => {
    if (currentStageNumber > 1) {
      setCurrentStageNumber(currentStageNumber - 1);
    }
  };

  const handleOpenEndCall = (data) => {
    setEndCallPreData(data);
    setIsEndModalOpen(true);
  };

  const handleConfirmClose = async (payload) => {
    let result = null;
    if (activeCall?.id && !activeCall.id.startsWith('local-')) {
      result = await api.closeCall(activeCall.id, payload);
    } else {
      // Local fallback closure
      result = {
        message: 'Call closed locally',
        call: {
          ...activeCall,
          outcome: payload.outcome,
          last_stage: payload.final_stage_number,
          ended_at: new Date().toISOString()
        },
        summary: `${activeCall?.prospect_name} at ${activeCall?.company} reached stage ${payload.final_stage_number}; outcome: ${payload.outcome}.`
      };
    }
    await loadCalls();
    return result;
  };

  const handleCloseModalDismiss = (action) => {
    setIsEndModalOpen(false);
    setEndCallPreData(null);
    setActiveCall(null);
    setCompletedStages({});
    if (action === 'view_past') {
      setActiveTab('past');
    } else if (action === 'new_call') {
      setIsStartModalOpen(true);
    }
  };

  const handleViewCallDetails = async (callId) => {
    return await api.fetchCallDetails(callId);
  };

  const currentStage = stages.find((s) => s.stage_number === currentStageNumber);
  const currentSavedStageData = completedStages[currentStageNumber];

  return (
    <div className="min-h-screen bg-white text-ink-900 flex flex-col font-sans">
      
      {/* Top Header */}
      <Header
        activeCall={activeCall}
        callDuration={callDuration}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendHealth={backendHealth}
        onWakeBackend={checkHealth}
        onStartNewCall={() => setIsStartModalOpen(true)}
        callsCount={callsList.length}
      />

      {/* Render Alert when sleeping (Free Tier UX) */}
      {backendHealth?.status === 'down' && !isBannerDismissed && (
        <div className="bg-signal-soft border-b border-signal px-4 py-2 text-sm text-ink-900 flex items-center justify-between">
          <div className="max-w-4xl mx-auto w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-ink-700 shrink-0" />
              <span className="font-medium">
                Connecting to the server. The first request after a quiet spell can take up to a minute; you can start a call meanwhile.
              </span>
            </div>
            <button
              onClick={() => setIsBannerDismissed(true)}
              className="text-ink-900 hover:text-black px-1.5 py-0.5 rounded text-xs font-bold"
              title="Dismiss notice"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Stage Stepper (When on Live Tab and on active call) */}
      {activeTab === 'live' && activeCall && (
        <StageNav
          stages={stages}
          currentStageNumber={currentStageNumber}
          completedStages={completedStages}
          onSelectStage={(num) => setCurrentStageNumber(num)}
        />
      )}

      {/* Body Content */}
      <main className="flex-1 pb-16">
        {activeTab === 'live' ? (
          activeCall ? (
            <LiveCallScreen
              activeCall={activeCall}
              currentStage={currentStage}
              stages={stages}
              savedStageData={currentSavedStageData}
              onSaveAndNext={handleSaveAndNext}
              onPrevStage={handlePrevStage}
              onEndCall={handleOpenEndCall}
            />
          ) : (
            /* No call yet */
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
              <h1 className="text-4xl font-bold text-ink-900 max-w-[18ch] leading-tight">
                Keep this open while you make the call.
              </h1>
              <p className="text-lg text-ink-700 mt-4 max-w-[60ch] leading-relaxed">
                It takes you through the eight stages of a cold call, shows what prospects usually say at each one,
                and lets you log what happened with a tap. The prompts come from 100 real calls.
              </p>
              <ol className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-base text-ink-600">
                {stages.map((s) => (
                  <li key={s.stage_number}><span className="text-ink-400 mr-1.5">{s.stage_number}</span>{s.name}</li>
                ))}
              </ol>
              <div className="mt-10 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setIsStartModalOpen(true)}
                  className="px-6 py-3 bg-ink-900 hover:bg-ink-800 text-white text-base font-semibold rounded-md"
                >
                  Start a call
                </button>
                <button
                  onClick={() => handleStartCall({ prospect_name: 'Mr. Dhanchand', company: 'Dhanchand Chemicals' })}
                  className="px-6 py-3 bg-white hover:bg-ink-50 text-ink-900 text-base font-semibold rounded-md border-2 border-ink-200"
                >
                  Try a demo call
                </button>
              </div>
              <p className="text-sm text-ink-500 mt-3">
                The demo replays call T095 with Mr. Dhanchand, prefilled stage by stage.
              </p>
            </div>
          )
        ) : (
          /* Past Calls Screen */
          <PastCallsScreen
            calls={callsList}
            onRefresh={loadCalls}
            isLoading={isLoadingCalls}
            onViewCallDetails={handleViewCallDetails}
          />
        )}
      </main>

      {/* Start Call Modal */}
      <StartCallModal
        isOpen={isStartModalOpen}
        onClose={() => setIsStartModalOpen(false)}
        onStartCall={handleStartCall}
      />

      {/* End Call Modal */}
      <EndCallModal
        isOpen={isEndModalOpen}
        onClose={handleCloseModalDismiss}
        activeCall={activeCall}
        currentStageNumber={endCallPreData?.currentStageNumber || currentStageNumber}
        currentOutcome={endCallPreData?.currentOutcome}
        currentWords={endCallPreData?.currentWords}
        onConfirmClose={handleConfirmClose}
      />

    </div>
  );
}
