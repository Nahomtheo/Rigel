'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, User, Phone, Eye, EyeOff, ArrowRight } from 'lucide-react';

const COUNTRY_CODES = [
  { code: '+251', label: 'ET (+251)' },
  { code: '+1', label: 'US/CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+966', label: 'SA (+966)' },
  { code: '+254', label: 'KE (+254)' },
  { code: '+253', label: 'DJ (+253)' },
  { code: '+249', label: 'SD (+249)' },
  { code: '+27', label: 'ZA (+27)' },
  { code: '+49', label: 'DE (+49)' },
];

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [countryCode, setCountryCode] = useState('+251');
  const [formData, setFormData] = useState({
    name: '',
    brandName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    showPhoneToNonPremium: true,
  });
  const [error, setError] = useState('');

  const handleGoogleSignup = async () => {
    if (loading || googleLoading) return;
    setError('');
    setGoogleLoading(true);
    try {
      await signIn('google', { callbackUrl: '/dashboard' });
    } catch {
      setError('Unable to continue with Google. Please try again.');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    const digits = formData.phone.replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length < 7 || digits.length > 15) {
      setError('Please enter a valid phone number');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          brandName: formData.brandName,
          email: formData.email,
          phone: `${countryCode}${digits}`,
          password: formData.password,
          showPhoneToNonPremium: formData.showPhoneToNonPremium,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        router.push(`/verification/${data.data.user.id}`);
      } else {
        setError(data.error || 'Failed to create account');
      }
    } catch {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex items-center justify-center pt-[var(--page-top)] pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <div className="text-center mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--ink)] mb-2">Create Account</h1>
          <p className="text-sm text-[var(--soft)]">Join Rigel Market today</p>
        </div>

        <div className="glass p-5 sm:p-8">
          <button
            type="button"
            onClick={handleGoogleSignup}
            disabled={loading || googleLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] font-semibold text-sm hover:border-[var(--main)] transition-all disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="my-6 relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--line)]"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wider">
              <span className="px-3 bg-[var(--card)] text-[var(--soft)]">Or register with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-950/40 border border-red-500/40 text-red-300 px-4 py-3 rounded-xl text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                <User className="inline w-4 h-4 mr-1 text-[var(--main)]" />
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Enter your full name"
                className="w-full px-4 py-3 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                Brand or display name (optional)
              </label>
              <input
                type="text"
                value={formData.brandName}
                onChange={(e) => setFormData((prev) => ({ ...prev, brandName: e.target.value }))}
                placeholder="Your shop or brand name"
                maxLength={60}
                className="w-full px-4 py-3 text-sm"
              />
              <p className="mt-1 text-xs text-[var(--soft)]">This is the name buyers see on your profile and listings.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                <Mail className="inline w-4 h-4 mr-1 text-[var(--main)]" />
                Email Address
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="Enter your email"
                className="w-full px-4 py-3 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                <Phone className="inline w-4 h-4 mr-1 text-[var(--main)]" />
                Phone Number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-32 shrink-0 px-2.5 py-3 text-sm"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phone: e.target.value.replace(/[^\d\s-]/g, ''),
                    }))
                  }
                  placeholder="911 234 567"
                  className="min-w-0 flex-1 px-4 py-3 text-sm"
                  required
                />
              </div>
              <p className="mt-1 text-xs text-[var(--soft)]">
                Used for account verification and contact
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                <Lock className="inline w-4 h-4 mr-1 text-[var(--main)]" />
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Create a password (min 8 chars)"
                  className="w-full px-4 py-3 pr-12 text-sm"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--soft)] hover:text-[var(--main)] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--soft)] mb-2">
                <Lock className="inline w-4 h-4 mr-1 text-[var(--main)]" />
                Confirm Password
              </label>
              <input
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                placeholder="Confirm your password"
                className="w-full px-4 py-3 text-sm"
                minLength={8}
                required
              />
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--card)]/70 p-4">
              <div className="flex items-start">
                <input
                  type="checkbox"
                  id="showPhone"
                  checked={formData.showPhoneToNonPremium}
                  onChange={(e) => setFormData((prev) => ({ ...prev, showPhoneToNonPremium: e.target.checked }))}
                  className="mt-1 h-4 w-4 accent-[var(--main)] cursor-pointer"
                />
                <label htmlFor="showPhone" className="ml-3 block text-sm text-[var(--ink)] cursor-pointer">
                  <span className="font-medium">Show my phone number to all users</span>
                  <p className="mt-1 text-[var(--soft)] text-xs">
                    Uncheck this to hide your phone number from public listings. This can be changed later in your profile settings.
                  </p>
                </label>
              </div>
            </div>

            <div className="text-sm text-[var(--soft)]">
              By creating an account, you agree to our{' '}
              <Link href="/privacy" className="text-[var(--main)] underline underline-offset-2 transition-colors">
                Privacy Policy
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full btn-primary flex items-center justify-center space-x-2 py-3 font-bold disabled:opacity-50"
            >
              <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
              {!loading && <ArrowRight className="w-5 h-5" />}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-[var(--soft)]">
          Already have an account?{' '}
          <Link href="/login" className="text-[var(--main)] font-medium hover:underline transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
