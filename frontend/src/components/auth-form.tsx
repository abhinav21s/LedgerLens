"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";
import { Brand } from "./brand";
import { LensArt } from "./lens-art";
import { apiFetch } from "@/lib/api";

export function AuthForm({ register = false }: { register?: boolean }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim(),
      password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      if (register) {
        const response = await apiFetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: String(form.get("name")).trim(),
            email,
            password,
          }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw Error(
            data.error || "Could not create your account. Please try again.",
          );
        }
      }
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!result || result.error)
        throw Error(
          register
            ? "Your account is ready. Please sign in to continue."
            : "The email or password was incorrect.",
        );
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not connect. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <aside className="auth-art">
        <Brand />
        <div className="auth-art-copy">
          <p className="eyeline">
            <span />
            Bank statement workspace
          </p>
          <h2>
            Your statements,
            <br />
            <em>in focus.</em>
          </h2>
        </div>
        <LensArt />
      </aside>
      <section className="auth-main">
        <Link href="/" className="back-link">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="auth-box intro">
          <div className="mobile-brand">
            <Brand />
          </div>
          <h1>{register ? "Create your account." : "Welcome back."}</h1>
          <p>
            {register
              ? "Set up your workspace to start building your ledger."
              : "Sign in to continue to your ledger."}
          </p>
          <form onSubmit={submit}>
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  placeholder="Your name"
                  required
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <label htmlFor="account-password">Password</label>
            <div className="password-field">
              <input
                id="account-password"
                type={visible ? "text" : "password"}
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={
                  register ? "At least 8 characters" : "Enter your password"
                }
                minLength={register ? 8 : undefined}
                required
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error && (
              <div role="alert" className="notice error">
                <AlertCircle size={17} />
                {error}
              </div>
            )}
            <button className="btn dark full" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle size={17} className="spin" /> Please wait
                </>
              ) : (
                <>
                  {register ? "Create account" : "Sign in"}
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to LedgerLens?"}{" "}
            <Link href={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
