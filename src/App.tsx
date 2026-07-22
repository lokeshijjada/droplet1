import React, { useState, useEffect } from 'react';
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
  ShieldAlert,
  LogOut,
  User as UserIcon,
  FileText,
  Key,
  Save,
  Award,
  Check,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Mail,
  MessageSquare,
  Send,
  Star,
  Trash2,
  Reply
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInAnonymously,
  User
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import AuthScreen from './components/AuthScreen';
import PremiumIntro from './components/PremiumIntro';
import { generatePDFReport } from './utils/pdfGenerator';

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
  // Auth States
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Profile Developer States
  const [settingsTab, setSettingsTab] = useState<'calibration' | 'profile'>('calibration');
  const [profileName, setProfileName] = useState<string>('');
  const [profileRole, setProfileRole] = useState<string>('');
  const [profilePhone, setProfilePhone] = useState<string>('');
  const [profileBio, setProfileBio] = useState<string>('');
  const [profileAvatar, setProfileAvatar] = useState<number>(1);
  const [profilePassword, setProfilePassword] = useState<string>('');
  const [showProfilePassword, setShowProfilePassword] = useState<boolean>(false);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState<boolean>(false);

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

  // Page Navigation
  const [activePage, setActivePage] = useState<'dashboard' | 'email-hub' | 'feedback-board'>('dashboard');

  // Email Config State
  const [emailConfig, setEmailConfig] = useState<{
    userEmail: string;
    smtpServer?: string;
    smtpPort?: number;
    encryption?: 'NONE' | 'SSL' | 'TLS';
    connected: boolean;
    lastConnectedAt?: string;
  }>({
    userEmail: 'operator@dropliq.io',
    connected: true,
  });

  // Feedbacks List State
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [isFeedbacksLoading, setIsFeedbacksLoading] = useState<boolean>(false);

  // New Email state (Outbox form)
  const [outboxReceiver, setOutboxReceiver] = useState<string>('');
  const [outboxSubject, setOutboxSubject] = useState<string>('');
  const [outboxCategory, setOutboxCategory] = useState<'Urgent Alert' | 'General Feedback' | 'Feature Request' | 'Bug Report'>('Urgent Alert');
  const [outboxContent, setOutboxContent] = useState<string>('');
  const [outboxSending, setOutboxSending] = useState<boolean>(false);
  const [outboxSuccess, setOutboxSuccess] = useState<boolean>(false);

  // New Feedback state (Submit Feedback form)
  const [newFeedbackEmail, setNewFeedbackEmail] = useState<string>('');
  const [newFeedbackSubject, setNewFeedbackSubject] = useState<string>('');
  const [newFeedbackCategory, setNewFeedbackCategory] = useState<'Bug Report' | 'Feature Request' | 'General Feedback'>('General Feedback');
  const [newFeedbackRating, setNewFeedbackRating] = useState<number>(5);
  const [newFeedbackContent, setNewFeedbackContent] = useState<string>('');
  const [newFeedbackSubmitting, setNewFeedbackSubmitting] = useState<boolean>(false);
  const [newFeedbackSuccess, setNewFeedbackSuccess] = useState<boolean>(false);

  // Manual operators reply state
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [manualReplyText, setManualReplyText] = useState<string>('');
  const [replySubmitting, setReplySubmitting] = useState<boolean>(false);
  const [aiGeneratingReply, setAiGeneratingReply] = useState<string | null>(null);
  const [introCompleted, setIntroCompleted] = useState<boolean>(false);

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

  // Fetch Connected Email Settings
  const fetchEmailConfig = async () => {
    try {
      const res = await fetch('/api/email-config');
      if (res.ok) {
        const json = await res.json();
        setEmailConfig(json);
      }
    } catch (e) {
      console.error('Error fetching email configuration:', e);
    }
  };

  // Fetch Feedback Messages List
  const fetchFeedbacks = async () => {
    try {
      setIsFeedbacksLoading(true);
      const res = await fetch('/api/feedbacks');
      if (res.ok) {
        const json = await res.json();
        setFeedbacks(json);
      }
    } catch (e) {
      console.error('Error fetching feedback history:', e);
    } finally {
      setIsFeedbacksLoading(false);
    }
  };

  // Save/Update Connected Email configuration
  const handleSaveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/email-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailConfig),
      });
      if (res.ok) {
        const json = await res.json();
        setEmailConfig(json.email_config);
        alert('Email configuration saved successfully.');
      }
    } catch (e) {
      console.error('Error saving email config:', e);
    }
  };

  // Submit Feedback from Client
  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeedbackEmail || !newFeedbackSubject || !newFeedbackContent) {
      alert('Please fill out all required feedback fields.');
      return;
    }
    try {
      setNewFeedbackSubmitting(true);
      const res = await fetch('/api/feedbacks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderEmail: newFeedbackEmail,
          subject: newFeedbackSubject,
          category: newFeedbackCategory,
          rating: newFeedbackRating,
          content: newFeedbackContent,
        }),
      });
      if (res.ok) {
        setNewFeedbackSuccess(true);
        setNewFeedbackSubject('');
        setNewFeedbackContent('');
        fetchFeedbacks();
        setTimeout(() => setNewFeedbackSuccess(false), 5000);
      }
    } catch (e) {
      console.error('Error submitting feedback:', e);
    } finally {
      setNewFeedbackSubmitting(false);
    }
  };

  // Send Simulated Outbound Message/Alert
  const handleSendOutboxEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outboxReceiver || !outboxSubject || !outboxContent) {
      alert('Please fill out all required email fields.');
      return;
    }
    try {
      setOutboxSending(true);
      const res = await fetch('/api/feedbacks/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiverEmail: outboxReceiver,
          subject: outboxSubject,
          category: outboxCategory,
          content: outboxContent,
        }),
      });
      if (res.ok) {
        setOutboxSuccess(true);
        setOutboxSubject('');
        setOutboxContent('');
        fetchFeedbacks();
        setTimeout(() => setOutboxSuccess(false), 5000);
      }
    } catch (e) {
      console.error('Error dispatching message:', e);
    } finally {
      setOutboxSending(false);
    }
  };

  // Submit Manual Reply to Feedback thread
  const handleSendFeedbackReply = async (feedbackId: string) => {
    if (!manualReplyText.trim()) return;
    try {
      setReplySubmitting(true);
      const res = await fetch(`/api/feedbacks/${feedbackId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: manualReplyText,
          sender: currentUser?.displayName || 'Water Operator',
        }),
      });
      if (res.ok) {
        setManualReplyText('');
        setActiveReplyId(null);
        fetchFeedbacks();
      }
    } catch (e) {
      console.error('Error replying to feedback:', e);
    } finally {
      setReplySubmitting(false);
    }
  };

  // Trigger automated Gemini-powered response on any feedback thread
  const handleTriggerAiReply = async (feedbackId: string) => {
    try {
      setAiGeneratingReply(feedbackId);
      const res = await fetch(`/api/feedbacks/${feedbackId}/ai-reply`, {
        method: 'POST',
      });
      if (res.ok) {
        fetchFeedbacks();
      }
    } catch (e) {
      console.error('Error generating AI reply:', e);
    } finally {
      setAiGeneratingReply(null);
    }
  };

  // Resolve/Delete Feedback message
  const handleDeleteFeedback = async (feedbackId: string) => {
    if (!confirm('Are you sure you want to remove this message thread?')) return;
    try {
      const res = await fetch(`/api/feedbacks/${feedbackId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchFeedbacks();
      }
    } catch (e) {
      console.error('Error deleting feedback:', e);
    }
  };

  // Load email and feedbacks on mount
  useEffect(() => {
    if (currentUser) {
      fetchEmailConfig();
      fetchFeedbacks();
    }
  }, [currentUser]);

  // 1. Subscribe to Auth changes on mount
  useEffect(() => {
    // Check if there is a direct saved local user session first
    const savedLocalUser = localStorage.getItem('dropliq_current_direct_user');
    if (savedLocalUser) {
      try {
        const parsedUser = JSON.parse(savedLocalUser);
        setCurrentUser(parsedUser);
        setAuthLoading(false);
        return;
      } catch (e) {
        console.error('Error parsing local user session', e);
      }
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!localStorage.getItem('dropliq_current_direct_user')) {
        setCurrentUser(user);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Load and sync custom user settings from Firestore upon successful Authentication
  useEffect(() => {
    if (!currentUser) return;

    if (currentUser.uid === 'local-sandbox-user' || currentUser.isDirectSaved) {
      // Local bypass and direct saved profiles skip cloud Firestore sync
      fetchDashboardData();
      return;
    }

    const syncUserSettings = async () => {
      try {
        const docRef = doc(db, 'users', currentUser.uid, 'config', 'settings');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const fsSettings = docSnap.data();
          setAutoMode(fsSettings.auto_mode ?? true);
          setMinSoil(fsSettings.min_soil_moisture ?? 35);
          setMinWater(fsSettings.min_water_level ?? 20);
          setMaxWater(fsSettings.max_water_level ?? 95);
          setTempThreshold(fsSettings.temp_alert_threshold ?? 35);

          // Force backend state sync to keep local SQLite and client synchronized
          await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              auto_mode: fsSettings.auto_mode ?? true,
              min_soil_moisture: Number(fsSettings.min_soil_moisture ?? 35),
              min_water_level: Number(fsSettings.min_water_level ?? 20),
              max_water_level: Number(fsSettings.max_water_level ?? 95),
              temp_alert_threshold: Number(fsSettings.temp_alert_threshold ?? 35)
            })
          });
          
          fetchDashboardData();
        }
      } catch (err) {
        console.error('Failed to sync settings from cloud Firestore:', err);
      }
    };

    syncUserSettings();
  }, [currentUser]);

  // 3. Poll for live state changes every 4 seconds (Only when authenticated)
  useEffect(() => {
    if (!currentUser) return;

    fetchDashboardData();
    fetchGeminiInsight();

    const interval = setInterval(() => {
      fetchDashboardData();
    }, 4000);

    return () => clearInterval(interval);
  }, [currentUser]);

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

  // Synchronize profile development states
  useEffect(() => {
    if (!currentUser) return;
    setProfileName(currentUser.displayName || currentUser.email?.split('@')[0] || 'Operator');
    setProfileRole(currentUser.role || (currentUser.isAnonymous ? 'Demo Guest' : 'Verified Operator'));
    setProfilePhone(currentUser.phone || '+1 (555) 019-9283');
    setProfileBio(currentUser.bio || 'Smart water telemetry controller and system operator.');
    setProfileAvatar(currentUser.avatarIndex || 1);
    setProfilePassword(currentUser.password || 'password123');
  }, [currentUser]);

  const saveProfileDetails = async () => {
    if (!currentUser) return;

    const updatedUser = {
      ...currentUser,
      displayName: profileName,
      role: profileRole,
      phone: profilePhone,
      bio: profileBio,
      avatarIndex: profileAvatar,
      password: profilePassword, // Directly save updated password!
    };

    setCurrentUser(updatedUser);

    try {
      // Save direct user back to localStorage
      if (currentUser.isDirectSaved || localStorage.getItem('dropliq_current_direct_user')) {
        localStorage.setItem('dropliq_current_direct_user', JSON.stringify(updatedUser));
        
        // Update user inside the users list
        const rawUsers = localStorage.getItem('dropliq_direct_users');
        const users = rawUsers ? JSON.parse(rawUsers) : [];
        const index = users.findIndex((u: any) => u.uid === currentUser.uid || u.email === currentUser.email);
        if (index !== -1) {
          users[index] = { ...users[index], ...updatedUser };
          localStorage.setItem('dropliq_direct_users', JSON.stringify(users));
        } else {
          users.push(updatedUser);
          localStorage.setItem('dropliq_direct_users', JSON.stringify(users));
        }
      }

      // Sync standard users' profile parameters to firestore
      if (currentUser.uid !== 'local-sandbox-user' && !currentUser.isDirectSaved) {
        const docRef = doc(db, 'users', currentUser.uid, 'config', 'profile');
        await setDoc(docRef, {
          displayName: profileName,
          role: profileRole,
          phone: profilePhone,
          bio: profileBio,
          avatarIndex: profileAvatar,
          updatedAt: new Date().toISOString()
        });
      }

      setProfileSaveSuccess(true);
      setTimeout(() => setProfileSaveSuccess(false), 3000);
    } catch (fsErr) {
      console.error('Failed to sync profile to cloud database:', fsErr);
    }
  };

  // Save Config Settings
  const saveSystemSettings = async () => {
    try {
      const payload = {
        auto_mode: autoMode,
        min_soil_moisture: Number(minSoil),
        min_water_level: Number(minWater),
        max_water_level: Number(maxWater),
        temp_alert_threshold: Number(tempThreshold)
      };

      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      await res.json();

      // Sync settings to cloud Firestore under individual user records if logged in
      if (currentUser) {
        try {
          const docRef = doc(db, 'users', currentUser.uid, 'config', 'settings');
          await setDoc(docRef, {
            ...payload,
            updatedAt: new Date().toISOString()
          });
        } catch (fsErr) {
          console.error('Failed to sync settings to Firestore:', fsErr);
        }
      }

      setShowSettings(false);
      fetchDashboardData();
    } catch (e) {
      console.error('Error saving configurations', e);
    }
  };

  const handleDownloadReport = () => {
    if (!currentUser) return;
    
    const reportSettings = {
      auto_mode: autoMode,
      min_soil_moisture: minSoil,
      min_water_level: minWater,
      max_water_level: maxWater,
      temp_alert_threshold: tempThreshold
    };

    const reportAnalytics = analytics || {
      avg_water_level: latest.water_level,
      avg_soil_moisture: latest.soil_moisture,
      avg_temp: latest.temperature,
      avg_humidity: latest.humidity,
      today_consumption: 48,
      weekly_consumption: 336,
      monthly_consumption: 1440,
      leak_events_detected: 0
    };

    const logsList = history?.logs || [
      {
        timestamp: latest.timestamp,
        water_level: latest.water_level,
        soil_moisture: latest.soil_moisture,
        temperature: latest.temperature,
        humidity: latest.humidity,
        motor_status: latest.motor_status,
        leak_status: latest.leak_status,
        consumption_liters: 2.4
      }
    ];

    generatePDFReport({
      userEmail: currentUser.email || 'Demo Guest',
      isAnonymous: currentUser.isAnonymous,
      settings: reportSettings,
      analytics: reportAnalytics,
      historyLogs: logsList
    });
  };

  const isInitialLoading = !data;

  const latest = data?.latest || {
    id: 'loading',
    timestamp: new Date().toISOString(),
    water_level: 50,
    soil_moisture: 45,
    temperature: 24,
    humidity: 55,
    motor_status: false,
    leak_status: false
  };

  const prediction = data?.prediction || {
    prediction: 'Analyzing',
    explanation: 'Computing predictive confidence logs using telemetry patterns...',
    confidence: 0
  };

  const settings = data?.settings || {
    auto_mode: true,
    min_soil_moisture: 30,
    min_water_level: 20,
    max_water_level: 95,
    temp_alert_threshold: 35
  };

  const simulation_state = data?.simulation_state || {
    isLeakTriggered: false,
    isDroughtTriggered: false,
    currentTemp: 25,
    currentHumidity: 60
  };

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

  if (!introCompleted) {
    return <PremiumIntro onComplete={() => setIntroCompleted(true)} />;
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4" id="auth-loading-screen">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-100 mb-4 animate-bounce">
            <Droplets className="w-7 h-7" />
          </div>
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2"></div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest animate-pulse">Loading secure session...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onLocalBypass={setCurrentUser} />;
  }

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

            {/* Download Report button */}
            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-2 px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200/60 rounded-xl text-sm font-bold transition-all duration-200"
              title="Download detailed telemetry & consumption PDF report"
              id="download-report-btn"
            >
              <FileText className="w-4 h-4" />
              <span>Download Report</span>
            </button>

            {/* User Profile Badge & Logout */}
            {currentUser && (
              <div className="flex items-center gap-3 pl-3 border-l border-slate-200 flex-shrink-0" id="user-profile-badge">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs border text-white shadow-sm shadow-slate-100 ${
                  currentUser.avatarIndex === 1 ? 'bg-blue-600 border-blue-500' :
                  currentUser.avatarIndex === 2 ? 'bg-emerald-600 border-emerald-500' :
                  currentUser.avatarIndex === 3 ? 'bg-violet-600 border-violet-500' :
                  currentUser.avatarIndex === 4 ? 'bg-rose-600 border-rose-500' :
                  currentUser.avatarIndex === 5 ? 'bg-amber-600 border-amber-500' :
                  'bg-indigo-600 border-indigo-500'
                }`}>
                  {currentUser.displayName ? currentUser.displayName.substring(0, 2).toUpperCase() : (currentUser.email ? currentUser.email.substring(0, 2).toUpperCase() : 'OP')}
                </div>
                <div className="flex flex-col items-start text-left hidden md:flex">
                  <span className="text-[11px] font-extrabold text-slate-800 leading-tight truncate max-w-[145px]" title={currentUser.displayName || currentUser.email || 'Guest User'}>
                    {currentUser.displayName || (currentUser.isAnonymous ? 'Demo Guest' : currentUser.email)}
                  </span>
                  <span className="text-[9px] text-blue-600 font-extrabold tracking-wider uppercase leading-none mt-0.5">
                    {currentUser.role || (currentUser.isAnonymous ? 'Sandbox Access' : 'Verified User')}
                  </span>
                </div>
                <button
                  onClick={() => {
                    localStorage.removeItem('dropliq_current_direct_user');
                    if (currentUser.uid === 'local-sandbox-user' || currentUser.isDirectSaved) {
                      setCurrentUser(null);
                    } else {
                      signOut(auth);
                    }
                  }}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all duration-150"
                  title="Secure logout"
                  id="signout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* PAGE NAV BAR */}
      <div className="bg-white border-b border-slate-200/80 sticky top-[73px] z-30 shadow-sm" id="page-nav-bar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-start gap-1 py-2">
          <button
            onClick={() => setActivePage('dashboard')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wide transition-all ${
              activePage === 'dashboard'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-100'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
            id="nav-tab-dashboard"
          >
            <Activity className="w-4 h-4" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => setActivePage('email-hub')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wide transition-all ${
              activePage === 'email-hub'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-100'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
            id="nav-tab-email"
          >
            <Mail className="w-4 h-4" />
            <span>Email Hub</span>
          </button>
          <button
            onClick={() => setActivePage('feedback-board')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wide transition-all relative ${
              activePage === 'feedback-board'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-100'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
            id="nav-tab-feedback"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Feedback Board</span>
            {feedbacks.filter(f => f.status === 'Received' && (!f.replies || f.replies.length === 0)).length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-extrabold text-white animate-pulse">
                {feedbacks.filter(f => f.status === 'Received' && (!f.replies || f.replies.length === 0)).length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SYSTEM SETTINGS CARD MODAL */}
      {showSettings && (
        <div className="bg-blue-50 border-b border-blue-100 py-6 px-4 animate-fade-in" id="settings-panel">
          <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 shadow-xl border border-blue-100">
            {/* Modal Title Banner */}
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <Settings className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-extrabold text-slate-800">Workspace Customization & Calibration Center</h2>
            </div>

            {/* TAB SELECTOR BUTTONS */}
            <div className="flex border-b border-slate-100 mb-6 bg-slate-50 p-1 rounded-xl border border-slate-200/40">
              <button
                type="button"
                onClick={() => setSettingsTab('calibration')}
                className={`flex-1 py-2 px-3 text-xs font-extrabold uppercase tracking-wider rounded-lg text-center transition-all flex items-center justify-center gap-2 ${
                  settingsTab === 'calibration'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Telemetry Calibration
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('profile')}
                className={`flex-1 py-2 px-3 text-xs font-extrabold uppercase tracking-wider rounded-lg text-center transition-all flex items-center justify-center gap-2 ${
                  settingsTab === 'profile'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                Profile Developer & Security
              </button>
            </div>

            {/* TAB 1: TELEMETRY CALIBRATION */}
            {settingsTab === 'calibration' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 animate-fade-in">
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
            )}

            {/* TAB 2: PROFILE DEVELOPER & SECURITY */}
            {settingsTab === 'profile' && (
              <div className="space-y-5 mb-6 animate-fade-in">
                {/* Profile developer header intro */}
                <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl flex items-center gap-3">
                  <Award className="w-5 h-5 text-blue-600 flex-shrink-0 animate-bounce" />
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800">Advanced Profile Customizer</h3>
                    <p className="text-[10px] text-slate-500 font-semibold">Develop, calibrate, and directly save user properties and passwords.</p>
                  </div>
                </div>

                {/* Avatar Selection Grid */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                    Choose System Avatar Symbol
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setProfileAvatar(idx)}
                        className={`py-2 rounded-xl border flex flex-col items-center justify-center transition gap-1 relative ${
                          profileAvatar === idx
                            ? 'border-blue-600 bg-blue-50/40 text-blue-700 shadow-sm'
                            : 'border-slate-100 bg-slate-50 hover:bg-slate-100/80 text-slate-500'
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-extrabold text-white ${
                          idx === 1 ? 'bg-blue-600' :
                          idx === 2 ? 'bg-emerald-600' :
                          idx === 3 ? 'bg-violet-600' :
                          idx === 4 ? 'bg-rose-600' :
                          idx === 5 ? 'bg-amber-600' :
                          'bg-indigo-600'
                        }`}>
                          {idx === 1 ? 'OP' : idx === 2 ? 'EG' : idx === 3 ? 'SE' : idx === 4 ? 'DA' : idx === 5 ? 'CM' : 'CH'}
                        </div>
                        <span className="text-[8px] font-bold uppercase tracking-wide">Idx {idx}</span>
                        {profileAvatar === idx && (
                          <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-blue-600 flex items-center justify-center text-white border border-white">
                            <Check className="w-2 h-2" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Form fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Full Display Name
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="e.g. Alokesh Ijjada"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      System Professional Role
                    </label>
                    <input
                      type="text"
                      value={profileRole}
                      onChange={(e) => setProfileRole(e.target.value)}
                      placeholder="e.g. Lead Water Architect"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Direct Contact Phone
                    </label>
                    <input
                      type="text"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="e.g. +1 (555) 019-9283"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    />
                  </div>

                  {/* Direct Password Developer Box */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Direct Security Password (Saved)</span>
                      <span className="text-[9px] text-blue-600 font-extrabold lowercase">Plaintext Saved</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showProfilePassword ? 'text' : 'password'}
                        value={profilePassword}
                        onChange={(e) => setProfilePassword(e.target.value)}
                        placeholder="Saved security key"
                        className="w-full pl-3 pr-10 py-2 border border-slate-200 rounded-xl text-xs font-extrabold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition bg-slate-50/60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowProfilePassword(!showProfilePassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                        title="Toggle password reveal"
                      >
                        {showProfilePassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Profile Bio / Department Notes
                  </label>
                  <textarea
                    value={profileBio}
                    onChange={(e) => setProfileBio(e.target.value)}
                    rows={2}
                    placeholder="Describe your role responsibilities..."
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition resize-none"
                  />
                </div>

                {profileSaveSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs text-emerald-800 font-bold flex items-center gap-2 animate-bounce">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 animate-pulse flex-shrink-0" />
                    <span>User profile properties and password successfully saved directly!</span>
                  </div>
                )}
              </div>
            )}

            {/* ACTION FOOTER */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="flex items-center gap-3">
                {settingsTab === 'calibration' && (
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
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-800"
                >
                  Close
                </button>
                {settingsTab === 'calibration' ? (
                  <button
                    onClick={saveSystemSettings}
                    className="px-5 py-2 text-sm font-bold bg-blue-600 text-white rounded-xl shadow-md shadow-blue-200 hover:bg-blue-700 transition"
                    id="save-settings-btn"
                  >
                    Apply Calibration
                  </button>
                ) : (
                  <button
                    onClick={saveProfileDetails}
                    className="px-5 py-2 text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-blue-200 hover:from-blue-700 hover:to-indigo-700 transition flex items-center gap-1.5"
                    id="save-profile-btn"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Profile & Credentials
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CORE HERO SUMMARY BANNER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-6 flex-grow flex flex-col gap-6">

        {/* LOCAL SANDBOX MODE NOTICE BANNER */}
        {currentUser?.uid === 'local-sandbox-user' && (
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-fade-in" id="sandbox-bypass-notice">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl flex-shrink-0 flex items-center justify-center shadow-sm shadow-amber-100">
                <Sparkles className="w-5 h-5 text-amber-600 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200/40">
                    Offline Sandbox Mode
                  </span>
                  <span className="text-[11px] font-bold text-amber-800">
                    Auto-Configured Fallback Session
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-700 leading-relaxed max-w-4xl">
                  {localStorage.getItem('dropliq_bypass_reason') === 'auth_providers_disabled' ? (
                    <span>
                      We detected that standard Authentication Providers are disabled in your Firebase project. To keep your workflow completely uninterrupted, DropliQ has auto-transitioned you to our high-performance local sandbox. All live telemetry simulation, threshold calibration, and report generation features are 100% active.
                    </span>
                  ) : (
                    <span>
                      You are operating in the local sandbox session. Enjoy full offline access to mock sensor updates, manual pump override protocols, and custom telemetry data generation.
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 self-end md:self-auto pl-12 md:pl-0 flex-shrink-0">
              <a 
                href="https://console.firebase.google.com/" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition duration-150 shadow-sm shadow-amber-200/50 font-sans"
              >
                Configure Firebase Auth
              </a>
            </div>
          </div>
        )}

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
        
        {activePage === 'dashboard' && (
          <>
            {/* ROW 1: PREDICTIONS & AI GUARDIAN INSIGHTS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Machine Learning Prediction Status */}
          <div className={`p-6 rounded-2xl border ${predStyle.bg} flex flex-col justify-between shadow-sm relative overflow-hidden transition-all duration-300 ${isRefreshing ? 'border-blue-300/60 shadow-md shadow-blue-50/20' : ''}`} id="ml-prediction-card">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Compass className="w-24 h-24" />
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-slate-600" />
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Predictive Guard Status</span>
                </div>
                {isRefreshing ? (
                  <span className="text-[10px] text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded font-black flex items-center gap-1 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping"></span>
                    SYNCING
                  </span>
                ) : (
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${predStyle.badgeBg} ${predStyle.badgeText}`}>
                    ML Predictive
                  </span>
                )}
              </div>

              {isInitialLoading ? (
                <div className="space-y-3 my-2">
                  <div className="h-8 w-32 bg-slate-200 animate-pulse rounded-lg"></div>
                  <div className="h-4 w-full bg-slate-200 animate-pulse rounded-lg"></div>
                  <div className="h-4 w-5/6 bg-slate-200 animate-pulse rounded-lg"></div>
                </div>
              ) : (
                <>
                  <h2 className={`text-3xl font-extrabold tracking-tight ${predStyle.text} mb-2`}>
                    {prediction?.prediction || 'Analyzing...'}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed font-medium">
                    {prediction?.explanation || 'Computing predictive confidence logs using telemetry patterns...'}
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold">Model Confidence</span>
              {isInitialLoading ? (
                <div className="h-4 w-20 bg-slate-200 animate-pulse rounded"></div>
              ) : (
                <span className="text-sm font-black text-slate-700">{prediction?.confidence || 0}% Accuracy</span>
              )}
            </div>
          </div>

          {/* AI Guardian Insight - Gemini Powered */}
          <div className={`lg:col-span-2 p-6 bg-slate-900 text-slate-100 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden transition-all duration-300 ${isRefreshing ? 'ring-2 ring-blue-500/30' : ''}`} id="gemini-insights-card">
            <div className="absolute -top-6 -right-6 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl"></div>
            
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-blue-400">
                  <Sparkles className="w-5 h-5 text-blue-400 animate-spin" />
                  <span className="text-xs font-bold uppercase tracking-wider">Gemini Cognitive Advisory</span>
                </div>
                {isRefreshing ? (
                  <span className="text-[10px] text-blue-400 bg-slate-800 border border-blue-900 px-2 py-0.5 rounded font-black flex items-center gap-1 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping"></span>
                    SYNCING
                  </span>
                ) : (
                  <button 
                    onClick={fetchGeminiInsight}
                    disabled={isAiLoading}
                    className="text-xs font-bold flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                    id="regen-insight-btn"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
                    Request Fresh Report
                  </button>
                )}
              </div>

              {isInitialLoading || isAiLoading ? (
                <div className="space-y-3 my-2">
                  <div className="h-5 w-4/5 bg-slate-850 animate-pulse rounded-lg"></div>
                  <div className="h-5 w-full bg-slate-850 animate-pulse rounded-lg"></div>
                  <div className="h-5 w-3/4 bg-slate-850 animate-pulse rounded-lg"></div>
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
          <div className={`bg-white p-6 rounded-2xl border shadow-sm flex flex-col justify-between relative transition-all duration-300 ${isRefreshing ? 'border-blue-300/60 shadow-md shadow-blue-50/20' : 'border-slate-100'}`} id="water-level-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                <Droplets className="w-5 h-5" />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reservoir Level</span>
                {isRefreshing && (
                  <span className="text-[9px] text-blue-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5 mt-0.5">
                    <span className="w-1 h-1 rounded-full bg-blue-500 animate-ping"></span>
                    SYNCING
                  </span>
                )}
              </div>
            </div>

            {isInitialLoading ? (
              <div className="space-y-3 mb-2">
                <div className="h-10 w-20 bg-slate-100 animate-pulse rounded-lg"></div>
                <div className="h-2 w-full bg-slate-100 animate-pulse rounded-full"></div>
                <div className="h-3 w-1/2 bg-slate-100 animate-pulse rounded"></div>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className={`text-4xl font-extrabold tracking-tight text-slate-800 ${isRefreshing ? 'animate-pulse' : ''}`}>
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
            )}
          </div>

          {/* Metric 2: Soil Moisture */}
          <div className={`bg-white p-6 rounded-2xl border shadow-sm flex flex-col justify-between relative transition-all duration-300 ${isRefreshing ? 'border-emerald-300/60 shadow-md shadow-emerald-50/20' : 'border-slate-100'}`} id="soil-moisture-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <Sprout className="w-5 h-5" />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Soil Moisture</span>
                {isRefreshing && (
                  <span className="text-[9px] text-emerald-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5 mt-0.5">
                    <span className="w-1 h-1 rounded-full bg-emerald-500 animate-ping"></span>
                    SYNCING
                  </span>
                )}
              </div>
            </div>

            {isInitialLoading ? (
              <div className="space-y-3 mb-2">
                <div className="h-10 w-24 bg-slate-100 animate-pulse rounded-lg"></div>
                <div className="h-2 w-full bg-slate-100 animate-pulse rounded-full"></div>
                <div className="h-3 w-1/2 bg-slate-100 animate-pulse rounded"></div>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className={`text-4xl font-extrabold tracking-tight text-slate-800 ${isRefreshing ? 'animate-pulse' : ''}`}>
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
            )}
          </div>

          {/* Metric 3: Atmosphere Readings */}
          <div className={`bg-white p-6 rounded-2xl border shadow-sm flex flex-col justify-between relative transition-all duration-300 ${isRefreshing ? 'border-orange-300/60 shadow-md shadow-orange-50/20' : 'border-slate-100'}`} id="atmosphere-card">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
                <Thermometer className="w-5 h-5" />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Climate Sensor</span>
                {isRefreshing && (
                  <span className="text-[9px] text-orange-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5 mt-0.5">
                    <span className="w-1 h-1 rounded-full bg-orange-500 animate-ping"></span>
                    SYNCING
                  </span>
                )}
              </div>
            </div>

            {isInitialLoading ? (
              <div className="space-y-4 mb-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="h-3 w-12 bg-slate-100 animate-pulse rounded"></div>
                    <div className="h-6 w-16 bg-slate-100 animate-pulse rounded-lg"></div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3 w-12 bg-slate-100 animate-pulse rounded"></div>
                    <div className="h-6 w-16 bg-slate-100 animate-pulse rounded-lg"></div>
                  </div>
                </div>
                <div className="h-4 bg-slate-100 animate-pulse rounded w-2/3"></div>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Temperature</span>
                    <span className={`text-2xl font-extrabold text-slate-800 ${isRefreshing ? 'animate-pulse' : ''}`}>
                      {latest?.temperature || 0}°C
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Humidity</span>
                    <span className={`text-2xl font-extrabold text-slate-800 ${isRefreshing ? 'animate-pulse' : ''}`}>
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
            )}
          </div>

          {/* Metric 4: System Control */}
          <div className={`bg-white p-6 rounded-2xl border shadow-sm flex flex-col justify-between relative transition-all duration-300 ${isRefreshing ? 'border-blue-300/60 shadow-md shadow-blue-50/20' : 'border-slate-100'}`} id="system-control-card">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-600">
                <Zap className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Motor Actuator</span>
                {isRefreshing && (
                  <span className="text-[9px] text-blue-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5 mt-0.5">
                    <span className="w-1 h-1 rounded-full bg-blue-500 animate-ping"></span>
                    SYNCING
                  </span>
                )}
              </div>
            </div>

            {isInitialLoading ? (
              <div className="space-y-4 mb-1">
                <div className="flex justify-between items-center">
                  <div className="space-y-1.5">
                    <div className="h-3 w-12 bg-slate-100 animate-pulse rounded"></div>
                    <div className="h-4 w-20 bg-slate-100 animate-pulse rounded"></div>
                  </div>
                  <div className="h-5 w-16 bg-slate-100 animate-pulse rounded-full"></div>
                </div>
                <div className="h-9 w-full bg-slate-100 animate-pulse rounded-lg"></div>
              </div>
            ) : (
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
            )}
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
          <div className={`bg-white p-6 rounded-2xl border shadow-sm flex flex-col justify-between transition-all duration-300 ${isRefreshing ? 'border-blue-300/60' : 'border-slate-100'}`} id="simulation-rig-card">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">Simulated Testing Sandbox</h3>
                </div>
                {isRefreshing ? (
                  <span className="text-[9px] text-blue-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5">
                    <span className="w-1 h-1 rounded-full bg-blue-500 animate-ping"></span>
                    SYNCING
                  </span>
                ) : (
                  <button
                    onClick={() => handleSimulationControl({ reset: true })}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                    title="Wipe database and seed historical records"
                    id="reset-sandbox-btn"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reset Seed
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-500 font-medium leading-relaxed mb-4">
                Use the toggles below to simulate critical events. Watch DropliQ's predictive engine process inputs and execute automatic pump controls in real-time.
              </p>

              {isInitialLoading ? (
                <div className="space-y-4">
                  <div className="h-12 w-full bg-slate-50 animate-pulse rounded-xl border border-slate-100"></div>
                  <div className="h-12 w-full bg-slate-50 animate-pulse rounded-xl border border-slate-100"></div>
                  <div className="space-y-2">
                    <div className="h-3 w-1/2 bg-slate-100 animate-pulse rounded"></div>
                    <div className="h-2 w-full bg-slate-100 animate-pulse rounded-full"></div>
                  </div>
                </div>
              ) : (
                <>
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
                </>
              )}

            </div>

            <div className="border-t border-slate-100 pt-3 mt-4 text-center">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">
                Sandbox values affect telemetry sequence logs
              </span>
            </div>
          </div>

          {/* Consumption & Volume Metrics card */}
          <div className={`bg-white p-6 rounded-2xl border shadow-sm lg:col-span-2 flex flex-col justify-between transition-all duration-300 ${isRefreshing ? 'border-blue-300/60 shadow-md shadow-blue-50/20' : 'border-slate-100'}`} id="volume-consumption-card">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800">Water Consumption Benchmarks</h3>
                </div>
                {isRefreshing ? (
                  <span className="text-[9px] text-blue-500 font-extrabold tracking-wider animate-pulse flex items-center gap-0.5">
                    <span className="w-1 h-1 rounded-full bg-blue-500 animate-ping"></span>
                    SYNCING
                  </span>
                ) : (
                  <span className="text-xs text-slate-400 font-bold">Auto computed liters</span>
                )}
              </div>

              {isInitialLoading ? (
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="h-24 bg-slate-50 animate-pulse rounded-xl border border-slate-100"></div>
                  <div className="h-24 bg-slate-50 animate-pulse rounded-xl border border-slate-100"></div>
                  <div className="h-24 bg-slate-50 animate-pulse rounded-xl border border-slate-100"></div>
                </div>
              ) : (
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
              )}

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
            {isInitialLoading ? (
              <div className="h-full w-full flex flex-col justify-between p-4 animate-pulse" id="chart-skeleton">
                <div className="flex justify-between items-end h-56 w-full gap-4 pb-4 border-b border-slate-100">
                  <div className="bg-slate-100 w-full h-[25%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[75%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[50%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[65%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[85%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[35%] rounded-t-md"></div>
                  <div className="bg-slate-100 w-full h-[60%] rounded-t-md"></div>
                </div>
                <div className="flex justify-between w-full">
                  <div className="h-3 bg-slate-100 rounded w-16"></div>
                  <div className="h-3 bg-slate-100 rounded w-16"></div>
                  <div className="h-3 bg-slate-100 rounded w-16"></div>
                  <div className="h-3 bg-slate-100 rounded w-16"></div>
                </div>
              </div>
            ) : chartData.length === 0 ? (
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

        {/* CLOSE DASHBOARD PAGE */}
        </>
      )}

      {/* EMAIL HUB PAGE VIEW */}
      {activePage === 'email-hub' && (
        <div className="space-y-6 animate-fade-in" id="email-hub-container">
          {/* Page Title & Breadcrumb */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">Email Hub & Communication Center</h2>
                <p className="text-xs text-slate-500 font-medium">Configure outbound alerts, sync your email address, and view dispatch history logs.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* COLUMN 1: Configuration Form */}
            <div className="lg:col-span-1 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6 h-fit">
              <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-1">Email Connection Settings</h3>
                <p className="text-xs text-slate-500">Link your operator email credentials to DropliQ to permit automated alert routing.</p>
              </div>

              <form onSubmit={handleSaveEmailConfig} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Connected Email address</label>
                  <input
                    type="email"
                    value={emailConfig.userEmail}
                    onChange={(e) => setEmailConfig(prev => ({ ...prev, userEmail: e.target.value }))}
                    placeholder="operator@dropliq.io"
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Outgoing SMTP Server (Optional)</label>
                  <input
                    type="text"
                    value={emailConfig.smtpServer || ''}
                    onChange={(e) => setEmailConfig(prev => ({ ...prev, smtpServer: e.target.value }))}
                    placeholder="smtp.dropliq.io"
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">SMTP Port</label>
                    <input
                      type="number"
                      value={emailConfig.smtpPort || ''}
                      onChange={(e) => setEmailConfig(prev => ({ ...prev, smtpPort: e.target.value ? Number(e.target.value) : undefined }))}
                      placeholder="587"
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Encryption</label>
                    <select
                      value={emailConfig.encryption || 'TLS'}
                      onChange={(e: any) => setEmailConfig(prev => ({ ...prev, encryption: e.target.value }))}
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    >
                      <option value="NONE">None</option>
                      <option value="SSL">SSL</option>
                      <option value="TLS">TLS</option>
                    </select>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-xs flex items-center justify-between">
                  <span className="font-bold text-slate-500">System Integration Status</span>
                  {emailConfig.connected ? (
                    <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      CONNECTED
                    </span>
                  ) : (
                    <span className="text-[10px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      OFFLINE
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md shadow-blue-100 transition"
                >
                  Save Connection properties
                </button>
              </form>
            </div>

            {/* COLUMN 2 & 3: Message Outbox & Sent Logs */}
            <div className="lg:col-span-2 space-y-6">
              {/* Outbox Composer Form */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                <div>
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-1">Compose Outbound Dispatch</h3>
                  <p className="text-xs text-slate-500">Dispatch alerts, threshold updates, or manual feedback responses directly from your connected email ID.</p>
                </div>

                <form onSubmit={handleSendOutboxEmail} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Recipient Email address</label>
                      <input
                        type="email"
                        value={outboxReceiver}
                        onChange={(e) => setOutboxReceiver(e.target.value)}
                        placeholder="ijjadalokesh45@gmail.com"
                        className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Message Category</label>
                      <select
                        value={outboxCategory}
                        onChange={(e: any) => setOutboxCategory(e.target.value)}
                        className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                      >
                        <option value="Urgent Alert">Urgent Critical Alert</option>
                        <option value="General Feedback">General Administration Announcement</option>
                        <option value="Feature Request">Calibration Setting Guide</option>
                        <option value="Bug Report">Diagnostic Support Report</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Subject Heading</label>
                    <input
                      type="text"
                      value={outboxSubject}
                      onChange={(e) => setOutboxSubject(e.target.value)}
                      placeholder="Alert: Immediate Threshold Calibration Required"
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Email Message Content</label>
                    <textarea
                      value={outboxContent}
                      onChange={(e) => setOutboxContent(e.target.value)}
                      rows={4}
                      placeholder="Write your professional dispatch message content..."
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition resize-none"
                      required
                    />
                  </div>

                  {outboxSuccess && (
                    <div className="p-3.5 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-500 animate-pulse" />
                      <span>Simulated Email dispatched successfully! Record appended to history.</span>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={outboxSending}
                      className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md shadow-blue-100 flex items-center gap-2 transition"
                    >
                      {outboxSending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>Send Outbound Email</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* History of Sent Emails */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                <div>
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-1">Sent Communication Log ({feedbacks.filter(f => f.status === 'Sent').length})</h3>
                  <p className="text-xs text-slate-500">Historical archive of all simulated outbound notifications dispatched to users.</p>
                </div>

                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {feedbacks.filter(f => f.status === 'Sent').length === 0 ? (
                    <p className="text-xs italic text-slate-400 text-center py-8">No outbound emails have been dispatched from this system yet.</p>
                  ) : (
                    feedbacks.filter(f => f.status === 'Sent').map((msg) => (
                      <div key={msg.id} className="p-4 border border-slate-100 rounded-xl bg-slate-50/50 hover:bg-slate-50 transition relative" id={`email-sent-card-${msg.id}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                                {msg.category}
                              </span>
                              <span className="text-xs text-slate-700 font-bold">
                                To: <span className="font-extrabold text-slate-900">{msg.receiverEmail}</span>
                              </span>
                              <span className="text-[10px] text-slate-400 font-medium">
                                {new Date(msg.timestamp).toLocaleString()}
                              </span>
                            </div>

                            <h4 className="text-xs font-black text-slate-800 mt-2">{msg.subject}</h4>
                            <p className="text-xs font-semibold text-slate-600 mt-1 leading-relaxed whitespace-pre-line">{msg.content}</p>
                          </div>

                          <button
                            onClick={() => handleDeleteFeedback(msg.id)}
                            className="p-1 text-slate-400 hover:text-red-500 rounded hover:bg-red-50 transition flex-shrink-0"
                            title="Delete record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK BOARD PAGE VIEW */}
      {activePage === 'feedback-board' && (
        <div className="space-y-6 animate-fade-in" id="feedback-board-container">
          {/* Header banner */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-800">Feedback Board & AI Ticket System</h2>
                <p className="text-xs text-slate-500 font-medium">Submit new platform feedback or moderate incoming system diagnostics and user requests.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Submit feedback form */}
            <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4 h-fit">
              <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-1">Submit Technical Feedback</h3>
                <p className="text-xs text-slate-500">Provide direct feedback on calibration accuracy, UI stability, or water savings.</p>
              </div>

              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Your Contact Email</label>
                  <input
                    type="email"
                    value={newFeedbackEmail}
                    onChange={(e) => setNewFeedbackEmail(e.target.value)}
                    placeholder="operator@dropliq.io"
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Feedback Category</label>
                    <select
                      value={newFeedbackCategory}
                      onChange={(e: any) => setNewFeedbackCategory(e.target.value)}
                      className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    >
                      <option value="General Feedback">General Feedback</option>
                      <option value="Bug Report">Calibration Defect</option>
                      <option value="Feature Request">Feature Request</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Overall Rating</label>
                    <div className="flex gap-1 py-1.5 justify-start">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewFeedbackRating(star)}
                          className="transition hover:scale-110 animate-fade-in"
                        >
                          <Star className={`w-4 h-4 ${star <= newFeedbackRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Subject Heading</label>
                  <input
                    type="text"
                    value={newFeedbackSubject}
                    onChange={(e) => setNewFeedbackSubject(e.target.value)}
                    placeholder="e.g. Irrigation Trigger Calibration Suggestion"
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Detailed Description</label>
                  <textarea
                    value={newFeedbackContent}
                    onChange={(e) => setNewFeedbackContent(e.target.value)}
                    rows={4}
                    placeholder="Type your feedback message or suggestions here..."
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition resize-none"
                    required
                  />
                </div>

                {newFeedbackSuccess && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl text-xs font-bold flex flex-col gap-1.5 animate-bounce">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />
                      <span>Feedback submitted successfully!</span>
                    </div>
                    <span className="text-[10px] text-emerald-700 font-semibold leading-relaxed">Gemini Smart Guard has analyzed and drafted an automated response reply!</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={newFeedbackSubmitting}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md shadow-emerald-100 flex items-center justify-center gap-2 transition"
                >
                  {newFeedbackSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Submit Feedback ticket</span>
                </button>
              </form>
            </div>

            {/* Received feedback dashboard list */}
            <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-1">Incoming Feedbacks & Tickets Inbox ({feedbacks.filter(f => f.status === 'Received').length})</h3>
                <p className="text-xs text-slate-500">Moderate and reply to incoming tickets using Gemini smart suggestions or manual routing.</p>
              </div>

              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                {feedbacks.filter(f => f.status === 'Received').length === 0 ? (
                  <p className="text-xs italic text-slate-400 text-center py-12">No feedbacks have been received yet.</p>
                ) : (
                  feedbacks.filter(f => f.status === 'Received').map((msg) => (
                    <div key={msg.id} className="p-5 border border-slate-150 rounded-2xl bg-slate-50/40 space-y-4 hover:border-slate-300 transition relative" id={`received-feedback-card-${msg.id}`}>
                      
                      {/* Header detail line */}
                      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${
                              msg.category === 'Bug Report' ? 'bg-red-50 text-red-700 border-red-100' :
                              msg.category === 'Feature Request' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                              'bg-emerald-50 text-emerald-700 border-emerald-100'
                            }`}>
                              {msg.category}
                            </span>
                            <div className="flex gap-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star key={star} className={`w-3.5 h-3.5 ${star <= (msg.rating || 5) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                              ))}
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(msg.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 font-bold">
                            From: <span className="font-extrabold text-slate-900">{msg.senderEmail}</span>
                          </p>
                        </div>

                        <button
                          onClick={() => handleDeleteFeedback(msg.id)}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                          title="Delete message thread"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Content body */}
                      <div>
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Subject: {msg.subject}</h4>
                        <p className="text-xs font-semibold text-slate-700 mt-2 leading-relaxed bg-white p-3.5 rounded-xl border border-slate-150">{msg.content}</p>
                      </div>

                      {/* Gemini AI smart summary */}
                      {msg.aiSummary && (
                        <div className="p-3.5 bg-indigo-50/50 border border-indigo-100/60 rounded-xl text-xs space-y-1">
                          <div className="flex items-center gap-1.5 text-indigo-800 font-black">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                            <span>Gemini Auto-Analysis Summary</span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-semibold leading-relaxed italic">"{msg.aiSummary}"</p>
                        </div>
                      )}

                      {/* Thread Replies */}
                      {msg.replies && msg.replies.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Responses</h5>
                          <div className="space-y-2">
                            {msg.replies.map((reply: any, ri: number) => (
                              <div key={ri} className={`p-3 rounded-xl border text-xs leading-relaxed max-w-[90%] ${
                                reply.sender.includes('AI') 
                                  ? 'bg-blue-50 border-blue-100 text-blue-900 self-start' 
                                  : 'bg-emerald-50 border-emerald-100 text-emerald-900 ml-auto'
                              }`}>
                                <div className="flex items-center justify-between gap-4 mb-1 border-b border-slate-100/30 pb-1">
                                  <span className="font-black text-[10px] uppercase tracking-wider">{reply.sender}</span>
                                  <span className="text-[9px] opacity-70">{new Date(reply.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <p className="font-semibold">{reply.content}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Response Controller Row */}
                      <div className="flex flex-col gap-2.5 pt-3 border-t border-slate-100">
                        {activeReplyId === msg.id ? (
                          <div className="space-y-2">
                            <textarea
                              value={manualReplyText}
                              onChange={(e) => setManualReplyText(e.target.value)}
                              placeholder="Type manual operator response reply..."
                              className="w-full p-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 bg-white transition resize-none"
                              rows={2}
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setActiveReplyId(null)}
                                className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleSendFeedbackReply(msg.id)}
                                disabled={replySubmitting}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg shadow-sm flex items-center gap-1.5 transition"
                              >
                                {replySubmitting && <RefreshCw className="w-3 h-3 animate-spin" />}
                                Submit Reply
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => handleTriggerAiReply(msg.id)}
                              disabled={aiGeneratingReply === msg.id}
                              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-black rounded-xl shadow-sm flex items-center gap-1.5 transition"
                            >
                              {aiGeneratingReply === msg.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 animate-pulse" />}
                              <span>AI Suggest Response</span>
                            </button>

                            <button
                              onClick={() => {
                                setManualReplyText('');
                                setActiveReplyId(msg.id);
                              }}
                              className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-black flex items-center gap-1.5 transition"
                            >
                              <Reply className="w-3.5 h-3.5" />
                              <span>Manual Response</span>
                            </button>
                          </div>
                        )}
                      </div>

                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      </div>

      {/* FOOTER METADATA PANEL */}
      <footer className="bg-white border-t border-slate-100 py-6 text-center text-xs text-slate-400 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-semibold">&copy; 2026 DropliQ. Designed & Built with ❤️ by <span className="text-slate-700 font-extrabold uppercase tracking-wide">Lokesh</span>.</p>
          <div className="flex items-center gap-4 text-slate-500 font-bold">
            <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-red-500 animate-pulse" /> Made by Lokesh</span>
            <span>&bull;</span>
            <span className="flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-slate-400" /> SQL-Lite Engine Ready</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
