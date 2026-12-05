"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AppEnvConfig } from "@/lib/app-env";

interface DemoCredentials {
  email: string;
  password: string;
}

interface Props {
  redirectTo: string;
  envConfig: AppEnvConfig;
  /** 僅在伺服器端驗證為 DEV 開發環境時才傳入，其餘環境一律為 null */
  demoCredentials: DemoCredentials | null;
}

export function AdminLoginClient({
  redirectTo,
  envConfig,
  demoCredentials,
}: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          rememberMe,
        }),
      });

      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };

      if (!res.ok || !data.authenticated) {
        setErrorMsg(data.error || "帳號或密碼不正確，請重新確認後再試。");
        return;
      }

      router.replace(redirectTo || "/");
      router.refresh();
    } catch {
      setErrorMsg("無法連線至驗證伺服器，請檢查網路狀態後再試。");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDevCredentials = () => {
    if (!demoCredentials) return;
    setEmail(demoCredentials.email);
    setPassword(demoCredentials.password);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF9F6] text-[#1C1917] flex flex-col items-center justify-center px-5 py-14 sm:py-16 relative overflow-hidden">
      {/* 極簡宣紙美術館裝飾細線 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1C1917] via-[#9A3412] to-[#1C1917]"
      />

      <div className="w-full max-w-[460px] space-y-7">
        {/* 頂部安全隔離徽章＋目前四階段環境標示 */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-semibold tracking-wider ${envConfig.lightBadgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${envConfig.dotClass}`} />
            {envConfig.label}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#9A3412]/30 bg-[#9A3412]/8 px-3.5 py-1 text-[11px] font-medium tracking-[0.12em] text-[#9A3412]">
            INTERNAL OPS ONLY
          </span>
        </div>

        {/* 中央極簡美術館風格登入卡片 */}
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-[0_14px_40px_-18px_rgba(28,25,23,0.14)] overflow-hidden">
          {/* 卡片標頭 */}
          <div className="border-b border-[#E7E5E4] bg-[#FAF9F6]/70 px-8 sm:px-10 pt-10 pb-8 text-center space-y-3.5">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-[5px] bg-[#9A3412] text-[#FAF9F6] font-serif-gallery text-xl font-semibold tracking-wider shadow-xs">
              墨
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif-gallery text-2xl font-semibold tracking-[0.08em] text-[#1C1917]">
                墨境｜管理員營運中樞
              </h1>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#78716C]">
                MOJING ADMIN CONSOLE · AUTHENTICATION
              </p>
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed max-w-xs mx-auto pt-1">
              請使用授權之管理員或策展團隊帳號登入，以存取銀行匯款核帳、防掉包審核與人員權限中心。
            </p>
          </div>

          {/* 登入表單 */}
          <form
            onSubmit={handleSubmit}
            className="px-8 sm:px-10 py-8 sm:py-9 space-y-6"
          >
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 flex items-start gap-2.5"
              >
                <span aria-hidden="true" className="shrink-0 mt-0.5">
                  ⚠
                </span>
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="admin-login-email"
                className="block text-xs font-medium text-[#1C1917]"
              >
                管理員電子信箱（Email）
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="請輸入授權管理員電子信箱"
                className="w-full rounded-xl border border-[#D6D3D1] bg-[#FAF9F6] px-4 py-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="admin-login-password"
                className="block text-xs font-medium text-[#1C1917]"
              >
                登入密碼（Password）
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="請輸入管理員密碼"
                  className="w-full rounded-xl border border-[#D6D3D1] bg-[#FAF9F6] pl-4 pr-12 py-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 3l18 18M10.58 10.58a2 2 0 102.83 2.83M9.88 5.09A9.77 9.77 0 0112 5c5 0 9.27 3.11 11 7.5a11.82 11.82 0 01-4.17 5.19M6.61 6.61A11.83 11.83 0 001 12.5C2.73 16.89 7 20 12 20a9.77 9.77 0 004.12-.91"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.04 12.32a1.01 1.01 0 010-.64C3.78 7.26 7.6 4.5 12 4.5s8.22 2.76 9.96 7.18a1.01 1.01 0 010 .64C20.22 16.74 16.4 19.5 12 19.5s-8.22-2.76-9.96-7.18z"
                      />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2.5 text-xs text-[#57534E] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#9A3412]"
                />
                <span>保持登入狀態（7 天）</span>
              </label>

              <span className="text-[11px] font-mono text-[#A8A29E]">
                HttpOnly JWT
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#1C1917] py-3.5 text-sm font-medium tracking-wider text-[#FAF9F6] hover:bg-[#9A3412] disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
            >
              {submitting ? "驗證管理員身分中..." : "登入管理後台"}
            </button>
          </form>
        </div>

        {/* 僅在 DEV 開發環境（非 production）由伺服器端注入，其餘環境直接回傳 null 徹底排除 DOM 渲染 */}
        {demoCredentials ? (
          <div className="rounded-2xl border border-[#E7E5E4] bg-white px-6 py-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#9A3412]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9A3412]" />
                DEV 本機測試帳密（僅開發版顯示）
              </span>
              <button
                type="button"
                onClick={handleFillDevCredentials}
                className="rounded-full border border-[#9A3412]/40 bg-[#9A3412]/10 px-3 py-1 text-[11px] font-medium text-[#9A3412] hover:bg-[#9A3412] hover:text-white transition-colors cursor-pointer"
              >
                填入預設測試管理員帳密
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] px-3.5 py-2.5 text-xs">
              <div>
                <p className="text-[10px] text-[#78716C]">電子信箱 (Email)</p>
                <p className="font-mono font-medium text-[#1C1917] select-all mt-0.5">
                  {demoCredentials.email}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#78716C]">密碼 (Password)</p>
                <p className="font-mono font-medium text-[#1C1917] select-all mt-0.5">
                  {demoCredentials.password}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <p className="text-center text-[11px] text-[#A8A29E]">
          © 2026 墨境當代藝術畫廊 · 未經授權禁止存取
        </p>
      </div>
    </div>
  );
}
