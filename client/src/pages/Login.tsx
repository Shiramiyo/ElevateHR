import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { login } = useAuth();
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
      await login(email.trim(), password);
    } catch (err: any) {
      setError(err.message || 'Sign in failed. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-stone-50 text-zinc-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left editorial context panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-white border-r border-stone-200 p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <img src="/ElevateHR.png" alt="ElevateHR" className="w-8 h-8 object-contain rounded-md" />
          <span className="text-base font-semibold tracking-tight text-zinc-900">ElevateHR</span>
        </div>

        <div className="max-w-sm space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 leading-tight">
            People, leave, and payroll in one ledger.
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Manage employee records, Cambodia statutory leave quotas, daily attendance logs, compliance documents, and monthly tax and NSSF calculations.
          </p>

          <dl className="pt-4 border-t border-stone-200 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Directory & compliance</dt>
              <dd className="font-medium text-zinc-900">Contracts, NSSF & work permits</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Payroll & tax</dt>
              <dd className="font-medium text-zinc-900">Progressive brackets & PDF slips</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Access control</dt>
              <dd className="font-medium text-zinc-900">Admin, manager & staff roles</dd>
            </div>
          </dl>
        </div>

        <p className="text-xs text-zinc-400">
          ElevateHR Workforce Operations
        </p>
      </div>

      {/* Right sign-in workspace */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <img src="/ElevateHR.png" alt="ElevateHR" className="w-8 h-8 object-contain rounded-md" />
            <span className="text-base font-semibold tracking-tight text-zinc-900">ElevateHR</span>
          </div>

          <div>
            <h2 className="text-xl font-semibold tracking-tight text-zinc-900">Sign in</h2>
            <p className="text-sm text-zinc-500 mt-1">Enter your work email and password to open your workspace.</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-lg p-6">
            {error && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-md text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Work email
                </label>
                <input
                  id="login-email"
                  required
                  autoComplete="email"
                  type="email"
                  placeholder="name@elevatehr.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    required
                    autoComplete="current-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 bg-white border border-stone-300 rounded-md text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-accent-600 hover:bg-accent-700 disabled:opacity-60 text-white font-medium text-sm rounded-md transition-colors"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>

          <p className="text-xs text-zinc-500">
            Need an account or password reset? Ask your HR administrator.
          </p>
        </div>
      </div>
    </div>
  );
};
