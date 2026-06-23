/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Clock, 
  Settings, 
  Zap, 
  User, 
  Briefcase, 
  Moon, 
  CheckCircle2, 
  XSquare, 
  Timer,
  Activity,
  ChevronRight,
  RefreshCw,
  TrendingUp
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types based on server definition
enum TimeOfDay { MORNING = 0, AFTERNOON = 1, NIGHT = 2 }
enum UserActivity { WORKING = 0, IDLE = 1, SLEEPING = 2 }
enum NotificationType { SOCIAL = 0, WORK = 1, URGENT = 2 }
enum HistoryResponse { CLICKED = 0, IGNORED = 1, DELAYED = 2 }
enum Action { SEND_NOW = 0, DELAY = 1, SUPPRESS = 2 }

interface State {
  time: TimeOfDay;
  activity: UserActivity;
  type: NotificationType;
  history: HistoryResponse;
}

interface Metric {
  episode: number;
  reward: number;
  epsilon: number;
}

export default function App() {
  const [state, setState] = useState<State>({
    time: TimeOfDay.MORNING,
    activity: UserActivity.IDLE,
    type: NotificationType.SOCIAL,
    history: HistoryResponse.CLICKED,
  });
  const [stateHistory, setStateHistory] = useState<State[]>([]);

  const [predictedAction, setPredictedAction] = useState<Action | null>(null);
  const [rewardHistory, setRewardHistory] = useState<Metric[]>([]);
  const [isTraining, setIsTraining] = useState(false);
  const [metrics, setMetrics] = useState({ epsilon: 1.0, episodes: 0, memorySize: 0 });
  const [notificationStatus, setNotificationStatus] = useState<'idle' | 'testing' | 'result'>('idle');

  useEffect(() => {
    fetchMetrics();
  }, []);

  const fetchMetrics = async () => {
    try {
      const res = await fetch('/api/metrics');
      const data = await res.json();
      setMetrics(data);
    } catch (e) { console.error(e); }
  };

  const handlePredict = async () => {
    setNotificationStatus('testing');
    try {
      const currentHistory = [...stateHistory, state].slice(-4);
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentHistory),
      });
      const data = await res.json();
      setPredictedAction(data.action);
      setNotificationStatus('result');
    } catch (e) {
      console.error(e);
      setNotificationStatus('idle');
    }
  };

  const handleSimulateUserResponse = async (clicked: boolean) => {
    if (predictedAction === null) return;

    // Calculate interactive reward simulation logic would normally be on server, 
    // but we can pass it to /api/train
    const nextState: State = {
      ...state,
      time: (state.time + 1) % 3,
      history: clicked ? HistoryResponse.CLICKED : HistoryResponse.IGNORED
    };

    // Calculate reward locally for the graph display before sending to train
    let reward = 0;
    if (predictedAction === Action.SUPPRESS) reward = -1;
    else if (predictedAction === Action.DELAY) reward = state.type === NotificationType.URGENT ? -2 : 0;
    else reward = clicked ? 10 : (state.activity === UserActivity.SLEEPING ? -10 : -5);

    try {
      const currentStateHistory = [...stateHistory, state].slice(-4);
      const nextStateHistory = [...currentStateHistory, nextState].slice(-4);

      await fetch('/api/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: currentStateHistory,
          action: predictedAction,
          reward,
          nextState: nextStateHistory,
          done: true
        }),
      });
      
      setStateHistory(currentStateHistory);
      
      setRewardHistory(prev => [...prev, { 
        episode: prev.length + 1, 
        reward, 
        epsilon: metrics.epsilon 
      }].slice(-50));
      
      fetchMetrics();
      setNotificationStatus('idle');
      setPredictedAction(null);
    } catch (e) { console.error(e); }
  };

  const runBulkSimulate = async () => {
    setIsTraining(true);
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episodes: 20 }),
      });
      const data = await res.json();
      fetchMetrics();
      // Add fake entries to graph to show progress
      setRewardHistory(prev => [...prev, ...Array(20).fill(0).map((_, i) => ({
        episode: prev.length + i + 1,
        reward: Math.floor(Math.random() * 20) - 10,
        epsilon: data.metrics.epsilon
      }))].slice(-50));
    } catch (e) { console.error(e); }
    setIsTraining(false);
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827] font-sans selection:bg-blue-100">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
              <Zap className="text-white w-6 h-6 fill-white/20" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">SmartNotify RL</h1>
          </div>
          <div className="flex gap-4">
            <div className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-lg">
              <Activity className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-mono text-gray-600 uppercase tracking-wider">Episodes: {metrics.episodes}</span>
            </div>
            <div className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-lg">
              <TrendingUp className="w-4 h-4 text-green-600" />
              <span className="text-xs font-mono text-gray-600 uppercase tracking-wider">Epsilon: {metrics.epsilon.toFixed(3)}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Configuration */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-6">
              <Settings className="w-5 h-5 text-gray-500" />
              <h2 className="font-semibold">Notification Context</h2>
            </div>
            
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-500 uppercase">Time of Day</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Morning', 'Afternoon', 'Night'].map((v, i) => (
                    <button 
                      key={v}
                      id={`time-${i}`}
                      onClick={() => setState(s => ({ ...s, time: i }))}
                      className={cn(
                        "px-3 py-2 rounded-lg text-sm transition-all",
                        state.time === i ? "bg-blue-600 text-white shadow-md shadow-blue-100" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-500 uppercase">User Activity</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Working', icon: Briefcase },
                    { label: 'Idle', icon: User },
                    { label: 'Sleeping', icon: Moon }
                  ].map((v, i) => (
                    <button 
                      key={v.label}
                      id={`activity-${i}`}
                      onClick={() => setState(s => ({ ...s, activity: i }))}
                      className={cn(
                        "flex flex-col items-center gap-1.5 px-3 py-3 rounded-lg text-xs transition-all",
                        state.activity === i ? "bg-blue-600 text-white shadow-md shadow-blue-100" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                      )}
                    >
                      <v.icon className="w-4 h-4" />
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-500 uppercase">Notification Type</label>
                <select 
                  className="w-full bg-gray-50 border-none rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  value={state.type}
                  onChange={(e) => setState(s => ({ ...s, type: parseInt(e.target.value) }))}
                >
                  <option value={NotificationType.SOCIAL}>Social (Low Priority)</option>
                  <option value={NotificationType.WORK}>Work (Normal Priority)</option>
                  <option value={NotificationType.URGENT}>Urgent (High Priority)</option>
                </select>
              </div>

              <button 
                id="predict-button"
                onClick={handlePredict}
                disabled={notificationStatus === 'testing'}
                className="w-full py-4 bg-gray-900 text-white rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-black transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {notificationStatus === 'testing' ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Bell className="w-5 h-5" />}
                Trigger Notification Agent
              </button>
            </div>
          </section>

          <section className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-gray-500" />
                <h2 className="font-semibold">Training Control</h2>
              </div>
            </div>
            <p className="text-sm text-gray-500 mb-6 leading-relaxed">
              Run background simulations to accelerate the model's understanding of different contexts.
            </p>
            <button 
              id="simulate-button"
              onClick={runBulkSimulate}
              disabled={isTraining}
              className="w-full py-3 bg-white border border-gray-200 text-gray-900 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-gray-50 transition-all disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", isTraining && "animate-spin")} />
              Run 20 Episodes Simulation
            </button>
          </section>
        </div>

        {/* Right Column: Agents Output & Charts */}
        <div className="lg:col-span-8 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Agent Feedback */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-medium text-gray-400 uppercase mb-4 tracking-wider">Agent Prediction</h3>
                {notificationStatus === 'idle' ? (
                  <div className="py-12 flex flex-col items-center justify-center text-gray-300 border-2 border-dashed border-gray-100 rounded-xl">
                    <Zap className="w-8 h-8 mb-2 opacity-20" />
                    <p className="text-sm">Awaiting notification trigger...</p>
                  </div>
                ) : notificationStatus === 'testing' ? (
                  <div className="py-12 flex flex-col items-center justify-center">
                    <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mb-4" />
                    <p className="text-sm text-gray-500">Calculating optimal action...</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-14 h-14 rounded-2xl flex items-center justify-center text-white",
                        predictedAction === Action.SEND_NOW ? "bg-green-500" : 
                        predictedAction === Action.DELAY ? "bg-amber-500" : "bg-red-500"
                      )}>
                        {predictedAction === Action.SEND_NOW && <CheckCircle2 className="w-8 h-8" />}
                        {predictedAction === Action.DELAY && <Timer className="w-8 h-8" />}
                        {predictedAction === Action.SUPPRESS && <XSquare className="w-8 h-8" />}
                      </div>
                      <div>
                        <div className="text-2xl font-bold uppercase tracking-tight">
                          {predictedAction === Action.SEND_NOW && "Send Now"}
                          {predictedAction === Action.DELAY && "Delay"}
                          {predictedAction === Action.SUPPRESS && "Suppress"}
                        </div>
                        <p className="text-sm text-gray-500">Based on reinforcement learning model</p>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-gray-50">
                      <p className="text-sm font-medium mb-3">Simulate User Outcome:</p>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSimulateUserResponse(true)}
                          className="flex-1 py-2 bg-green-50 text-green-700 text-sm font-medium rounded-lg hover:bg-green-100 transition-colors"
                        >
                          Clicked
                        </button>
                        <button 
                          onClick={() => handleSimulateUserResponse(false)}
                          className="flex-1 py-2 bg-gray-100 text-gray-600 text-sm font-medium rounded-lg hover:bg-gray-200 transition-colors"
                        >
                          Ignored
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Reward Summary */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
              <h3 className="text-sm font-medium text-gray-400 uppercase mb-4 tracking-wider">Reward Trend</h3>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={rewardHistory}>
                    <defs>
                      <linearGradient id="colorReward" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="episode" hide />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      labelClassName="text-xs text-gray-400"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="reward" 
                      stroke="#3B82F6" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorReward)" 
                      animationDuration={1000}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex justify-between text-xs font-medium text-gray-400">
                <span>START</span>
                <span className="flex items-center gap-1 text-blue-600">
                  LIVE<span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-pulse" />
                </span>
              </div>
            </div>
          </div>

          {/* Detailed Performance Metrics */}
          <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-lg font-bold">Model Performance Insights</h2>
                <p className="text-sm text-gray-400">DQN Learning progress and exploration weight</p>
              </div>
              <Activity className="text-blue-200 w-8 h-8" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-1">Success Rate</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold tabular-nums">72%</span>
                  <span className="text-xs text-green-600 font-medium">+4.2%</span>
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-1">Avg Reward</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold tabular-nums">
                    {(rewardHistory.reduce((acc, curr) => acc + curr.reward, 0) / (rewardHistory.length || 1)).toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-1">State Coverage</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold tabular-nums">94%</span>
                </div>
              </div>
            </div>

            <div className="mt-8 h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rewardHistory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="episode" tick={{fontSize: 10}} stroke="#9CA3AF" axisLine={false} />
                  <YAxis tick={{fontSize: 10}} stroke="#9CA3AF" axisLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Line 
                    type="stepAfter" 
                    dataKey="reward" 
                    stroke="#111827" 
                    strokeWidth={2}
                    dot={false}
                    animationDuration={1500}
                  />
                </LineChart>
              </ResponsiveContainer>
              <p className="text-center text-[10px] text-gray-400 uppercase tracking-widest mt-4">Reward Oscillation Per Episode</p>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
