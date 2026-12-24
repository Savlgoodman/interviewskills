import React, { useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { loginWithPassword } from './api';

interface LockScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUnlocked: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export default function LockScreen({
  theme,
  onToggleTheme,
  onUnlocked,
  canInstallPwa,
  onInstallPwa,
}: LockScreenProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await loginWithPassword(trimmed);
      setPassword('');
      onUnlocked();
    } catch (err: any) {
      setErrorMsg(err?.message || '访问密码错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full overflow-y-auto flex flex-col justify-between bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors pt-safe pb-safe relative">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full bg-indigo-500/15 dark:bg-indigo-500/20 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[380px] h-[280px] rounded-full bg-cyan-500/10 dark:bg-cyan-500/15 blur-3xl" />
      </div>

      {/* Top Subtle Utility Bar */}
      <div className="relative z-10 max-w-md w-full mx-auto px-5 pt-4 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 backdrop-blur-md">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>单密码门禁保护中</span>
        </div>

        <div className="flex items-center gap-2">
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/85 dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 text-indigo-600 dark:text-indigo-300 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>安装应用</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-amber-300 shadow-2xs cursor-pointer"
            title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Center Glassmorphic Unlock Card */}
      <div className="relative z-10 w-full max-w-[400px] mx-auto px-5 my-auto py-6">
        <div className="rounded-3xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/90 dark:border-white/12 shadow-xl shadow-slate-900/5 dark:shadow-black/40 backdrop-blur-xl p-6 sm:p-7">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-3.5 relative">
              <Sparkles className="w-7 h-7 text-white" />
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 flex items-center justify-center">
                <Lock className="w-2.5 h-2.5 text-indigo-600 dark:text-cyan-400" />
              </span>
            </div>

            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              InterviewSkills
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              抖音「面试」收藏夹 × 多模态 Agent 共创知识库
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="iskill-access-pwd"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                平台访问密码
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="iskill-access-pwd"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="输入访问口令解锁全部功能..."
                  autoFocus
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200/90 dark:border-white/12 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl px-3.5 py-2.5 text-xs bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !password.trim()}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-cyan-600 disabled:opacity-50 text-white shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>正在验证口令...</span>
                </>
              ) : (
                <span>解锁进入知识库</span>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/5 text-[11px] text-slate-400 dark:text-slate-500 text-center leading-relaxed">
            未登录状态下所有数据接口与本地媒体流均已完全隔离。
            <br />
            服务端可通过 <code className="text-indigo-500 dark:text-indigo-300">iskill auth set-password</code> 设置口令。
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="relative z-10 pb-3 text-center text-[11px] text-slate-400 dark:text-slate-600">
        InterviewSkills PWA · 30 天安全会话免重复验证
      </div>
    </div>
  );
}
