import { parseArgs } from "node:util";
import { createReadStream } from "node:fs";
import { parseStatement } from "../packages/parser/src/index.ts";
import { exportResult } from "../packages/parser/src/export.ts";
async function main() {
  const { values: v } = parseArgs({
    options: {
      input: { type: "string" },
      stdin: { type: "boolean" },
      format: { type: "string" },
      "date-format": { type: "string" },
      "input-format": { type: "string" },
      currency: { type: "string" },
      order: { type: "string" },
      "from-date": { type: "string" },
      "to-date": { type: "string" },
      summary: { type: "boolean" },
      validate: { type: "boolean" },
      duplicates: { type: "boolean" },
      mask: { type: "boolean" },
      strict: { type: "boolean" },
    },
  });
  if (Boolean(v.stdin) === Boolean(v.input))
    throw Error("Choose --stdin or --input FILE");
  const source = v.stdin ? process.stdin : createReadStream(v.input);
  const chunks = [];
  let size = 0;
  for await (const chunk of source) {
    size += chunk.length;
    if (size > (MODE === "parser" ? 16 : 256) * 1024 * 1024)
      throw Error("Input exceeds size limit");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const result =
    MODE === "parser"
      ? parseStatement(raw, {
          dateFormat: v["date-format"],
          inputFormat: v["input-format"],
          currency: v.currency,
          order: v.order,
          fromDate: v["from-date"],
          toDate: v["to-date"],
          maskSensitiveData: !!v.mask,
          strictMode: !!v.strict,
        })
      : JSON.parse(raw);
  if (
    !Array.isArray(result?.transactions) ||
    !Array.isArray(result?.summaries) ||
    !result.reconciliation
  )
    throw Error("Expected LedgerLens parser result");
  let out;
  if (MODE === "analytics")
    out = JSON.stringify(
      {
        summaries: result.summaries,
        reconciliation: result.reconciliation,
        duplicates: result.duplicates,
        recurringPayments: result.recurringPayments,
        anomalies: result.anomalies,
      },
      null,
      2,
    );
  else if (v.summary || v.validate || v.duplicates)
    out = JSON.stringify(
      v.summary
        ? result.summaries
        : v.validate
          ? result.reconciliation
          : result.duplicates,
      null,
      2,
    );
  else out = exportResult(result, v.format ?? "json");
  process.stdout.write(out + "\n");
}
main().catch((e) => {
  process.stderr.write(
    (e instanceof SyntaxError
      ? "Malformed JSON"
      : e.code
        ? "Cannot read input"
        : e.message) + "\n",
  );
  process.exitCode = 2;
});
