const db = globalThis.__B44_DB__ || { auth: {} };

import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { safeReturnTo } from "@/lib/authReturnTo";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

function AuthCallback() {
  const returnTo = safeReturnTo();

  useEffect(() => {
    // The Supabase client will handle the code exchange automatically
    // when the page loads with the ?code= parameter from the OAuth redirect.
    // We just need to wait for the session to be established, then redirect.
    const checkSession = async () => {
      try {
        // This will complete the PKCE flow if there's a code in the URL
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