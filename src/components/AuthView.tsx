import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Sparkles } from 'lucide-react';
import { loginUser, registerUser } from '../lib/api.ts';
import type { UserPublic } from '../types/travel.ts';

interface AuthViewProps {
  onSuccess: (user: UserPublic) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const { user } = await registerUser({ name, email, password });
        onSuccess(user);
      } else {
        const { user } = await loginUser({ email, password });
        onSuccess(user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const { user } = await loginUser({
        email: 'demo@travelgorose.com',
        password: 'RoseTravel2026!',
      });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-14">
      <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9D174D]">
            <Lock className="w-3.5 h-3.5" />
            <span>Salted Scrypt Hashing · Signed HTTP-Only Session</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#3D0824]">
            {mode === 'login' ? 'Sign in to TravelGo Rose' : 'Create Traveler Account'}
          </h1>
          <p className="text-sm text-[#7A3B5B]">
            {mode === 'login'
              ? 'Access your personal bookings dashboard, cancellations, and SNS alerts.'
              : 'Register to book simulated flights, trains, buses, and hotels.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#FCE7F1] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#DB2777] text-white' : 'text-[#7A3B5B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#DB2777] text-white' : 'text-[#7A3B5B]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Clara Vance"
                className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="traveler@example.com"
              className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
              Password (minimum 6 characters)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-11 pl-3.5 pr-11 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7A3B5B] hover:text-[#3D0824] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs text-[#831843]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#FCE7F1] space-y-3">
          <p className="text-xs text-[#7A3B5B]">
            Want to inspect pre-loaded demonstration bookings right away?
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={handleDemoSignIn}
            className="w-full h-10 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-xs font-semibold text-[#3D0824] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#BE185D]" />
            <span>Sign In with Demo Traveler Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
