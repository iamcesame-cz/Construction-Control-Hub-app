const db = globalThis.__B44_DB__ || { auth: {} };

import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { safeReturnTo } from "@/lib/authReturnTo";
import { supabase } from "@/lib/localDb";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

function AuthCallback() {
  const returnTo = safeReturnTo();

  useEffect(() => {
    // Explicit PKCE exchange (same pattern as resetPassword's exchangeCodeForSession):
    // the auto detectSessionInUrl exchange races with this check and can redirect
    // to /login?error before the session lands.
    const checkSession = async () => {
      const params = new URLSearchParams(window.location.search);
      const oauthError = params.get("error_description") || params.get("error");
      if (oauthError) {
        window.location.href = `/login?error=${encodeURIComponent(oauthError)}`;
        return;
      }
      const code = params.get("code");
      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        await db.auth.isAuthenticated();
        window.location.href = returnTo;
      } catch (err) {
        console.error("Auth callback error:", err);
        window.location.href = `/login?error=${encodeURIComponent(err.message || "Authentication failed")}`;
      }
    };
    checkSession();
  }, [returnTo]);

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand border-t-transparent mx-auto mb-4" />
        <p className="text-slate-600">Completing sign-in…</p>
      </div>
    </div>
  );
}