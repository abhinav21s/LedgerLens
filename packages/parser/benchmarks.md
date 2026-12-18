# Synthetic parser benchmark

12th Gen Intel(R) Core(TM) i5-12450H · x64 · win32 · Node v22.18.0

Each size ran once in a fresh process. Wall time covers parsing and analytics. Peak RSS covers the entire process, including the labelled dataset. A deterministic integer generator supplies independent expected dates, amounts, directions and balances for labelled CSV rows. This workload contains unique references and no planted duplicates. Results describe this workload only.

| Rows | Time (ms) | Rows/s | Peak MiB | Exact rows | Balances verified | Rejected | Duplicate flags |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 30 | 3283 | 38 | 100 | 100 | 0 | 0 |
| 1000 | 86 | 11666 | 48 | 1000 | 1000 | 0 | 0 |
| 10000 | 549 | 18200 | 97 | 10000 | 10000 | 0 | 0 |
| 50000 | 1152 | 43402 | 164 | 50000 | 50000 | 0 | 0 |
| 100000 | 2701 | 37027 | 261 | 100000 | 100000 | 0 | 0 |
