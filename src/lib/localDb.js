// Local dev database adapter: routes every db.entities.* call to Supabase so the
// app runs fully independent of the Base44 cloud backend.
// Needs VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY in .env.
// Wire-up: imported first in src/router.jsx and src/server.js.
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Base44 sort strings: "-created_date" → column created_date, descending.
const parseSort = (sort) => {
  if (!sort) return { column: "created_date", asc: false };
  const asc = !sort.startsWith("-");
  return { column: asc ? sort : sort.slice(1), asc };
};

// db.entities[Name] → a table handler backed by the supabase table (snake_case).
const toSnake = (s) => s.replace(/([a-z0-9])([A-Z])/g, (_, a, b) => a + "_" + b.toLowerCase()).toLowerCase();

function entityHandler(name) {
  const table = toSnake(name);
  return {
    async list({ sort, limit } = {}) {
      const { column, asc } = parseSort(sort);
      let q = supabase.from(table).select("*").limit(limit ?? 200);
      if (column) q = q.order(column, { ascending: asc, nullsFirst: false });
      const { data, error } = await q;
      if (error) throw new Error(`${table}.list: ${error.message}`);
      return { items: data ?? [] };
    },
    async filter(query = {}, { sort, limit } = {}) {
      const { column, asc } = parseSort(sort);
      let q = supabase.from(table).select("*").limit(limit ?? 200);
      for (const [k, v] of Object.entries(query)) {
        if (v === null || v === undefined) q = q.is(k, null);
        else q = q.eq(k, v);
      }
      if (column) q = q.order(column, { ascending: asc, nullsFirst: false });
      const { data, error } = await q;
      if (error) throw new Error(`${table}.filter: ${error.message}`);
      return { items: data ?? [] };
    },
    async get(id) {
      const { data, error } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(`${table}.get: ${error.message}`);
      return data;
    },
    async create(values) {
      const { data, error } = await supabase.from(table).insert(values).select().single();
      if (error) throw new Error(`${table}.create: ${error.message}`);
      return data;
    },
    async update(id, values) {
      const { data, error } = await supabase.from(table).update(values).eq("id", id).select().single();
      if (error) throw new Error(`${table}.update: ${error.message}`);
      return data;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw new Error(`${table}.delete: ${error.message}`);
      return {};
    },
    // No realtime in local dev; callers treat it as an optional enhancement.
    subscribe() {
      return () => {};
    },
  };
}

// Real auth backed by Supabase Auth (email/password; accounts are created by the
// admin in the dashboard/CLI, no public sign-up). Profile (full_name/role/job_role)
// comes from the app's "user" table, matched by the auth user's email.
let sessionCache = null;
let sessionLoaded = false;
let loadPromise = null;

function loadSession() {
  if (typeof window === "undefined") {
    // No browser persistence in SSR; treat as "no session".
    sessionLoaded = true;
    return Promise.resolve();
  }
  if (!loadPromise) {
    loadPromise = supabase.auth
      .getSession()
      .then(({ data }) => {
        sessionCache = data.session;
      })
      .catch(() => {
        sessionCache = null;
      })
      .then(() => {
        sessionLoaded = true;
      });
  }
  return loadPromise;
}

// Keep the sync cache current when a session is created, refreshed or revoked.
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((_event, session) => {
    sessionCache = session;
    sessionLoaded = true;
  });
}

const auth = {
  // Sync fast-path for a session already read; real gating happens in me(), which
  // always awaits the persisted-session load first (no first-load race).
  hasToken: () => (sessionLoaded ? !!sessionCache : false),
  isAuthenticated: async () => {
    await loadSession();
    return !!sessionCache;
  },
  async me() {
    await loadSession();
    const user = sessionCache?.user;
    if (!user) {
      const e = new Error("Not signed in");
      e.status = 401;
      throw e;
    }
    // Email users match by email; phone-OTP users have no email, match by phone.
    let profile = null;
    if (user.email) {
      const { data, error } = await supabase
        .from("user")
        .select("*")
        .eq("email", user.email)
        .maybeSingle();
      if (error) {
        const e = new Error(`user lookup: ${error.message}`);
        e.status = 500;
        throw e;
      }
      profile = data;
    }
    if (!profile && user.phone) {
      const { data, error } = await supabase
        .from("user")
        .select("*")
        .eq("phone", user.phone)
        .maybeSingle();
      if (error) {
        const e = new Error(`user lookup: ${error.message}`);
        e.status = 500;
        throw e;
      }
      profile = data;
    }
    if (!profile) {
      // Signed in at Supabase but not provisioned in the app's user table.
      const e = new Error("User is not registered in this app");
      e.data = { extra_data: { reason: "user_not_registered" } };
      throw e;
    }
    return {
      id: user.id,
      email: user.email,
      full_name: profile.full_name,
      role: profile.role,
      job_role: profile.job_role,
    };
  },
  async signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    sessionCache = data.session;
    sessionLoaded = true;
    return data;
  },
  // Google OAuth. Requires Google provider enabled in Supabase Dashboard → Auth → Providers.
  // The redirect URL must be configured in both Google Cloud Console and Supabase.
  async signInWithGoogle(returnTo) {
    const redirectTo = returnTo ? `${window.location.origin}/auth/callback?returnTo=${encodeURIComponent(returnTo)}` : `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) throw error;
    // The browser will redirect to Google; we never reach here.
  },
  // Phone auth (SMS OTP). Admin must ensure the user's phone column in the "user" table
  // matches the Supabase Auth phone (E.164 format, e.g., +639171234567).
  async sendPhoneOtp(phone) {
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) throw error;
    return { sent: true };
  },
  async verifyPhoneOtp(phone, token) {
    const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
    if (error) throw error;
    sessionCache = data.session;
    sessionLoaded = true;
    return data;
  },
  // Email OTP (magic link / in-band code via Supabase SMTP). Used as the fallback when
  // SMS providers are unavailable (e.g. Twilio trials not supported in PH).
  async sendEmailOtp(email) {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw error;
    return { sent: true };
  },
  async verifyEmailOtp(email, token) {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) throw error;
    sessionCache = data.session;
    sessionLoaded = true;
    return data;
  },
  async resetPasswordRequest(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  },
  async logout() {
    await supabase.auth.signOut();
    sessionCache = null;
    sessionLoaded = true;
    window.location.assign("/login");
  },
  // Complete a password-reset link. The reset email (from resetPasswordRequest)
  // lands on /reset-password carrying the recovery code; exchange it, then set the
  // new password. Requires the Supabase PKCE recovery flow to be enabled.
  async resetPassword({ resetToken, newPassword }) {
    const { error } = await supabase.auth.exchangeCodeForSession(resetToken);
    if (error) throw error;
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) throw updateError;
  },
  redirectToLogin(url) {
    const search = url ? `?returnTo=${encodeURIComponent(url)}` : "";
    window.location.assign(`/login${search}`);
  },
  // Base44-only token sink; no-op under Supabase Auth.
  setToken: () => {},
};

export const localDb = {
  auth,
  entities: new Proxy(
    {},
    { get: (_t, name) => (typeof name === "string" ? entityHandler(name) : undefined) },
  ),
  integrations: { Core: { UploadFile: async () => ({ file_url: "" }) } },
};

globalThis.__B44_DB__ = localDb;
