"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { ArrowRight, AlertCircle, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { login } from "@/lib/auth";
import ThemeSwitch from "@/components/ThemeSwitch";
import Brand from "@/components/layout/Brand";
import PacificCrossing from "@/components/pacific/PacificCrossing";
import "./login.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/documents");
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 401 || status === 400 || status === 403) {
        setError("Check your email and password and try again.");
      } else if (status === 429) {
        setError("Too many sign-in attempts. Wait a moment and try again.");
      } else if (err instanceof DOMException && (err.name === "SecurityError" || err.name === "QuotaExceededError")) {
        setError("Allow this site to store data in your browser, then try again.");
      } else {
        setError("We couldn’t reach the sign-in service. Please try again in a moment.");
      }
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <section className="login-illustration" aria-label="Pacific Crossing">
        <PacificCrossing login />
        <Brand />
      </section>
      <section className="login-panel" aria-labelledby="login-title">
        <ThemeSwitch />
        <div className="sign-in">
          <h1 id="login-title">Sign in to Fixyee</h1>
          <p>Use your work email to access your warranties.</p>
          <form onSubmit={onSubmit} aria-busy={loading} onChange={() => setError("")}>
            <label htmlFor="email">Email address</label>
            <div className="login-field">
              <Mail size={18} aria-hidden />
              <input id="email" name="email" type="email" autoComplete="username" readOnly={loading} required value={email}
                placeholder="you@company.com" onChange={e => setEmail(e.target.value)} />
            </div>
            <label htmlFor="password">Password</label>
            <div className="login-field">
              <LockKeyhole size={18} aria-hidden />
              <input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password"
                required readOnly={loading} value={password} placeholder="Your password" onChange={e => setPassword(e.target.value)} />
              <button type="button" className="icon-button" aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {error && <div role="alert" className="notice"><AlertCircle size={18} />{error}</div>}
            <button type="submit" className="action" disabled={loading}>
              {loading ? <>Signing in… <Loader2 className="animate-spin" size={18} /></> : <>Sign in <ArrowRight size={18} /></>}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
