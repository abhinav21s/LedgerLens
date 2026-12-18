"use client";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
} from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  LogOut,
  FileScan,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Layers3,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { apiFetch } from "@/lib/api";

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  balanceAfter: number;
  confidence: number;
}
const samples = [
  [
    "Transfer",
    "11 Dec 2025 Transfer to John ₹1,250.00 debited Balance ₹5,000.00",
  ],
  ["Purchase", "12/11/2025 Groceries Store ₹2,999.00 Dr Balance ₹2,001.00"],
  ["Salary", "2025-12-10 Salary 50000.00 CR Balance 62458.73"],
];
const money = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<{ error: boolean; text: string } | null>(
      null,
    );
  const [rows, setRows] = useState<Transaction[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [fetching, setFetching] = useState(true),
    [loadError, setLoadError] = useState("");
  const request = useRef(0),
    field = useRef<HTMLTextAreaElement>(null);
  const fetchRows = useCallback(
    async (after?: string, signal?: AbortSignal) => {
      if (!token) return;
      const id = ++request.current;

      const path =
        "/api/transactions?limit=5" +
        (after ? "&cursor=" + encodeURIComponent(after) : "");
      const current = () => id === request.current && !signal?.aborted;
      return apiFetch(path, {
        signal,
        headers: { Authorization: "Bearer " + token },
      })
        .then(async (response) => {
          if (!response.ok) throw Error();
          const data = await response.json();
          if (!current()) return;
          setRows((prev) => (after ? [...prev, ...data.data] : data.data));
          setCursor(data.nextCursor ?? null);
          setLoadError("");
        })
        .catch(() => {
          if (current())
            setLoadError("Could not load your ledger. Please try again.");
        })
        .finally(() => {
          if (current()) setFetching(false);
        });
    },
    [token],
  );
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    const controller = new AbortController();
    if (token) void fetchRows(undefined, controller.signal);
    return () => controller.abort();
  }, [status, token, router, fetchRows]);
  function loadPage(after?: string) {
    setFetching(true);
    setLoadError("");
    void fetchRows(after);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!token || busy || !text.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/transactions/extract", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== "success")
        throw Error(data.error || "Could not extract this transaction.");
      setText("");
      setMessage({ error: false, text: "Transaction saved to your ledger." });
      await fetchRows();
    } catch (err) {
      setMessage({
        error: true,
        text:
          err instanceof Error
            ? err.message
            : "Could not connect to the ledger.",
      });
    } finally {
      setBusy(false);
    }
  }
  if (status !== "authenticated")
    return (
      <main className="loading-page">
        <Brand />
        <p role="status">Opening your workspace…</p>
      </main>
    );
  return (
    <>
      <header className="site-nav">
        <div className="nav-inner">
          <Brand />
          <div className="nav-actions">
            <span className="account-name">
              {session?.user?.name ?? "Your account"}
            </span>
            <button
              className="btn light compact"
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="workspace section-wrap">
        <p className="eyeline">
          <span />
          Workspace
        </p>
        <h1>Transaction ledger.</h1>
        <p className="workspace-lead">
          Extract a transaction and review your saved records.
        </p>
        <div className="desk-grid">
          <section className="desk-card">
            <div className="desk-title">
              <div className="step-icon">
                <FileScan size={22} />
              </div>
              <h2>Extract a transaction</h2>
            </div>
            <form onSubmit={save}>
              <label htmlFor="statement">Statement text</label>
              <textarea
                id="statement"
                ref={field}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setMessage(null);
                }}
                placeholder="Paste one transaction, including its date and amount…"
                rows={4}
                required
                disabled={busy}
              />
              <div className="sample-buttons">
                <span>Try a sample</span>
                {samples.map(([name, value]) => (
                  <button
                    key={name}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setText(value);
                      setMessage(null);
                      field.current?.focus();
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {message && (
                <p
                  role="status"
                  className={"notice " + (message.error ? "error" : "success")}
                >
                  {message.error ? (
                    <AlertCircle size={16} />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}{" "}
                  {message.text}
                </p>
              )}
              <button className="btn dark" disabled={!text.trim() || busy}>
                {busy ? (
                  <>
                    <LoaderCircle size={16} className="spin" /> Saving…
                  </>
                ) : (
                  <>
                    Extract and save <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </section>
          <aside className="desk-summary">
            <Layers3 size={29} />
            <h2>Ledger snapshot</h2>
            <dl>
              <div>
                <dt>Records loaded</dt>
                <dd>{rows.length}</dd>
              </div>
              <div>
                <dt>Average confidence</dt>
                <dd>
                  {rows.length
                    ? Math.round(
                        (rows.reduce((n, r) => n + r.confidence, 0) * 100) /
                          rows.length,
                      ) + "%"
                    : "—"}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
        <section className="ledger-history">
          <div className="section-title">
            <h2>Transaction history</h2>
            <History size={20} />
          </div>
          {loadError && (
            <div className="notice error" role="alert">
              {loadError}
              <button onClick={() => loadPage(cursor ?? undefined)}>
                Retry
              </button>
            </div>
          )}
          {rows.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Date",
                      "Description",
                      "Amount",
                      "Running balance",
                      "Confidence",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {new Date(r.date).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </td>
                      <td>
                        <strong>{r.description}</strong>
                      </td>
                      <td className="numeric">
                        <span
                          className={
                            "tag " + (r.amount >= 0 ? "positive" : "neutral")
                          }
                        >
                          {r.amount >= 0 ? (
                            <ArrowDownLeft size={13} />
                          ) : (
                            <ArrowUpRight size={13} />
                          )}{" "}
                          {money.format(r.amount)}
                        </span>
                      </td>
                      <td className="numeric">
                        {money.format(r.balanceAfter)}
                      </td>
                      <td>{Math.round(r.confidence * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <History size={24} />
              <p>
                {fetching
                  ? "Loading your records…"
                  : loadError
                    ? "Ledger unavailable"
                    : "Your saved transactions will appear here."}
              </p>
            </div>
          )}
          {cursor && (
            <button
              className="btn light load-more"
              disabled={fetching}
              onClick={() => loadPage(cursor)}
            >
              {fetching ? "Loading…" : "Load more transactions"}
            </button>
          )}
        </section>
      </main>
    </>
  );
}
