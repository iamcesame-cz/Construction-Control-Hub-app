const db = globalThis.__B44_DB__ || { auth: {} };

import { Lock, LogIn, Mail, ArrowLeft } from "lucide-react";
import { useState } from "react";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthLink, SubmitButton, GoogleButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeReturnTo } from "@/lib/authReturnTo";

// The /login page. Email + password OR email OTP against Supabase Auth.
// Accounts are created by the admin (no public sign-up). ?returnTo= is where
// the visitor lands after signing in.
export function LoginPage() {
  const returnTo = safeReturnTo();
  const [mode, setMode] = useState("email"); // "email" | "code" | "code-otp"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitEmail(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await db.auth.signIn(email, password);
      window.location.href = returnTo;
    } catch (err) {
      setError(err.message || "Invalid email or password");
      setBusy(false);
    }
  }

  async function sendOtp(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await db.auth.sendEmailOtp(email);
      setMode("code-otp");
      setBusy(false);
    } catch (err) {
      setError(err.message || "Failed to send code");
      setBusy(false);
    }
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await db.auth.verifyEmailOtp(email, otp);
      window.location.href = returnTo;
    } catch (err) {
      setError(err.message || "Invalid code");
      setBusy(false);
    }
  }

  return (
    <AuthLayout icon={LogIn} title="Welcome back" subtitle="Log in to your account">
      <div className="mb-4 flex gap-1" role="tablist">
        <button
          role="tab"
          aria-selected={mode === "email"}
          onClick={() => { setMode("email"); setError(""); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            mode === "email" ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Mail className="mr-1.5 inline h-4 w-4" aria-hidden="true" /> Email
        </button>
        <button
          role="tab"
          aria-selected={mode === "code" || mode === "code-otp"}
          onClick={() => { setMode("code"); setError(""); setOtp(""); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            (mode === "code" || mode === "code-otp") ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Lock className="mr-1.5 inline h-4 w-4" aria-hidden="true" /> Code
        </button>
      </div>

      <AuthError>{error}</AuthError>

      {/* Email + password */}
      {mode === "email" && (
        <div className="space-y-4">
          <GoogleButton returnTo={returnTo} onError={setError} />
          <form onSubmit={submitEmail} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input id="login-email" type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 pl-10" required />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <AuthLink to="/forgot-password" returnTo={returnTo} className="text-xs text-primary hover:underline">
                  Forgot password?
                </AuthLink>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input id="login-password" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 pl-10" required />
              </div>
            </div>
            <SubmitButton busy={busy} busyLabel="Logging in...">
              Log in
            </SubmitButton>
          </form>
        </div>
      )}

      {/* Code request */}
      {mode === "code" && (
        <form onSubmit={sendOtp} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-code-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="login-code-email" type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 pl-10" required />
            </div>
            <p className="text-xs text-muted-foreground">We'll send a verification code to that email.</p>
          </div>
          <SubmitButton busy={busy} busyLabel="Sending code...">
            Send code
          </SubmitButton>
        </form>
      )}

      {/* OTP entry */}
      {mode === "code-otp" && (
        <form onSubmit={verifyOtp} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-otp">Verification code</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="login-otp" type="text" autoComplete="one-time-code" autoFocus placeholder="••••••" value={otp} onChange={(e) => setOtp(e.target.value)} className="h-12 pl-10 text-center text-2xl tracking-widest" required maxLength={6} />
            </div>
            <p className="text-xs text-muted-foreground">Sent to <span className="font-medium">{email}</span></p>
          </div>
          <SubmitButton busy={busy} busyLabel="Verifying...">
            Verify
          </SubmitButton>
          <button type="button" onClick={() => { setMode("code"); setError(""); setOtp(""); }} className="text-sm text-primary hover:underline">
            <ArrowLeft className="mr-1 inline h-3 w-3" aria-hidden="true" /> Change email
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Admin-created accounts only. Contact your administrator for access.
      </p>
    </AuthLayout>
  );
}
