import React, { useState, useMemo } from 'react';
import { STAGES } from '../stagesData.js';
import { ChevronDown, ChevronRight, Calendar, Clock, Search, X, Filter } from 'lucide-react';

export default function PastCallsScreen({ calls, onRefresh, isLoading, onViewCallDetails }) {
  const [expandedCallId, setExpandedCallId] = useState(null);
  const [callDetailsMap, setCallDetailsMap] = useState({});

  // Filter and Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');

  const getStageName = (stageNumber) => {
    const stage = STAGES.find((s) => s.stage_number === stageNumber);
    return stage ? stage.name : `Stage ${stageNumber}`;
  };

  const getStageBadgeStyle = (stageNumber) => {
    if (stageNumber >= 7) {
      return 'bg-signal-soft text-ink-900 border-signal font-bold';
    }
    if (stageNumber >= 4) {
      return 'bg-ink-100 text-ink-800 border-ink-200 font-semibold';
    }
    return 'bg-signal-soft text-ink-900 border-signal font-semibold';
  };

  const formatDateHeader = (dateObj) => {
    const now = new Date();
    const isToday = dateObj.toDateString() === now.toDateString();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = dateObj.toDateString() === yesterday.toDateString();

    const formattedDate = dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    if (isToday) return `Today, ${formattedDate}`;
    if (isYesterday) return `Yesterday, ${formattedDate}`;
    return formattedDate;
  };

  const formatCallTime = (isoString) => {
    if (!isoString) return 'Just now';
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Extract unique dates for the date filter dropdown
  const availableDates = useMemo(() => {
    if (!calls || calls.length === 0) return [];
    const map = new Map();
    calls.forEach((c) => {
      const d = c.started_at ? new Date(c.started_at) : new Date(c.created_at || Date.now());
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, { key, dateObj: d });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.dateObj - a.dateObj);
  }, [calls]);

  // Filtered calls
  const filteredCalls = useMemo(() => {
    if (!calls) return [];
    return calls.filter((call) => {
      // Date filter
      if (dateFilter !== 'all') {
        const d = call.started_at ? new Date(call.started_at) : new Date(call.created_at || Date.now());
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (key !== dateFilter) return false;
      }

      // Stage filter
      if (stageFilter !== 'all') {
        const stg = call.last_stage || 1;
        if (String(stg) !== String(stageFilter)) return false;
      }

      // Search query (search name, company, summary, outcome)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = call.prospect_name?.toLowerCase().includes(q);
        const matchCompany = call.company?.toLowerCase().includes(q);
        const matchSummary = call.summary?.toLowerCase().includes(q);
        const matchOutcome = call.outcome?.toLowerCase().includes(q);
        if (!matchName && !matchCompany && !matchSummary && !matchOutcome) {
          return false;
        }
      }

      return true;
    });
  }, [calls, dateFilter, stageFilter, searchQuery]);

  const isFiltered = searchQuery.trim() !== '' || dateFilter !== 'all' || stageFilter !== 'all';

  // Group filtered calls by date and calculate descending call numbers per day (#N down to #1)
  const groupCallsByDate = (callsList) => {
    if (!callsList || callsList.length === 0) return [];

    const groupsMap = new Map();

    callsList.forEach((call) => {
      const dateObj = call.started_at ? new Date(call.started_at) : new Date(call.created_at || Date.now());
      const dateKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;

      if (!groupsMap.has(dateKey)) {
        groupsMap.set(dateKey, {
          dateKey,
          dateObj,
          calls: []
        });
      }
      groupsMap.get(dateKey).calls.push(call);
    });

    const sortedGroups = Array.from(groupsMap.values()).sort((a, b) => b.dateObj - a.dateObj);

    return sortedGroups.map((group) => {
      const sortedCalls = [...group.calls].sort((a, b) => {
        const timeA = new Date(a.started_at || a.created_at || 0).getTime();
        const timeB = new Date(b.started_at || b.created_at || 0).getTime();
        return timeB - timeA;
      });

      const totalInDay = sortedCalls.length;
      const callsWithDayNumber = sortedCalls.map((call, idx) => ({
        ...call,
        dayNumber: totalInDay - idx, // Descending order: #N, #N-1, ..., #1
        totalInDay
      }));

      return {
        dateKey: group.dateKey,
        dateObj: group.dateObj,
        totalCalls: totalInDay,
        calls: callsWithDayNumber
      };
    });
  };

  const dateGroups = groupCallsByDate(filteredCalls);

  const toggleExpand = async (callId) => {
    if (expandedCallId === callId) {
      setExpandedCallId(null);
      return;
    }
    setExpandedCallId(callId);
    if (!callDetailsMap[callId] && onViewCallDetails) {
      try {
        const full = await onViewCallDetails(callId);
        setCallDetailsMap((prev) => ({ ...prev, [callId]: full }));
      } catch (err) {
        console.error('Failed to load call detail:', err);
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6 text-ink-900">
      
      {/* Header */}
      <div className="flex items-baseline justify-between border-b border-ink-200 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-ink-900">
            Past calls
          </h2>
          <p className="text-sm text-ink-500 mt-0.5">
            Every logged call with how far it got, the outcome and a one-line summary.
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="text-sm text-ink-500 hover:text-ink-900 font-medium transition"
        >
          {isLoading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* Simple, Clean Filter & Search Bar */}
      <div className="bg-ink-50 border border-ink-200 p-2.5 rounded-md flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-sm">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -tranink-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, company or summary"
            className="w-full bg-white border border-ink-200 focus:border-ink-900 focus:outline-none rounded-lg pl-8 pr-7 py-1.5 text-sm text-ink-900 placeholder-ink-400 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -tranink-y-1/2 text-ink-400 hover:text-ink-600 p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Date Filter */}
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="bg-white border border-ink-200 focus:border-ink-900 focus:outline-none rounded-lg px-2.5 py-1.5 text-sm text-ink-700 font-medium cursor-pointer"
        >
          <option value="all">All dates ({calls?.length || 0})</option>
          {availableDates.map((d) => (
            <option key={d.key} value={d.key}>
              {formatDateHeader(d.dateObj)}
            </option>
          ))}
        </select>

        {/* Stage Filter */}
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="bg-white border border-ink-200 focus:border-ink-900 focus:outline-none rounded-lg px-2.5 py-1.5 text-sm text-ink-700 font-medium cursor-pointer"
        >
          <option value="all">All stages</option>
          {STAGES.map((s) => (
            <option key={s.stage_number} value={s.stage_number}>
              Stage {s.stage_number}: {s.name}
            </option>
          ))}
        </select>

        {/* Clear Filters Button */}
        {isFiltered && (
          <button
            onClick={() => {
              setSearchQuery('');
              setDateFilter('all');
              setStageFilter('all');
            }}
            className="text-sm font-semibold text-ink-500 hover:text-ink-900 px-2 py-1 transition whitespace-nowrap"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Filter Stats Notice */}
      {isFiltered && (
        <div className="flex items-center justify-between text-sm text-ink-500 px-1">
          <span>Showing {filteredCalls.length} matching {filteredCalls.length === 1 ? 'call' : 'calls'}</span>
          <button
            onClick={() => {
              setSearchQuery('');
              setDateFilter('all');
              setStageFilter('all');
            }}
            className="text-ink-400 hover:text-ink-700 underline text-xs"
          >
            Reset view
          </button>
        </div>
      )}

      {/* Empty State */}
      {(!calls || calls.length === 0) ? (
        <div className="py-16 text-center text-sm text-ink-400 border border-dashed border-ink-200 rounded-md">
          No calls logged yet. End a call and it appears here with its summary.
        </div>
      ) : filteredCalls.length === 0 ? (
        <div className="py-12 text-center text-sm text-ink-500 border border-dashed border-ink-200 rounded-md space-y-2">
          <p>No calls match. Try a shorter search or clear the filters.</p>
          <button
            onClick={() => {
              setSearchQuery('');
              setDateFilter('all');
              setStageFilter('all');
            }}
            className="text-sm font-semibold text-ink-900 underline"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        /* Date-wise Groups with Divisions */
        <div className="space-y-8">
          {dateGroups.map((group) => (
            <div key={group.dateKey} className="space-y-3">
              
              {/* Date-wise Division Header */}
              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                  <Calendar className="w-3.5 h-3.5 text-ink-500" />
                  <span>{formatDateHeader(group.dateObj)}</span>
                </div>
                <div className="h-px bg-ink-200 flex-1" />
                <span className="text-xs font-semibold text-ink-400">
                  {group.totalCalls} {group.totalCalls === 1 ? 'call' : 'calls'}
                </span>
              </div>

              {/* Calls within this Date (Numbered in Descending Order) */}
              <div className="space-y-2.5">
                {group.calls.map((call) => {
                  const isExpanded = expandedCallId === call.id;
                  const fullCall = callDetailsMap[call.id];
                  const stageNum = call.last_stage || 1;
                  const stageName = getStageName(stageNum);

                  return (
                    <div
                      key={call.id}
                      onClick={() => toggleExpand(call.id)}
                      className="bg-white border border-ink-200 hover:border-ink-300 rounded-md p-4 transition cursor-pointer  space-y-2"
                    >
                      {/* Top Row: Call Number in Descending Order + Prospect/Company + Stage Highlight */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Descending Call Number relative to the day */}
                          <span 
                            title={`Call #${call.dayNumber} of ${call.totalInDay} on this date`}
                            className="font-mono text-sm font-bold text-ink-700 bg-ink-100 border border-ink-200 px-2 py-0.5 rounded shrink-0"
                          >
                            #{call.dayNumber}
                          </span>

                          <h3 className="text-base font-bold text-ink-900 truncate">
                            {call.prospect_name}
                            <span className="text-ink-500 font-normal ml-1.5 text-sm">
                              {call.company}
                            </span>
                          </h3>
                        </div>

                        {/* Highlighted Stage Pill */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs px-2.5 py-0.5 rounded-full border ${getStageBadgeStyle(stageNum)}`}>
                            Stage {stageNum}: {stageName}
                          </span>
                        </div>
                      </div>

                      {/* Middle Row: One-Line Summary */}
                      <p className="text-sm text-ink-800 leading-relaxed font-normal">
                        {call.summary || 'Call concluded and logged.'}
                      </p>

                      {/* Bottom Row: Date/Time Highlight + Outcome */}
                      <div className="flex items-center justify-between text-xs text-ink-500 pt-1 border-t border-ink-100">
                        <div className="flex items-center gap-2 font-medium">
                          {/* Highlighted Time */}
                          <span className="flex items-center gap-1 text-ink-700 font-semibold bg-ink-50 border border-ink-200 px-1.5 py-0.5 rounded">
                            <Clock className="w-3 h-3 text-ink-400" />
                            <span>{formatCallTime(call.started_at)}</span>
                          </span>

                          {call.outcome && (
                            <>
                              <span className="capitalize font-medium text-ink-600">
                                {call.outcome.replace(/_/g, ' ')}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1 text-xs text-ink-400 hover:text-ink-700">
                          <span>{isExpanded ? 'Hide stages' : 'Show stages'}</span>
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3" />
                          ) : (
                            <ChevronRight className="w-3 h-3" />
                          )}
                        </div>
                      </div>

                      {/* Expandable Stage Audit Breakdown */}
                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-ink-100 space-y-2 text-sm text-ink-600">
                          <div className="font-semibold text-ink-800 text-xs">
                            Stage by stage
                          </div>
                          {fullCall?.stages && fullCall.stages.length > 0 ? (
                            <div className="space-y-2 pl-2 border-l-2 border-ink-200">
                              {fullCall.stages.map((stg) => (
                                <div key={stg.stage_number} className="space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-ink-900 text-sm">
                                      Stage {stg.stage_number} ({getStageName(stg.stage_number)}):
                                    </span>
                                    <span className="text-ink-600 font-medium text-sm">
                                      {stg.what_happened}
                                    </span>
                                  </div>
                                  {stg.prospect_words && (
                                    <p className="italic text-ink-700 pl-3 border-l border-ink-200 text-sm">
                                      “{stg.prospect_words}”
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="italic text-ink-400 text-sm py-1">Loading stages…</div>
                          )}
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>

            </div>
          ))}
        </div>
      )}

    </div>
  );
}
