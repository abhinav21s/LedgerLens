# LedgerLens parser and skill

Node.js 22.18+ runs the parser and distributed scripts. Building requires npm, and creating the ZIP also requires Python 3. Run these commands from the repository root.

```sh
npm install
npm run build:parser
npm run test:parser
npm run benchmark:parser
npm run build:skill
npm run test:skill
npm run package:skill
```

The complete standalone folder is `skill/`. Copy it anywhere and run `node scripts/parser.cjs --input examples/sample.txt --format json` from inside it. Compressing that folder also produces a standalone distribution. After changing the shared parser, rerun `npm run package:skill` and commit the refreshed scripts and examples together with their sources. Building uses esbuild to include the shared engine inside each script and checks all remaining imports against a Node built-in allowlist.

The generated package is `dist/ledgerlens-skill-v2.0.0.zip`. Packaging validates metadata and a fixed file manifest, extracts the ZIP, then executes each script alone in a separate temporary directory. The process needs no marketplace account. Submit the ZIP manually.

## Run it

```sh
node skill/scripts/parser.cjs --input skill/examples/statement.txt --format json
node skill/scripts/parser.cjs --input skill/examples/statement.txt --validate
node skill/scripts/parser.cjs --input skill/examples/statement.csv --summary
node skill/scripts/parser.cjs --stdin --date-format DMY --format csv
```

The parser writes results to stdout and diagnostics to stderr. Review flags are data in the default mode. Invalid options, invalid JSON and strict-mode review failures exit with code 2. The analytics and export scripts consume the complete parser JSON on stdin.

## Architecture and API

`packages/parser/src` is the source of truth. The input reader finds labelled columns or reconstructs text rows. The normalizers validate calendar dates and convert monetary strings into exact minor units. Extraction retains source evidence. Reconciliation establishes order and direction before scoring, duplicate analysis and spending summaries. All calculations use integer minor units. JSON preserves amounts as decimal strings.

`npm run build:parser` compiles the library and generates the backend bundle and declarations in `backend/lib`. These files are checked in so existing backend-only deployments can use the shared parser with their existing install and build commands. Regenerate them after source changes.

The authenticated `POST /api/transactions/parse` accepts `{ "text": "...", "options": {} }` and returns a complete preview without writing transactions. The existing `POST /api/transactions/extract` persists one record in the user's organization and returns its original numeric response shape. Its compatibility adapter retains DMY interpretation, unsigned debit defaults and zero for unavailable balances. Inputs missing a usable date or amount return HTTP 400. Use the preview endpoint for multiple rows, explicit uncertainty and precision-safe values.

Pass parser options to `parseStatement(text, options)` or the preview endpoint. Options include currency, date order, input format, chronological order, masking, strict validation, minimum confidence, confidence weights, anomaly threshold, merchant mappings, category overrides and detection switches. `fromDate` and `toDate` limit detailed spending statistics. Statement totals and reconciliation always cover the full input.

## Verification and scope

The regression suite includes the three original web examples, ten synthetic institution-specific column mappings and a separate 10,500-row labelled evaluation across fifteen layouts. Evaluation asserts every transaction's date, direction and amount. The benchmark checks unique synthetic CSV rows against integer-generated expected values and reports elapsed time and process peak RSS. Bank adapters recognize a named heading and supported columns. This does not establish coverage across editions of real bank statements.

The parser expects one account per statement. A text statement with missing delimiters or ambiguous fields can require a labelled table or a confirmed date order. Supply explicit currency codes when symbols are ambiguous. Native documents require conversion to text. Anomaly flags and confidence scores support human review. The standalone scripts process local input without external services.

See the [benchmark report](benchmarks.md), [skill documentation](../../skill/SKILL.md), [listing copy](../../skill/LISTING.md) and [Agensi packaging guidance](https://www.agensi.io/docs/packaging).
