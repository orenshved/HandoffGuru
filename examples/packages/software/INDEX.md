# Project index

## Project

Parcel Tally

Count accepted parcels from an offline CSV ledger.

Parser maintenance for the dispatch desk.

## Current records

### R-count · Count only accepted rows

requirement · approved · user-stated

Returned parcels never increment the accepted tally.

Evidence — E-spec

### C-parser · CSV parser

component · recorded · observed

The parser reads one row per line and normalizes final newlines.

Evidence — E-code

### T-edge · Verify empty input

task · planned · user-stated

Add the missing empty-ledger check and run the documented test command.

Acceptance — Empty input returns zero.

Evidence — E-spec

Related — R-count, C-parser

### V-base · Baseline example inspected

verification · planned · observed

One accepted and one returned parcel should produce 1. Execution remains pending.

Evidence — E-spec

### P-node · Node runtime

dependency · recorded · user-stated

Node.js 22 or later runs the local test command.

Evidence — E-spec

### A-read · Inspect local files

capability · recorded · observed

Need read access to the source project.

Required operation — file.read

Implementations — local filesystem

Fallback — Attach a reviewed source excerpt.

Evidence — E-spec

## Evidence and artifacts

- E-spec · internal · Dispatch desk acceptance sheet. — [artifacts/E-spec/requirements.md](<artifacts/E-spec/requirements.md>) (included, verified)
- E-code · internal · Reviewed parser source. The text attachment preserves the original bytes and original path. — [artifacts/E-code/count.mjs.txt](<artifacts/E-code/count.mjs.txt>) (included, verified)

## Superseded records

None recorded.
