import React, { useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInAnonymously 
} from 'firebase/auth';
import { auth } from '../firebase';
import { 
  Droplets, 
  Mail, 
  Lock, 
  Shield, 
  Eye, 
  EyeOff, 
  Sparkles, 
  Loader2, 
  User, 
  Database, 
  Key, 
  Check, 
  ChevronRight,
  UserCheck
} from 'lucide-react';

interface AuthScreenProps {
  onSuccess?: () => void;
  onLocalBypass?: (user: { 
    uid: string; 
    email: string | null; 
    isAnonymous: boolean;
    displayName?: string;
    isDirectSaved?: boolean;
    role?: string;
    phone?: string;
    bio?: string;
    avatarIndex?: number;
    password?: string; // directly saved password
  }) => void;
}

// Utility functions to manage custom direct saved users
const getDirectUsers = (): any[] => {
  try {
    const raw = localStorage.getItem('dropliq_direct_users');
    return raw ? JSON.parse(raw) : [
      {
        uid: 'direct-user-demo',
        email: 'operator@dropliq.io',
        password: 'password123',
        displayName: 'Demo Water Operator',
        isAnonymous: false,
        isDirectSaved: true,
        role: 'Chief System Specialist',
        avatarIndex: 2,
        bio: 'Senior Hydrologist overseeing DropliQ telemetry grids.',
        phone: '+1 (555) 382-9102',
        createdAt: new Date().toISOString()
      }
    ];
  } catch (e) {
    return [];
  }
};

const saveDirectUsers = (users: any[]) => {
  localStorage.setItem('dropliq_direct_users', JSON.stringify(users));
};

export default function AuthScreen({ onSuccess, onLocalBypass }: AuthScreenProps) {
  const [authMode, setAuthMode] = useState<'direct' | 'firebase'>('direct');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Direct profile settings for new accounts
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState('System Operator');
  
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [showConsoleInstructions, setShowConsoleInstructions] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<any[]>([]);

  // Reload profiles list on mount
  useEffect(() => {
    setSavedProfiles(getDirectUsers());
  }, []);

  const triggerLocalBypass = (userObj: any, reason: string = 'user_bypass_request') => {
    localStorage.setItem('dropliq_bypass_reason', reason);
    localStorage.setItem('dropliq_current_direct_user', JSON.stringify(userObj));
    if (onLocalBypass) {
      onLocalBypass(userObj);
    }
    if (onSuccess) onSuccess();
  };

  const handleQuickProfileSwitch = (profile: any) => {
    setError(null);
    setSuccessMsg(`Welcome back, ${profile.displayName}! Authenticating...`);
    setLoading(true);
    setTimeout(() => {
      triggerLocalBypass(profile, 'quick_profile_switch');
      setLoading(false);
    }, 600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setShowConsoleInstructions(false);

    const cleanEmail = email.trim().toLowerCase();

    if (!email || !password) {
      setError('Please provide both email and password credentials.');
      return;
    }

    if (password.length < 6) {
      setError('Security constraint: Password must be at least 6 characters.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setError('Mismatch detected: Passwords do not match.');
      return;
    }

    setLoading(true);

    // ---------------- DIRECT LOCAL REGISTRY MODE ----------------
    if (authMode === 'direct') {
      setTimeout(() => {
        const users = getDirectUsers();
        
        if (isSignUp) {
          // Check if user already exists
          const exists = users.some(u => u.email === cleanEmail);
          if (exists) {
            setError('This email is already registered in the direct credentials database.');
            setLoading(false);
            return;
          }

          // Create and save new direct user
          const nameToUse = displayName.trim() || cleanEmail.split('@')[0];
          const newUser = {
            uid: 'direct-user-' + Date.now(),
            email: cleanEmail,
            password: password, // directly saved password!
            displayName: nameToUse,
            isAnonymous: false,
            isDirectSaved: true,
            role: selectedRole,
            avatarIndex: Math.floor(Math.random() * 5) + 1,
            bio: 'Certified Smart Water manager profile.',
            phone: '+1 (555) 019-2831',
            createdAt: new Date().toISOString()
          };

          const updatedUsers = [...users, newUser];
          saveDirectUsers(updatedUsers);
          setSavedProfiles(updatedUsers);

          setSuccessMsg('Account registered successfully directly! Logging in...');
          setTimeout(() => {
            triggerLocalBypass(newUser, 'direct_signup_completed');
            setLoading(false);
          }, 600);

        } else {
          // Log in
          const matchedUser = users.find(u => u.email === cleanEmail);
          if (!matchedUser) {
            setError('No registered profile matches this email in the direct credentials database.');
            setLoading(false);
            return;
          }

          if (matchedUser.password !== password) {
            setError('Invalid credentials: Password security key mismatch.');
            setLoading(false);
            return;
          }

          setSuccessMsg(`Welcome, ${matchedUser.displayName || matchedUser.email}! Access granted.`);
          setTimeout(() => {
            triggerLocalBypass(matchedUser, 'direct_login_completed');
            setLoading(false);
          }, 600);
        }
      }, 500);
      return;
    }

    // ---------------- STANDARD CLOUD FIREBASE AUTH MODE ----------------
    try {
      let firebaseUserCred;
      if (isSignUp) {
        firebaseUserCred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } else {
        firebaseUserCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
      
      if (onSuccess) onSuccess();
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        console.warn('Authentication provider disabled:', err.message);
      } else {
        console.error(err);
      }
      let friendlyMessage = err.message || 'Authentication failed. Please check credentials.';
      if (err.code === 'auth/operation-not-allowed') {
        friendlyMessage = 'Authentication Provider disabled: The Email/Password provider is not enabled in the Firebase Console.';
        setShowConsoleInstructions(true);
      } else if (err.code === 'auth/email-already-in-use') {
        friendlyMessage = 'This email is already associated with an account.';
      } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        friendlyMessage = 'Invalid email address or security key. Please retry.';
      } else if (err.code === 'auth/invalid-email') {
        friendlyMessage = 'The email address pattern is invalid.';
      } else if (err.code === 'auth/weak-password') {
        friendlyMessage = 'Weak password: Must contain at least 6 characters.';
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestAccess = async () => {
    setError(null);
    setSuccessMsg(null);
    setShowConsoleInstructions(false);
    setGuestLoading(true);
    try {
      await signInAnonymously(auth);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        console.warn('Anonymous authentication disabled in Firebase Console.');
      } else {
        console.error('Failed anonymous authentication:', err);
      }
      if (err.code === 'auth/operation-not-allowed') {
        // Fallback: search or create default local profile
        const users = getDirectUsers();
        const demoUser = users[0] || {
          uid: 'direct-user-demo',
          email: 'operator@dropliq.io',
          password: 'password123',
          displayName: 'Demo Water Operator',
          isAnonymous: false,
          isDirectSaved: true,
          role: 'Chief System Specialist',
          avatarIndex: 2,
          bio: 'Senior Hydrologist overseeing DropliQ telemetry grids.',
          phone: '+1 (555) 382-9102',
          createdAt: new Date().toISOString()
        };
        
        console.warn('Firebase Auth providers disabled. Auto-activating default direct profile fallback...');
        setSuccessMsg('Auto-activating local demo workspace session...');
        setTimeout(() => {
          triggerLocalBypass(demoUser, 'auth_providers_disabled_fallback');
          setGuestLoading(false);
        }, 800);
      } else {
        setError('Sandbox guest activation failed. Please try Email/Password registry instead.');
        setGuestLoading(false);
      }
    }
  };

  const handleAutoTransition = () => {
    setAuthMode('direct');
    setError(null);
    setShowConsoleInstructions(false);
    setSuccessMsg('Switched database mode to Direct Saved Credentials. Ready to save!');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 md:py-12" id="auth-screen">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-100 shadow-xl overflow-hidden p-6 md:p-8 flex flex-col justify-between" id="auth-card">
        <div>
          {/* Logo Brand Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-100 mb-2.5">
              <Droplets className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">DropliQ</h1>
            <p className="text-xs text-slate-500 font-semibold tracking-wide uppercase mt-0.5">Smart AI Water Guard</p>
          </div>

          {/* DATABASE MODE SELECTION TABS */}
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-6 border border-slate-200/50" id="db-mode-selector">
            <button
              type="button"
              onClick={() => {
                setAuthMode('direct');
                setError(null);
                setSuccessMsg(null);
                setShowConsoleInstructions(false);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                authMode === 'direct'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Direct Registry (Saved Passwords)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('firebase');
                setError(null);
                setSuccessMsg(null);
                setShowConsoleInstructions(false);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                authMode === 'firebase'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Firebase Cloud Auth
            </button>
          </div>

          {/* Database Mode Description Tag */}
          <div className="mb-4 px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg text-[11px] text-slate-500 font-medium">
            {authMode === 'direct' ? (
              <p className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 animate-pulse" />
                <span><strong>Direct Registry Mode</strong>: Passwords are saved directly in local storage. Instant setup, works offline, and supports custom user profiles!</span>
              </p>
            ) : (
              <p className="flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                <span><strong>Firebase Cloud Mode</strong>: Connects directly with the remote Firebase Authentication instance.</span>
              </p>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Display Name - Only shown on Direct Mode Sign Up */}
            {authMode === 'direct' && isSignUp && (
              <div className="grid grid-cols-2 gap-3 animate-fade-in">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Display Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Alokesh Ijjada"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl text-xs border border-slate-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-100 transition-all text-slate-800 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Professional Role
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-slate-200 outline-none focus:border-blue-500 transition-all text-slate-800 font-bold bg-white"
                  >
                    <option value="System Operator">System Operator</option>
                    <option value="Lead Hydrologist">Lead Hydrologist</option>
                    <option value="Chief Water Architect">Chief Water Architect</option>
                    <option value="Administrator">Administrator</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  placeholder="operator@dropliq.io"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all text-slate-800 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Security Password (Saved Directly)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm border border-slate-200 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all text-slate-800 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSignUp && (
              <div className="animate-fade-in">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm border border-slate-200 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all text-slate-800 font-medium"
                  />
                </div>
              </div>
            )}

            {showConsoleInstructions && (
              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 mt-4 space-y-2.5 shadow-sm">
                <p className="font-extrabold flex items-center gap-1.5 text-amber-800">
                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                  Auto-Recovery Options Available:
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  This Firebase API project currently blocks remote logins. You can either enable <strong>Email/Password providers</strong> in your console, or <strong>instantly save</strong> your entered credentials to your local workspace registry:
                </p>
                <div className="flex flex-col gap-2 pt-1 border-t border-amber-200/60">
                  <button
                    type="button"
                    onClick={handleAutoTransition}
                    className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold rounded-xl text-xs transition duration-150 flex items-center justify-center gap-1.5 shadow-md shadow-blue-100"
                  >
                    <Key className="w-3.5 h-3.5 text-amber-300" />
                    Bypass & Register Direct Account Instantly
                  </button>
                  <a 
                    href="https://console.firebase.google.com/" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-center py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-[10px] transition"
                  >
                    Configure Firebase Sign-In Providers
                  </a>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 rounded-xl border border-red-100 text-xs font-semibold text-red-600 flex items-center gap-2 animate-shake">
                <div className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0"></div>
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-xs font-bold text-emerald-700 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || guestLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-xl text-sm shadow-md shadow-blue-100 transition-all duration-200 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isSignUp ? 'Directly Saving Profile...' : 'Checking Password Database...'}
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  {authMode === 'direct' 
                    ? (isSignUp ? 'Register & Directly Save Profile' : 'Secure Core Login')
                    : (isSignUp ? 'Create Cloud Account' : 'Authenticate via Firebase')}
                </>
              )}
            </button>
          </form>

          {/* Mode toggle */}
          <div className="mt-4 text-center">
            <button
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
                setSuccessMsg(null);
              }}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 transition"
            >
              {isSignUp ? 'Already registered? Switch to log-in screen' : 'New operator? Register and directly save credentials'}
            </button>
          </div>
        </div>

        {/* QUICK SWITCH SAVED PROFILES LIST (Only shown on Log-In mode for easy profile development testing!) */}
        {authMode === 'direct' && !isSignUp && savedProfiles.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-2">Saved Operator Profiles (Local DB)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {savedProfiles.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickProfileSwitch(p)}
                  className="p-2 border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 bg-slate-50/60 rounded-xl text-left transition duration-150 flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-[10px] font-bold">
                      {p.displayName ? p.displayName.substring(0, 2).toUpperCase() : 'OP'}
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[10px] font-extrabold text-slate-700 truncate leading-none mb-0.5">{p.displayName}</p>
                      <p className="text-[9px] text-slate-400 font-bold leading-none truncate">{p.role || 'System Operator'}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Guest fallback action button */}
        <div className="mt-6 border-t border-slate-100 pt-5 space-y-2.5">
          <button
            onClick={handleGuestAccess}
            disabled={loading || guestLoading}
            className="w-full py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2"
          >
            {guestLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
            ) : (
              <UserCheck className="w-4 h-4 text-emerald-500" />
            )}
            <span>Activate Secure Guest Bypass</span>
          </button>

          <p className="text-[10px] text-slate-400 font-semibold text-center leading-relaxed">
            Instant telemetry authorization console. Save, test, and manage water profiles.
          </p>
        </div>
      </div>
    </div>
  );
}
