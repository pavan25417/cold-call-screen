import React, { useState } from 'react';
import { X } from 'lucide-react';

export default function StartCallModal({ isOpen, onClose, onStartCall }) {
  const [prospectName, setProspectName] = useState('');
  const [company, setCompany] = useState('');
  const [isStarting, setIsStarting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prospectName.trim() || !company.trim()) {
      alert('Please enter both prospect name and company.');
      return;
    }
    setIsStarting(true);
    try {
      await onStartCall({
        prospect_name: prospectName.trim(),
        company: company.trim()
      });
      onClose();
    } catch (err) {
      alert(`Error starting call: ${err.message}`);
    } finally {
      setIsStarting(false);
    }
  };

  const handlePreFillDemoT095 = () => {
    setProspectName('Mr. Dhanchand');
    setCompany('Dhanchand Chemicals');
  };

  const handlePreFillDemoClinic = () => {
    setProspectName('Dr. Anjali Menon');
    setCompany('Menon Family Clinic');
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-ink-200 w-full max-w-md rounded-md p-6 shadow-[0_20px_60px_rgba(19,36,58,.25)] relative space-y-5 text-ink-900">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-ink-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-ink-900">
              Start a call
            </h3>
            <p className="text-sm text-ink-500 mt-0.5">
              The guide opens at stage 1, Opening.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-ink-400 hover:text-ink-700 transition p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Demo Fast Fill */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-ink-500 block">
            Or fill in an example
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePreFillDemoT095}
              className="p-2.5 rounded-lg bg-ink-50 hover:bg-ink-100 border border-ink-200 text-left transition text-sm"
            >
              <div className="font-bold text-ink-900 flex items-center justify-between">
                <span>Transcript T095</span>
                <span className="text-xs font-semibold text-ink-900 bg-signal-soft px-1.5 py-0.2 rounded">Demo</span>
              </div>
              <p className="text-sm text-ink-900 mt-0.5 font-medium">Mr. Dhanchand</p>
              <p className="text-xs text-ink-500">Dhanchand Chemicals</p>
            </button>

            <button
              type="button"
              onClick={handlePreFillDemoClinic}
              className="p-2.5 rounded-lg bg-ink-50 hover:bg-ink-100 border border-ink-200 text-left transition text-sm"
            >
              <div className="font-bold text-ink-900">Reference clinic</div>
              <p className="text-sm text-ink-900 mt-0.5 font-medium">Dr. Anjali Menon</p>
              <p className="text-xs text-ink-500">Menon Family Clinic</p>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
          <div className="space-y-1">
            <label className="text-sm font-semibold text-ink-700 block">
              Prospect name
            </label>
            <input
              type="text"
              value={prospectName}
              onChange={(e) => setProspectName(e.target.value)}
              placeholder="e.g. Mr. Dhanchand"
              required
              className="w-full bg-white border border-ink-300 focus:border-ink-900 focus:outline-none rounded-lg px-3 py-2 text-base text-ink-900 placeholder-ink-400 font-medium transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-semibold text-ink-700 block">
              Company
            </label>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Dhanchand Chemicals"
              required
              className="w-full bg-white border border-ink-300 focus:border-ink-900 focus:outline-none rounded-lg px-3 py-2 text-base text-ink-900 placeholder-ink-400 font-medium transition"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-ink-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-sm font-semibold text-ink-500 hover:text-ink-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isStarting}
              className="px-4 py-2 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-semibold transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>{isStarting ? 'Opening…' : 'Open call screen'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
