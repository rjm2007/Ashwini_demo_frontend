"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { ArrowRight, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { login } from "@/lib/auth";
import ThemeSwitch from "@/components/ThemeSwitch";
import Brand from "@/components/layout/Brand";
import "./login.css";
import "./warranty.css";
import "./sign-in.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [help, showHelp] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError("");
    showHelp(false);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 401 || status === 400 || status === 403) {
        setError("Check your email and password and try again.");
      } else if (status === 429) {
        setError("Too many sign-in attempts. Wait a moment and try again.");
      } else if (
        err instanceof DOMException &&
        (err.name === "SecurityError" || err.name === "QuotaExceededError")
      ) {
        setError("Allow this site to store data in your browser, then try again.");
      } else {
        setError("We couldn’t reach the sign-in service. Please try again in a moment.");
      }
      setLoading(false);
    }
  }

  return (
    <main className="wa login wa-sign-in">
      <section className="login-illustration wa-landscape">
        <Brand />
        <div className="wa-highway" aria-hidden="true" />
      </section>
      <section className="login-panel" aria-labelledby="login-title">
        <ThemeSwitch />
        <div className="sign-in">
          <h1 id="login-title">Sign in</h1>
          <p>Use your work email to access Warranty AI.</p>
          <form onSubmit={onSubmit} aria-busy={loading} onChange={() => setError("")}>
            <label htmlFor="email">Email</label>
            <div className="login-field">
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                readOnly={loading}
                required
                value={email}
                placeholder="you@company.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="wa-password-row">
              <label htmlFor="password">Password</label>
              <button type="button" className="wa-link" aria-expanded={help} onClick={() => showHelp(!help)}>
                Forgot password?
              </button>
            </div>
            <div className="login-field">
              <input
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                required
                readOnly={loading}
                value={password}
                placeholder="Your password"
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {help && (
              <p className="wa-password-help" role="status">
                Contact your administrator to reset your password.
              </p>
            )}
            {error && (
              <div role="alert" className="notice">
                <AlertCircle size={18} />
                {error}
              </div>
            )}
            <button type="submit" className="wa-btn primary wide" disabled={loading}>
              {loading ? (
                <>
                  Signing in… <Loader2 className="animate-spin" size={18} />
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
