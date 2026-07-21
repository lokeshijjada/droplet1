import { useState, useEffect } from 'react';
import {
  Droplets,
  Sprout,
  Thermometer,
  Percent,
  Cpu,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Settings,
  RefreshCw,
  Zap,
  Activity,
  Compass,
  ArrowRight,
  Shield,
  Clock,
  Heart,
  Sliders,
  Sparkles,
  Database,
  Bell,
  BellRing,
  BellOff,
  Volume2,
  ShieldAlert
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line
} from 'recharts';

interface LatestData {
  latest: {
    id: string;
    timestamp: string;
    water_level: number;
    soil_moisture: number;
    temperature: number;
    humidity: number;
    motor_status: boolean;
    leak_status: boolean;
    consumption_liters: number;
  } | null;
  prediction: {
    id: string;
    timestamp: string;
    soil_moisture: number;
    water_level: number;
    prediction: 'Optimal' | 'Need Water' | 'Critical' | 'Leak Suspected';
    confidence: number;
    explanation: string;
  } | null;
  settings: {
    auto_mode: boolean;
    min_soil_moisture: number;
    min_water_level: number;
    max_water_level: number;
    temp_alert_threshold: number;
  };
  simulation_state: {
    isLeakTriggered: boolean;
    isDroughtTriggered: boolean;
    currentTemp: number;
    currentHumidity: number;
  };
}

interface AnalyticsData {
  avg_water_level: number;
  avg_soil_moisture: number;
  avg_temp: number;
  avg_humidity: number;
  today_consumption: number;
  weekly_consumption: number;
  monthly_consumption: number;
  leak_events_detected: number;
}

interface HistoryData {
  logs: Array<{
    timestamp: string;
    water_level: number;
    soil_moisture: number;
    temperature: number;
    humidity: number;
    motor_status: boolean;
    leak_status: boolean;
    consumption_liters: number;
  }>;
  predictions: Array<{
    timestamp: string;
    prediction: string;
    confidence: number;
  }>;
}

export default function App() {
  // Primary States
  const [data, setData] = useState<LatestData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [aiInsight, setAiInsight] = useState<string>('Initializing DropliQ dynamic water guard optimization analytics...');
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Settings form states
  const [autoMode, setAutoMode] = useState<boolean>(true);
  const [minSoil, setMinSoil] = useState<number>(35);
  const [minWater, setMinWater] = useState<number>(20);
  const [maxWater, setMaxWater] = useState<number>(95);
  const [tempThreshold, setTempThreshold] = useState<number>(35);

  // Simulation custom slider states
  const [simTemp, setSimTemp] = useState<number>(24.5);
  const [simHumidity, setSimHumidity] = useState<number>(62);

  // UI state variables
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'telemetry' | 'consumption' | 'distribution'>('telemetry');

  // Browser Notification & Alert Service States
  const [notificationPermission, setNotificationPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [enableNotifications, setEnableNotifications] = useState<boolean>(true);
  const [lastNotifiedId, setLastNotifiedId] = useState<string | null>(null);
  const [localAlerts, setLocalAlerts] = useState<Array<{
    id: string;
    timestamp: string;
    type: 'Critical' | 'Leak';
    message: string;
    acknowledged: boolean;
  }>>([]);

  // Check and trigger notifications if state matches 'Critical' or 'Leak'
  const checkAndTriggerNotifications = (
    latestLog: LatestData['latest'],
    predictionData: LatestData['prediction']
  ) => {
    if (!latestLog) return;

    const isLeak = latestLog.leak_status === true;
    const isCritical = predictionData?.prediction === 'Critical';

    // Avoid duplicate triggers for the same database record ID
    if (latestLog.id === lastNotifiedId) return;
    setLastNotifiedId(latestLog.id);

    if (isLeak || isCritical) {
      let title = '';
      let message = '';
      let type: 'Critical' | 'Leak' = 'Critical';

      if (isLeak && isCritical) {
        title = '🚨 CRITICAL PIPELINE LEAK & DRY reservoir!';
        message = `Severe leak & depletion detected! Level is critical at ${latestLog.water_level}%. Motor auto-cut executed.`;
        type = 'Leak';
      } else if (isLeak) {
        title = '⚠️ CRITICAL PIPELINE LEAK!';
        message = `Anomalous continuous pressure decay detected in supply lines. Safe motor cut-off executed.`;
        type = 'Leak';
      } else if (isCritical) {
        title = '🚨 CRITICAL TANK LEVEL!';
        message = `Water levels dropped below emergency safety margins (${latestLog.water_level}%). Refill reservoir immediately.`;
        type = 'Critical';
      }

      // 1. Add to local state (in-app banner alerts history log)
      const alertId = `alert-${Date.now()}`;
      setLocalAlerts(prev => [
        {
          id: alertId,
          timestamp: new Date().toISOString(),
          type,
          message,
          acknowledged: false
        },
        ...prev
      ]);

      // 2. Trigger browser HTML5 notification
      if (enableNotifications && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, {
            body: message,
            icon: 'https://cdn-icons-png.flaticon.com/512/4246/4246703.png'
          });
        } catch (err) {
          console.error('Failed to trigger native Notification API:', err);
        }
      }
    }
  };

  const requestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      
      if (permission === 'granted') {
        try {
          new Notification('🔔 DropliQ Alerts Activated', {
            body: 'You will receive instant browser alerts for Critical Depletion and Pipeline Leaks.',
            icon: 'https://cdn-icons-png.flaticon.com/512/4246/4246703.png'
          });
        } catch (err) {
          console.error('Failed to send activation notification:', err);
        }
      }
    }
  };

  const triggerTestAlert = () => {
    const title = '🔔 DropliQ Guard Alert (Test Run)';
    const message = 'Continuous telemetry monitors are calibrated. You will receive active notifications for Critical level and Leak conditions.';
    
    // Add dummy local alert to test feed
    const alertId = `test-${Date.now()}`;
    setLocalAlerts(prev => [
      {
        id: alertId,
        timestamp: new Date().toISOString(),
        type: 'Critical',
        message: 'SYSTEM TEST: DropliQ live telemetry notification channel verified successfully.',
        acknowledged: false
      },
      ...prev
    ]);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, {
            body: message,
            icon: 'https://cdn-icons-png.flaticon.com/512/4246/4246703.png'
          });
        } catch (err) {
          console.error('Failed to send test notification:', err);
        }
      } else {
        requestNotificationPermission();
      }
    }
  };

  const acknowledgeAlert = (id: string) => {
    setLocalAlerts(prev => prev.map(alert => alert.id === id ? { ...alert, acknowledged: true } : alert));
  };

  const clearAllAlerts = () => {
    setLocalAlerts(prev => prev.map(alert => ({ ...alert, acknowledged: true })));
  };

  // Fetch all primary metrics
  const fetchDashboardData = async () => {
    try {
      setIsRefreshing(true);
      const resLatest = await fetch('/api/latest');
      const latestJson = await resLatest.json();
      setData(latestJson);

      // Analyze telemetry live feed to trigger native browser or custom banner notifications
      if (latestJson) {
        checkAndTriggerNotifications(latestJson.latest, latestJson.prediction);
      }

      // Synced setting state on update
      if (latestJson.settings) {
        setAutoMode(latestJson.settings.auto_mode);
        setMinSoil(latestJson.settings.min_soil_moisture);
        setMinWater(latestJson.settings.min_water_level);
        setMaxWater(latestJson.settings.max_water_level);
        setTempThreshold(latestJson.settings.temp_alert_threshold);
      }

      if (latestJson.simulation_state) {
        setSimTemp(latestJson.simulation_state.currentTemp);
        setSimHumidity(latestJson.simulation_state.currentHumidity);
      }

      const resAnalytics = await fetch('/api/analytics');
      const analyticsJson = await resAnalytics.json();
      setAnalytics(analyticsJson);

      const resHistory = await fetch('/api/history?limit=30');
      const historyJson = await resHistory.json();
      setHistory(historyJson);

    } catch (e) {
      console.error('Error fetching dashboard telemetry', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Fetch Gemini powered insight
  const fetchGeminiInsight = async () => {
    try {
      setIsAiLoading(true);
      const response = await fetch('/api/gemini/insights');
      const result = await response.json();
      if (result.insight) {
        setAiInsight(result.insight);
      }
    } catch (e) {
      console.error('Error fetching AI insights', e);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Poll for live state changes every 4 seconds
  useEffect(() => {
    fetchDashboardData();
    fetchGeminiInsight();

    const interval = setInterval(() => {
      fetchDashboardData();
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  // Update simulator control properties
  const handleSimulationControl = async (payload: {
    leak?: boolean;
    drought?: boolean;
    temp?: number;
    humidity?: number;
    reset?: boolean;
  }) => {
    try {
      const res = await fetch('/api/simulation/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const updated = await res.json();
      fetchDashboardData();
      if (payload.reset) {
        fetchGeminiInsight();
      }
    } catch (e) {
      console.error('Error sending simulator inputs', e);
    }
  };

  // Toggle water motor manually
  const toggleWaterMotor = async () => {
    try {
      const res = await fetch('/api/motor/toggle', { method: 'POST' });
      await res.json();
      fetchDashboardData();
    } catch (e) {
      console.error('Error toggling motor override', e);
    }
  };

  // Save Config Settings
  const saveSystemSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auto_mode: autoMode,
          min_soil_moisture: Number(minSoil),
          min_water_level: Number(minWater),
          max_water_level: Number(maxWater),
          temp_alert_threshold: Number(tempThreshold)
        })
      });
      await res.json();
      setShowSettings(false);
      fetchDashboardData();
    } catch (e) {
      console.error('Error saving configurations', e);
    }
  };

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" id="primary-loader"></div>
        <p className="text-slate-600 font-medium tracking-wide">Syncing with DropliQ Water Grid Network...</p>
      </div>
    );
  }

  const { latest, prediction, settings, simulation_state } = data;

  // Determine colors based on prediction status
  const getPredictionStyles = (pred: string | undefined) => {
    switch (pred) {
      case 'Optimal':
        return {
          bg: 'bg-emerald-50 border-emerald-200',
          text: 'text-emerald-700',
          badgeBg: 'bg-emerald-500',
          badgeText: 'text-white',
          desc: 'Water levels and soil parameters match strict conservation standards.'
        };
      case 'Need Water':
        return {
          bg: 'bg-amber-50 border-amber-200',
          text: 'text-amber-700',
          badgeBg: 'bg-amber-500',
          badgeText: 'text-white',
          desc: 'Soil moisture is dry. Safe automated irrigation scheduled.'
        };
      case 'Critical':
        return {
          bg: 'bg-orange-50 border-orange-200',
          text: 'text-orange-700',
          badgeBg: 'bg-orange-500',
          badgeText: 'text-white',
          desc: 'Critical water depletion. Refill water tank as soon as possible.'
        };
      case 'Leak Suspected':
        return {
          bg: 'bg-red-50 border-red-200 animate-pulse',
          text: 'text-red-700',
          badgeBg: 'bg-red-600',
          badgeText: 'text-white',
          desc: 'Severe volume decay detected. Auto shut-off executed.'
        };
      default:
        return {
          bg: 'bg-slate-50 border-slate-200',
          text: 'text-slate-700',
          badgeBg: 'bg-slate-500',
          badgeText: 'text-white',
          desc: 'Acquiring system diagnostic reading...'
        };
    }
  };

  const predStyle = getPredictionStyles(prediction?.prediction);

  // Tank Health calculation
  const getTankHealth = (level: number, hasLeak: boolean) => {
    if (hasLeak) return { status: 'Critical Damage', color: 'text-red-600', bg: 'bg-red-50' };
    if (level < 20) return { status: 'Cavitation Danger', color: 'text-orange-600', bg: 'bg-orange-50' };
    if (level > 98) return { status: 'Full Overfill Alert', color: 'text-blue-600', bg: 'bg-blue-50' };
    return { status: 'Fully Calibrated', color: 'text-emerald-600', bg: 'bg-emerald-50' };
  };

  const tankHealth = getTankHealth(latest?.water_level || 0, latest?.leak_status || false);

  // Prepped historical logs for charts
  const chartData = history?.logs.map(log => ({
    time: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    'Water Reservoir %': log.water_level,
    'Soil Moisture %': log.soil_moisture,
    'Temperature °C': log.temperature,
    'Consumption (L)': log.consumption_liters
  })) || [];

  // Count instances for the distribution pie chart
  const optimalCount = history?.logs.filter(l => l.soil_moisture >= settings.min_soil_moisture && !l.leak_status).length || 0;
  const needyCount = history?.logs.filter(l => l.soil_moisture < settings.min_soil_moisture && !l.leak_status).length || 0;
  const leakCount = history?.logs.filter(l => l.leak_status).length || 0;

  const distributionData = [
    { name: 'Optimal State', value: optimalCount || 1, color: '#10b981' },
    { name: 'Need Water Triggered', value: needyCount, color: '#f59e0b' },
    { name: 'Anomalous Leaks Detected', value: leakCount, color: '#ef4444' }
  ].filter(item => item.value > 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans" id="dropliq-root">
      
      {/* HEADER SECTION */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40" id="main-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-200">
              <Droplets className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">DropliQ</h1>
              <p className="text-xs text-slate-500 font-medium">Smart AI Water Guard</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Live Indicator */}
            <div className="hidden sm:flex items-center gap-2 bg-emerald-50 px-3 py-1 rounded-full text-xs font-semibold text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Simulation Stream Online
            </div>

            {/* Refresh action */}
            <button
              onClick={fetchDashboardData}
              disabled={isRefreshing}
              className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition-all duration-200"
              title="Sync telemetry"
              id="refresh-btn"
            >
              <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {/* Notifications Button */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl" id="notification-bar-status">
              <button
                onClick={notificationPermission === 'granted' ? triggerTestAlert : requestNotificationPermission}
                className={`p-2 rounded-lg transition-all ${
                  notificationPermission === 'granted' 
                    ? (enableNotifications ? 'bg-blue-600 text-white shadow-sm hover:bg-blue-700' : 'text-slate-400 hover:text-slate-700') 
                    : 'bg-amber-500 text-white animate-pulse'
                }`}
                title={
                  notificationPermission === 'granted'
                    ? (enableNotifications ? 'Browser Alerts Enabled - Click to run test alert' : 'Browser Alerts Muted')
                    : 'Enable Browser Notifications'
                }
                id="notification-permission-btn"
              >
                {notificationPermission === 'granted' ? (
                  enableNotifications ? <BellRing className="w-4 h-4" /> : <BellOff className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4 animate-bounce" />
                )}
              </button>
              {notificationPermission === 'granted' && (
                <button
                  onClick={() => setEnableNotifications(!enableNotifications)}
                  className="px-2 py-1 text-[11px] font-extrabold text-slate-600 hover:text-slate-800"
                  title="Toggle Alert Engine"
                  id="toggle-notifications-sub-btn"
                >
                  {enableNotifications ? 'ALERTS ON' : 'MUTED'}
                </button>
              )}
              {notificationPermission !== 'granted' && (
                <button
                  onClick={requestNotificationPermission}
                  className="px-2.5 py-1 text-[11px] font-extrabold text-amber-700 hover:text-amber-900 bg-amber-50 rounded-md border border-amber-200/50"
                  id="enable-notifications-sub-btn"
                >
                  ACTIVATE ALERTS
                </button>
              )}
            </div>

            {/* Settings button */}
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200 ${
                showSettings ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              id="settings-toggle-btn"
            >
              <Settings className="w-4 h-4" />
              Settings
            </button>
          </div>
        </div>
      </header>

      {/* SYSTEM SETTINGS CARD MODAL */}
      {showSettings && (
        <div className="bg-blue-50 border-b border-blue-100 py-6 px-4 animate-fade-in" id="settings-panel">
          <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-xl border border-blue-100">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4 mb-4">
              <Settings className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-800">Threshold Calibration Panel</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Min Soil Moisture Target
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={minSoil}
                    onChange={(e) => setMinSoil(Number(e.target.value))}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <span className="text-sm font-extrabold text-slate-700 w-10 text-right">{minSoil}%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  High Temp Risk Threshold
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="20"
                    max="45"
                    value={tempThreshold}
                    onChange={(e) => setTempThreshold(Number(e.target.value))}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                  />
                  <span className="text-sm font-extrabold text-slate-700 w-10 text-right">{tempThreshold}°C</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Refill Trigger Level (Min Reservoir)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="10"
                    max="40"
                    value={minWater}
                    onChange={(e) => setMinWater(Number(e.target.value))}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                  />
                  <span className="text-sm font-extrabold text-slate-700 w-10 text-right">{minWater}%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Top-off Limit Level (Max Reservoir)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="70"
                    max="100"
                    value={maxWater}
                    onChange={(e) => setMaxWater(Number(e.target.value))}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
                  />
                  <span className="text-sm font-extrabold text-slate-700 w-10 text-right">{maxWater}%</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoMode}
                    onChange={(e) => setAutoMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  <span className="ml-3 text-sm font-bold text-slate-700">Automated Smart Loop</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={saveSystemSettings}
                  className="px-5 py-2 text-sm font-bold bg-blue-600 text-white rounded-xl shadow-md shadow-blue-200 hover:bg-blue-700"
                  id="save-settings-btn"
                >
                  Apply Calibration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CORE HERO SUMMARY BANNER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-6 flex-grow flex flex-col gap-6">

        {/* ACTIVE CRITICAL TELEMETRY ALERTS BAR */}
        {localAlerts.filter(a => !a.acknowledged).length > 0 && (
          <div className="flex flex-col gap-3 animate-fade-in" id="active-alerts-container">
            {localAlerts.filter(a => !a.acknowledged).map((alert) => (
              <div 
                key={alert.id}
                className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm relative overflow-hidden ${
                  alert.type === 'Leak' 
                    ? 'bg-red-50 border-red-200 text-red-900 animate-pulse' 
                    : 'bg-orange-50 border-orange-200 text-orange-900'
                }`}
                id={`active-alert-${alert.id}`}
              >
                {/* Accent indicator line inside card */}
                <div className={`absolute top-0 bottom-0 left-0 w-1.5 ${alert.type === 'Leak' ? 'bg-red-600' : 'bg-orange-500'}`} />
                
                <div className="flex items-start gap-3 pl-2.5">
                  <div className={`p-2 rounded-lg flex items-center justify-center ${alert.type === 'Leak' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded bg-white border">
                        {alert.type === 'Leak' ? 'Leak Status Detected' : 'Critical Level Warning'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm font-bold mt-1 text-slate-800 leading-snug">
                      {alert.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-2 md:pl-0">
                  <button
                    onClick={() => acknowledgeAlert(alert.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black shadow-sm transition-all ${
                      alert.type === 'Leak' 
                        ? 'bg-red-600 text-white hover:bg-red-700' 
                        : 'bg-orange-600 text-white hover:bg-orange-700'
                    }`}
                    id={`ack-btn-${alert.id}`}
                  >
                    Dismiss Alert
                  </button>
                </div>
              </div>
            ))}
            <div className="flex justify-end pr-1">
              <button
                onClick={clearAllAlerts}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition"
                id="clear-all-alerts-btn"
              >
                Acknowledge All ({localAlerts.filter(a => !a.acknowledged).length})
              </button>
            </div>
          </div>
        )}
        
        {/* ROW 1: PREDICTIONS & AI GUARDIAN INSIGHTS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Machine Learning Prediction Status */}
          <div className={`p-6 rounded-2xl border ${predStyle.bg} flex flex-col justify-between shadow-sm relative overflow-hidden`} id="ml-prediction-card">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Compass className="w-24 h-24" />
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-slate-600" />
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Predictive Guard Status</span>
                </div>
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${predStyle.badgeBg} ${predStyle.badgeText}`}>
                  ML Predictive
                </span>
              </div>

              <h2 className={`text-3xl font-extrabold tracking-tight ${predStyle.text} mb-2`}>
                {prediction?.prediction || 'Analyzing...'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                {prediction?.explanation || 'Computing predictive confidence logs using telemetry patterns...'}
              </p>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">Model Confidence</span>
              <span className="text-sm font-black text-slate-700">{prediction?.confidence || 0}% Accuracy</span>
            </div>
          </div>

          {/* AI Guardian Insight - Gemini Powered */}
          <div className="lg:col-span-2 p-6 bg-slate-900 text-slate-100 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden" id="gemini-insights-card">
            <div className="absolute -top-6 -right-6 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl"></div>
            
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-blue-400">
                  <Sparkles className="w-5 h-5 text-blue-400 animate-spin" />
                  <span className="text-xs font-bold uppercase tracking-wider">Gemini Cognitive Advisory</span>
                </div>
                <button 
                  onClick={fetchGeminiInsight}
                  disabled={isAiLoading}
                  className="text-xs font-bold flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                  id="regen-insight-btn"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
                  Request Fresh Report
                </button>
              </div>

              {isAiLoading ? (
                <div className="py-4 flex items-center gap-3">
                  <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-slate-400 text-sm italic font-medium animate-pulse">Running semantic water-yield models...</p>
                </div>
              ) : (
                <p className="text-slate-300 text-sm md:text-base font-medium leading-relaxed my-2">
                  "{aiInsight}"
                </p>
              )}
            </div>

            <div className="mt-4 border-t border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold">
                <Cpu className="w-4 h-4 text-blue-400" /> Model: gemini-3.6-flash
              </span>
              <span className="font-semibold">Optimized Core Online</span>
            </div>
          </div>
        </div>

        {/* ROW 2: PRIMARY TELEMETRY GRID & CONTROLLER */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* Metric 1: Water level */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative" id="water-level-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                <Droplets className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reservoir Level</span>
            </div>

            <div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="text-4xl font-extrabold tracking-tight text-slate-800">
                  {latest?.water_level || 0}
                </span>
                <span className="text-lg font-bold text-slate-400">%</span>
              </div>
              
              {/* Simple inline progress bar */}
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mb-3">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${latest?.water_level || 0}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold">Tank Health</span>
                <span className={`px-2 py-0.5 rounded-md font-bold ${tankHealth.bg} ${tankHealth.color}`}>
                  {tankHealth.status}
                </span>
              </div>
            </div>
          </div>

          {/* Metric 2: Soil Moisture */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative" id="soil-moisture-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <Sprout className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Soil Moisture</span>
            </div>

            <div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="text-4xl font-extrabold tracking-tight text-slate-800">
                  {latest?.soil_moisture || 0}
                </span>
                <span className="text-lg font-bold text-slate-400">%</span>
              </div>

              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mb-3">
                <div 
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${latest?.soil_moisture || 0}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold">Active Threshold</span>
                <span className="text-slate-600 font-extrabold">Min {settings?.min_soil_moisture}%</span>
              </div>
            </div>
          </div>

          {/* Metric 3: Atmosphere Readings */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative" id="atmosphere-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
                <Thermometer className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Climate Sensor</span>
            </div>

            <div>
              <div className="grid grid-cols-2 gap-4 mb-3">
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Temperature</span>
                  <span className="text-2xl font-extrabold text-slate-800">
                    {latest?.temperature || 0}°C
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Humidity</span>
                  <span className="text-2xl font-extrabold text-slate-800">
                    {latest?.humidity || 0}%
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold">Evaporation Index</span>
                <span className="text-slate-600 font-extrabold">
                  { (latest?.temperature || 0) > 30 ? 'High Speed' : 'Nominal Rate' }
                </span>
              </div>
            </div>
          </div>

          {/* Metric 4: System Control */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between relative" id="system-control-card">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600">
                <Zap className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Motor Actuator</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Loop Protocol</p>
                  <p className="text-sm font-black text-slate-700">{settings.auto_mode ? 'Automated smart' : 'Manual Override'}</p>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold ${latest?.motor_status ? 'bg-blue-100 text-blue-800 animate-pulse' : 'bg-slate-100 text-slate-500'}`}>
                  {latest?.motor_status ? 'Pump Active' : 'Pump Idle'}
                </div>
              </div>

              <button
                onClick={toggleWaterMotor}
                className={`w-full py-2.5 rounded-xl text-sm font-black tracking-wide shadow-md transition-all duration-200 flex items-center justify-center gap-2 ${
                  latest?.motor_status
                    ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-100'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-100'
                }`}
                id="motor-toggle-btn"
              >
                <Cpu className="w-4 h-4" />
                {latest?.motor_status ? 'Cut Off Pump' : 'Initiate Irrigation'}
              </button>
            </div>
          </div>

        </div>

        {/* ROW 2.5: SECURITY & BROWSER ALERTS ENGINE */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in" id="alerts-engine-card">
          {/* Column 1: Notification Engine Configuration */}
          <div className="flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-100 pb-6 lg:pb-0 lg:pr-6">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                  <Bell className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Browser Notification Engine</h3>
              </div>
              <p className="text-xs text-slate-500 font-medium leading-relaxed mb-4">
                DropliQ integrates standard HTML5 browser alerts to instantly notify you of critical water levels and detected pipeline leaks even when the app is in the background.
              </p>

              {/* Toggle switch */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 mb-3">
                <div>
                  <span className="text-xs font-black text-slate-700 block">Notification Channel</span>
                  <span className="text-[10px] text-slate-500 block">
                    {enableNotifications ? 'Active and broadcasting' : 'Alert broadcasting muted'}
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableNotifications}
                    onChange={(e) => setEnableNotifications(e.target.checked)}
                    className="sr-only peer"
                    disabled={notificationPermission !== 'granted'}
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {/* Permission status card */}
              <div className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex flex-col gap-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-500">Browser Auth Status</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                    notificationPermission === 'granted' 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : notificationPermission === 'denied' 
                        ? 'bg-red-100 text-red-800' 
                        : 'bg-amber-100 text-amber-800'
                  }`}>
                    {notificationPermission}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {notificationPermission !== 'granted' ? (
                <button
                  onClick={requestNotificationPermission}
                  className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black shadow-md shadow-amber-100 transition-all flex items-center justify-center gap-1.5"
                  id="activate-native-alerts-btn"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Request Notification Permission
                </button>
              ) : (
                <button
                  onClick={triggerTestAlert}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-100 transition-all flex items-center justify-center gap-1.5"
                  id="test-native-alerts-btn"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Trigger Test Notification
                </button>
              )}
            </div>
          </div>

          {/* Column 2 & 3: Security & Flow Alert Logs */}
          <div className="lg:col-span-2 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-800">Dynamic Security Alert Logs</h3>
                </div>
                {localAlerts.length > 0 && (
                  <button 
                    onClick={() => setLocalAlerts([])} 
                    className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition"
                    id="clear-logs-btn"
                  >
                    Wipe Logs
                  </button>
                )}
              </div>

              {/* Scrollable list */}
              <div className="max-h-40 overflow-y-auto flex flex-col gap-2 pr-1" id="alerts-logs-list">
                {localAlerts.length === 0 ? (
                  <div className="py-8 flex flex-col items-center justify-center text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2 animate-pulse" />
                    <span className="text-xs font-bold text-slate-700 block">System Fully Secure</span>
                    <span className="text-[10px] text-slate-500 block max-w-[280px]">No anomalous volume loss or critical levels detected in the current session.</span>
                  </div>
                ) : (
                  localAlerts.map((alert) => (
                    <div 
                      key={alert.id} 
                      className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                        alert.acknowledged 
                          ? 'bg-slate-50 border-slate-100 text-slate-500' 
                          : alert.type === 'Leak' 
                            ? 'bg-red-50/50 border-red-100 text-red-900 animate-pulse' 
                            : 'bg-orange-50/50 border-orange-100 text-orange-900'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 ${
                          alert.acknowledged 
                            ? 'bg-slate-300' 
                            : alert.type === 'Leak' ? 'bg-red-500' : 'bg-orange-500'
                        }`} />
                        <div>
                          <p className="font-extrabold leading-tight text-slate-800">
                            {alert.type === 'Leak' ? 'Leak Detected' : 'Critical Level'} 
                            {alert.acknowledged && <span className="ml-1.5 px-1 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-normal uppercase">Acknowledged</span>}
                          </p>
                          <p className="text-[11px] text-slate-600 font-medium leading-relaxed">{alert.message}</p>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                        {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 mt-4 flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-semibold">Guard active on: Soil Moisture, Reservoir Level, Leak Sensors</span>
              <span className="font-semibold">Ready</span>
            </div>
          </div>
        </div>

        {/* ROW 3: INTERACTIVE SIMULATION RIG & CONSUMPTION METRICS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Interactive Simulation Panel */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between" id="simulation-rig-card">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">Simulated Testing Sandbox</h3>
                </div>
                <button
                  onClick={() => handleSimulationControl({ reset: true })}
                  className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                  title="Wipe database and seed historical records"
                  id="reset-sandbox-btn"
                >
                  <RefreshCw className="w-3 h-3" />
                  Reset Seed
                </button>
              </div>

              <p className="text-xs text-slate-500 font-medium leading-relaxed mb-4">
                Use the toggles below to simulate critical events. Watch DropliQ's predictive engine process inputs and execute automatic pump controls in real-time.
              </p>

              {/* Leak trigger */}
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl mb-3 border border-slate-100">
                <div>
                  <span className="text-xs font-black text-slate-700 block">Trigger Pipeline Leak</span>
                  <span className="text-[11px] text-slate-500 block">Drains reservoir rapidly</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulation_state.isLeakTriggered}
                    onChange={(e) => handleSimulationControl({ leak: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
                </label>
              </div>

              {/* Drought trigger */}
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl mb-4 border border-slate-100">
                <div>
                  <span className="text-xs font-black text-slate-700 block">Trigger Severe Drought</span>
                  <span className="text-[11px] text-slate-500 block">Soil moisture decays 5x speed</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulation_state.isDroughtTriggered}
                    onChange={(e) => handleSimulationControl({ drought: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>

              {/* Slider for simulated climate temperature */}
              <div className="mb-3">
                <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                  <span>Simulated Air Temperature</span>
                  <span className="text-slate-700">{simTemp}°C</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="45"
                  step="0.5"
                  value={simTemp}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSimTemp(val);
                    handleSimulationControl({ temp: val });
                  }}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
              </div>

              {/* Slider for simulated climate humidity */}
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                  <span>Simulated Air Humidity</span>
                  <span className="text-slate-700">{simHumidity}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={simHumidity}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSimHumidity(val);
                    handleSimulationControl({ humidity: val });
                  }}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-500"
                />
              </div>

            </div>

            <div className="border-t border-slate-100 pt-3 mt-4 text-center">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">
                Sandbox values affect telemetry sequence logs
              </span>
            </div>
          </div>

          {/* Consumption & Volume Metrics card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2 flex flex-col justify-between" id="volume-consumption-card">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">Water Consumption Benchmarks</h3>
                </div>
                <span className="text-xs text-slate-400 font-bold">Auto computed liters</span>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50">
                  <span className="text-xs font-bold text-slate-500 block mb-1">Today</span>
                  <span className="text-3xl font-black text-blue-700 block">
                    {analytics?.today_consumption || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block mt-1">Liters Used</span>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <span className="text-xs font-bold text-slate-500 block mb-1">Weekly Forecast</span>
                  <span className="text-3xl font-black text-slate-800 block">
                    {analytics?.weekly_consumption ? Math.round(analytics.weekly_consumption) : 0}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block mt-1">Estimated</span>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <span className="text-xs font-bold text-slate-500 block mb-1">Monthly Forecast</span>
                  <span className="text-3xl font-black text-slate-800 block">
                    {analytics?.monthly_consumption ? Math.round(analytics.monthly_consumption) : 0}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block mt-1">Estimated</span>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <span className="font-extrabold text-slate-700 block">Auto Water Recyclability Threshold</span>
                  <span className="text-[11px] text-slate-400 block">Pump restricts overflow above {settings.max_water_level}%</span>
                </div>
                <span className="px-3 py-1 bg-white rounded-lg border border-slate-200 text-slate-700 font-black">
                  {settings.max_water_level}% Limit
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold">
                <Database className="w-4 h-4 text-slate-400" /> DB Storage: SQLite Local json
              </span>
              <span className="font-semibold">Tables: SensorLog, PredictionHistory, Settings</span>
            </div>
          </div>

        </div>

        {/* SECTION 4: CHARTS ENGINE & ANALYTICS VISUALIZER */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col" id="charts-panel">
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-100 pb-4 mb-6 gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-800">Advanced Water Analytics</h3>
              <p className="text-xs text-slate-500 font-medium">Visualizing real-time telemetry distribution cycles</p>
            </div>

            {/* Visualizer Selector tabs */}
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('telemetry')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === 'telemetry' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Telemetry Sync Trends (Area Chart)
              </button>
              <button
                onClick={() => setActiveTab('consumption')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === 'consumption' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Liters Discharged (Bar Chart)
              </button>
              <button
                onClick={() => setActiveTab('distribution')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === 'distribution' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Condition Metrics (Pie Chart)
              </button>
            </div>
          </div>

          <div className="h-80 w-full">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 italic text-sm">
                Awaiting continuous telemetry dataset logs...
              </div>
            ) : (
              <>
                {activeTab === 'telemetry' && (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorWater" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorMoisture" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <ChartTooltip
                        contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #f1f5f9', fontSize: '12px' }}
                      />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Area
                        type="monotone"
                        dataKey="Water Reservoir %"
                        stroke="#3b82f6"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorWater)"
                      />
                      <Area
                        type="monotone"
                        dataKey="Soil Moisture %"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorMoisture)"
                      />
                      <Line
                        type="monotone"
                        dataKey="Temperature °C"
                        stroke="#f97316"
                        strokeWidth={1.5}
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}

                {activeTab === 'consumption' && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <ChartTooltip
                        contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #f1f5f9', fontSize: '12px' }}
                      />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="Consumption (L)" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {activeTab === 'distribution' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 h-full items-center">
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={distributionData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {distributionData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <ChartTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="flex flex-col gap-3 justify-center max-w-sm px-4">
                      <h4 className="text-sm font-bold text-slate-700">Dynamic Condition Logs (Past 24 Cycles)</h4>
                      <div className="flex flex-col gap-2">
                        {distributionData.map((item, i) => (
                          <div key={i} className="flex items-center justify-between text-xs font-semibold p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                            <div className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                              <span className="text-slate-600">{item.name}</span>
                            </div>
                            <span className="text-slate-800 font-bold">{item.value} times</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

        </div>

      </div>

      {/* FOOTER METADATA PANEL */}
      <footer className="bg-white border-t border-slate-100 py-6 text-center text-xs text-slate-400 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-semibold">&copy; 2026 DropliQ. Designed with high-performance mathematical visual layout.</p>
          <div className="flex items-center gap-4 text-slate-500 font-bold">
            <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-red-500 animate-pulse" /> Precision Crafted</span>
            <span>&bull;</span>
            <span className="flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-slate-400" /> SQL-Lite Engine Ready</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
