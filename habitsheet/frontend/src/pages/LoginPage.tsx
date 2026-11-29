import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  mapFirebaseAuthError,
  sendPasswordReset,
  signInWithEmail,
  signUpWithEmail,
} from '../api/auth';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [timezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  });

  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await signInWithEmail(email, password);
      setUser(user);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter your name.');
      return;
    }
    setLoading(true);
    try {
      const user = await signUpWithEmail(name, email, password, timezone);
      setUser(user);
      toast.success('Account created! Welcome to your Habit Tracker.');
      navigate('/');
    } catch (err) {
      toast.error(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      toast.error('Enter your email address above first.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email);
      toast.success('Password reset email sent. Check your inbox.');
    } catch (err) {
      toast.error(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF4F7] flex flex-col justify-center items-center p-4 select-none">
      {/* Cursive Brand Header */}
      <div className="w-full max-w-md text-center mb-5">
        <h1 className="font-cursive text-5xl font-bold text-plum-700 tracking-wide">
          Habit Tracker
        </h1>
        <p className="text-xs text-plum-800/80 font-medium mt-1">
          Aesthetic Daily, Weekly & Monthly Consistency Ledger
        </p>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md bg-white rounded-xl border border-[#F1DEE7] shadow-lg p-6 sm:p-7 space-y-5">
        {/* Sign In vs Sign Up Tabs */}
        <div className="flex border-b border-[#F7EDF2]">
          <button
            type="button"
            onClick={() => setActiveTab('signin')}
            className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition ${
              activeTab === 'signin'
                ? 'border-plum-700 text-plum-900'
                : 'border-transparent text-gray-400 hover:text-plum-700'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('signup')}
            className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition ${
              activeTab === 'signup'
                ? 'border-plum-700 text-plum-900'
                : 'border-transparent text-gray-400 hover:text-plum-700'
            }`}
          >
            Create Account (Sign Up)
          </button>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={activeTab === 'signin' ? handleSignIn : handleSignUp} className="space-y-3.5 text-xs">
          {activeTab === 'signup' && (
            <div>
              <label className="block font-medium text-plum-950 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full px-3 py-2 border border-[#F1DEE7] rounded-lg focus:outline-none focus:border-plum-600 focus:ring-1 focus:ring-plum-600"
              />
            </div>
          )}

          <div>
            <label className="block font-medium text-plum-950 mb-1">Email address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full px-3 py-2 border border-[#F1DEE7] rounded-lg focus:outline-none focus:border-plum-600 focus:ring-1 focus:ring-plum-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-medium text-plum-950">Password</label>
              {activeTab === 'signin' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="text-[11px] font-medium text-plum-700 hover:text-plum-900 hover:underline transition"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={activeTab === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 border border-[#F1DEE7] rounded-lg focus:outline-none focus:border-plum-600 focus:ring-1 focus:ring-plum-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-plum-700 hover:bg-plum-800 text-white font-semibold rounded-lg text-xs transition flex items-center justify-center space-x-1.5 shadow-sm active:scale-98 disabled:opacity-50 mt-4"
          >
            <span>{loading ? 'Please wait...' : activeTab === 'signin' ? 'Sign In to Tracker' : 'Create My Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
