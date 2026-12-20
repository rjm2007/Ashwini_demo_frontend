"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, AlertCircle, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { login } from "@/lib/auth";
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
      await login(email, password);
      router.push("/documents");
    } catch {
      setError("Sign-in failed. Check your email and password, then try again.");
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <PacificCrossing login />
      <Brand />
      <div className="login-copy">
        <div className="kicker">Truck warranty assistant</div>
        <h1>Know what’s <em>covered<span className="title-period">.</span></em></h1>
      </div>
      <section className="sign-in glass" aria-labelledby="login-title">
        <div className="eyebrow">Fixyee Warranty</div>
        <h2 id="login-title">Welcome back</h2>
        <p>Sign in to your workspace.</p>
        <form onSubmit={onSubmit}>
          <label htmlFor="email">Email address</label>
          <div className="login-field">
            <Mail size={18} aria-hidden />
            <input id="email" type="email" autoComplete="username" required value={email}
              placeholder="you@company.com" onChange={e => setEmail(e.target.value)} />
          </div>
          <label htmlFor="password">Password</label>
          <div className="login-field">
            <LockKeyhole size={18} aria-hidden />
            <input id="password" type={visible ? "text" : "password"} autoComplete="current-password"
              required value={password} placeholder="Enter your password" onChange={e => setPassword(e.target.value)} />
            <button type="button" className="icon-button" aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          {error && <div role="alert" className="notice"><AlertCircle size={18} />{error}</div>}
          <button type="submit" className="action" disabled={loading}>
            {loading ? <>Signing in… <Loader2 className="animate-spin" size={18} /></> : <>Sign in <ArrowRight size={18} /></>}
          </button>
        </form>
      </section>
    </main>
  );
}
