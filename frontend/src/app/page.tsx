"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  FileScan,
  ListChecks,
  Layers3,
  ScanLine,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { LensArt } from "@/components/lens-art";
import { SamplePreview } from "@/components/sample-preview";
const steps = [
  {
    icon: FileScan,
    title: "Capture the source",
    body: "Paste a transaction as it appears on your statement, with its original dates, amounts and references.",
  },
  {
    icon: ListChecks,
    title: "Read the details",
    body: "See the transaction date, description, signed amount and running balance in a consistent format.",
  },
  {
    icon: Layers3,
    title: "Build your ledger",
    body: "Save extracted records to your organization’s workspace and browse your transaction history.",
  },
];
export default function Home() {
  const { status } = useSession();
  const signed = status === "authenticated";
  const href = signed ? "/dashboard" : "/register";
  return (
    <>
      <header className="site-nav" id="top">
        <div className="nav-inner">
          <Brand />
          <nav className="nav-links" aria-label="Page sections">
            <a href="#workflow">Workflow</a>
            <a href="#example">Sample ledger</a>
          </nav>
          <div className="nav-actions">
            {!signed && (
              <Link className="signin-link" href="/login">
                Sign in
              </Link>
            )}
            <Link href={href} className="btn dark compact">
              {signed ? "Workspace" : "Get started"} <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </header>
      <main>
        <section className="hero section-wrap">
          <div className="hero-copy intro">
            <p className="eyeline">
              <span />
              Bank statement parser
            </p>
            <h1>
              Your statements,
              <br />
              <em>in focus.</em>
            </h1>
            <p className="lead">
              Turn bank statement text into structured transactions. Review the
              details and keep a clear record in your workspace.
            </p>
            <div className="actions">
              <Link href={href} className="btn dark">
                {signed ? "Open workspace" : "Create a workspace"}{" "}
                <ArrowRight size={17} />
              </Link>
              <a className="text-action" href="#example">
                Explore the sample <ArrowDown size={15} />
              </a>
            </div>
          </div>
          <div className="hero-art intro">
            <div className="art-header">
              <span className="micro">
                <i /> Sample statement
              </span>
              <ScanLine size={21} />
            </div>
            <LensArt />
            <div className="art-footer">
              <span>December statement · INR</span>
              <span className="signal" aria-hidden="true">
                ▁▃▅▇▅▃▂
              </span>
            </div>
          </div>
        </section>
        <div className="workflow-band" id="workflow">
          <section className="section-wrap workflow">
            <div className="section-title">
              <div>
                <p className="eyeline">
                  <span />
                  The workflow
                </p>
                <h2>From text to transactions.</h2>
              </div>
            </div>
            <div className="steps">
              {steps.map(({ icon: Icon, title, body }) => (
                <article key={title}>
                  <div className="step-icon">
                    <Icon size={24} />
                  </div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
        <SamplePreview />
      </main>
      <footer className="site-footer">
        <Brand />
        <span>Bank statement workspace</span>
        <a href="#top">Back to top ↑</a>
      </footer>
    </>
  );
}
