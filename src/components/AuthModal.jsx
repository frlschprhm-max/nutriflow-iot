import { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Play,
  ShieldCheck,
  Sparkles,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function AuthModal({ onBack, onAuthenticated, onEnterDemo }) {
  const [tab, setTab] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setFeedback({
        type: 'error',
        text: 'Masukkan email yang valid dan kata sandi minimal 6 karakter.',
      });
      return;
    }

    setLoading(true);
    setFeedback({ type: '', text: '' });

    try {
      if (tab === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data?.session) {
          onAuthenticated(data.session);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data?.session) {
          onAuthenticated(data.session);
        } else {
          setFeedback({
            type: 'success',
            text: 'Akun berhasil didaftarkan! Silakan cek inbox email Anda untuk verifikasi, lalu masuk.',
          });
          setTab('login');
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Terjadi kesalahan saat menghubungi server autentikasi Supabase.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-12">
      {/* Ambient blurs */}
      <div className="pointer-events-none fixed left-1/4 top-1/4 h-72 w-72 rounded-full bg-[#2fd9a0]/15 blur-[110px]" />
      <div className="pointer-events-none fixed bottom-1/4 right-1/4 h-80 w-80 rounded-full bg-[#4c7dff]/15 blur-[120px]" />

      <div className="w-full max-w-md">
        <button
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-slate-300 transition hover:border-[#7cf5c8]/40 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        <div className="bio-glass-strong relative overflow-hidden rounded-3xl p-7 shadow-2xl shadow-[#2fd9a0]/10 sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7cf5c8]/30 bg-[#7cf5c8]/10 text-[#7cf5c8] shadow-lg shadow-[#7cf5c8]/20">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              Portal Kontrol NutriFlow
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Autentikasi Supabase Cloud atau jelajahi langsung dengan Simulasi Demo.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setFeedback({ type: '', text: '' });
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                tab === 'login'
                  ? 'bg-gradient-to-r from-[#2fd9a0]/25 to-[#4c7dff]/25 text-white ring-1 ring-[#7cf5c8]/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LogIn className="h-4 w-4" />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setFeedback({ type: '', text: '' });
              }}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                tab === 'signup'
                  ? 'bg-gradient-to-r from-[#2fd9a0]/25 to-[#4c7dff]/25 text-white ring-1 ring-[#7cf5c8]/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Email Pengguna
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#7cf5c8]/60 focus:bg-white/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-3 pl-10 pr-11 text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#7cf5c8]/60 focus:bg-white/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Toggle visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {feedback.text && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  feedback.type === 'error'
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                    : 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="bio-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm disabled:opacity-60"
            >
              {loading
                ? 'Memproses Autentikasi...'
                : tab === 'login'
                ? 'Masuk ke Dashboard Real-Time'
                : 'Buat Akun Supabase'}
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-medium uppercase tracking-widest text-slate-500">
              atau akses instan
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {/* Demo Mode Button */}
          <button
            type="button"
            onClick={onEnterDemo}
            className="group flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#7cf5c8]/40 bg-[#7cf5c8]/10 px-4 py-3 text-sm font-semibold text-[#b9ffe6] transition hover:border-[#7cf5c8] hover:bg-[#7cf5c8]/20 hover:shadow-lg hover:shadow-[#7cf5c8]/20"
          >
            <Play className="h-4 w-4 fill-current transition-transform group-hover:scale-110" />
            Masuk sebagai Akun Demo (Lihat Simulasi)
          </button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7cf5c8]" />
            Terhubung ke Supabase Project &amp; mendukung simulasi offline penuh.
          </p>
        </div>
      </div>
    </div>
  );
}
