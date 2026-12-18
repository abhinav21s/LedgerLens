"use client";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Braces,
  FileText,
  Table2,
} from "lucide-react";
const entries = [
  {
    date: "18 Dec 2026",
    merchant: "Salary credit",
    type: "Credit",
    amount: "+₹50,000.00",
    balance: "₹75,000.00",
  },
  {
    date: "18 Dec 2026",
    merchant: "Swiggy",
    type: "Debit",
    amount: "−₹450.00",
    balance: "₹74,550.00",
  },
  {
    date: "19 Dec 2026",
    merchant: "Netflix",
    type: "Debit",
    amount: "−₹649.00",
    balance: "₹73,901.00",
  },
];
export function SamplePreview() {
  const [view, setView] = useState("ledger");
  return (
    <section id="example" className="demo section-wrap">
      <div className="section-title">
        <div>
          <p className="eyeline">
            <span />
            Sample workspace
          </p>
          <h2>Inside the ledger.</h2>
        </div>
        <p>
          Switch between the original statement and its extracted transactions.
        </p>
      </div>
      <div className="demo-window">
        <div className="demo-top">
          <span className="file-title">
            <FileText size={17} /> December statement
          </span>
          <div className="switcher">
            {[
              ["source", "Source text"],
              ["ledger", "Parsed ledger"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
              >
                {id === "source" ? <Braces size={15} /> : <Table2 size={15} />}{" "}
                {label}
              </button>
            ))}
          </div>
        </div>
        {view === "source" ? (
          <pre className="source-demo">
            {
              "Opening Balance: INR 25000.00\n18/12/2026 SALARY CR 50000.00 75000.00\n18/12/2026 UPI/SWIGGY DR 450.00 74550.00\n19/12/2026 NETFLIX DR 649.00 73901.00\nClosing Balance: INR 73901.00"
            }
          </pre>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Date",
                    "Description",
                    "Direction",
                    "Amount",
                    "Balance",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((r) => (
                  <tr key={r.merchant}>
                    <td>{r.date}</td>
                    <td>
                      <strong>{r.merchant}</strong>
                    </td>
                    <td>
                      <span
                        className={
                          "tag " +
                          (r.type === "Credit" ? "positive" : "neutral")
                        }
                      >
                        {r.type === "Credit" ? (
                          <ArrowDownLeft size={13} />
                        ) : (
                          <ArrowUpRight size={13} />
                        )}{" "}
                        {r.type}
                      </span>
                    </td>
                    <td className="numeric">{r.amount}</td>
                    <td className="numeric">{r.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
