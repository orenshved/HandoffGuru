# Portable Project Handoff format 1.2

A package is a UTF-8 directory with a single manifest. It is readable with an ordinary text viewer. SHA-256 covers exact bytes, including line endings. Format 1.2 seals a fixed package-local `.gitattributes` rule for all descendants so Git preserves these bytes on checkout. The source project keeps its own checkout policy.

| Layer | Entry | Purpose |
| --- | --- | --- |
| 0 | START_HERE.md | Trust boundary, manual import and routing |
| 1 | COMPACT.md | Standalone orientation, prioritized active work, coverage and pointers |
| 2 | WORK.md, TRANSFER_REPORT.md | Operational records, verification, losses, reconciliation and next actions |
| 3 | INDEX.md | Searchable current and historical record IDs, decisions, components, records of user feedback and source locations |
| 4 | records/ledger.json, artifacts/ | Canonical append-only records and selected original material |
| Inventory | manifest.json | Version, project and package identities, lineage, time, source environment, scenario, scope, checkpoint, artifacts, checksums, coverage, sensitivity, dependencies, capabilities, compatibility, entry points and readiness |

The [manifest](schemas/v1/manifest.schema.json), [ledger](schemas/v1/ledger.schema.json), [record](schemas/v1/record.schema.json), [artifact](schemas/v1/artifact.schema.json), [environment](schemas/v1/environment.schema.json) and [input brief](schemas/v1/brief.schema.json) use JSON Schema Draft 2020-12. Resolve references against bundled sibling files. Schema IDs are offline identifiers. The helper interprets the closed vocabulary used in these trusted schemas. It never loads a schema named by an incoming package.

## Identity, records and evidence

Project IDs are assigned once and reused across machines. A record ID denotes one immutable statement or revision. A topic groups revisions of the same question and kind. Each record includes its title, body, work status, basis and source IDs. Optional links join tasks, requirements, feedback, capabilities, components and decisions. A decision stores rationale, timing, alternatives, approval, implications and reconsideration. A capability identifies an abstract operation, implementations and a fallback. An operation identifies an external action, its current owner, transfer status and idempotency information. See the schemas for exact enums and optional fields.

Record the strongest supported basis: observed, user-stated, user-approved, tool-verified, agent-claim, inferred, unverified, contradictory, superseded or unknown. Unknowns can have an empty source list. A user or observed fact requires a source ID. A source can be a project file, scoped citation or HTTPS reference. Record the location, sensitivity, availability, note and transfer clearance. Include a date, page, line, artifact version or authorized message locator where possible. An actual copied document can corroborate a claim. A citation alone establishes only attributed provenance.

File observations include byte length and SHA-256 when available. Storage is included, parent, reference or missing. The manifest gives the original path. Included artifacts live in an ID-specific directory with their original basename. A record may link to more than one source, including contradictory evidence. Historical observations keep their original identities. Add a new source ID for a different version of an original file.

The package ID hashes a compact JSON serialization of all manifest properties except the package ID itself. Object keys are sorted recursively using JavaScript UTF-16 lexical ordering. Array order is retained. Encode as UTF-8 without a trailing newline. The checkpoint separately hashes project, scope, environment, artifact observations without their storage field, and the canonical ledger. Files and generated Markdown use exact-byte hashes. The manifest is sealed through its package ID. The ledger is part of the file inventory.

## Lineage, comparison and migration

A child records its immediate parent ID and ordered ancestor IDs. The full semantic ledger and source catalog travel with each generation. Append records and use explicit supersession on the same kind and topic. Replace two competing heads only with an explicit record that cites both. An identical ID and identical contents deduplicate. A conflicting reuse fails. A comparison reports ancestry, changed evidence, regressions, unresolved work and concurrent heads. It writes neither package.

Context-only exports carry metadata and references. Incremental children reference unchanged payloads through the immediate parent and include newly selected copies. Supply all needed ancestors to import. Self-contained children materialize available authorized bytes. A missing required artifact or capability can still block the requested transfer. Materialize a thin chain with UPDATE and `--level self-contained`; supply the parent and needed bases. A new full checkpoint is transport compaction. Canonical decisions, provenance and superseded records remain in the ledger. Active Markdown views omit superseded entries from the immediate work queue. The historical index retains them.

Writers emit 1.2. Readers also accept 1.0 and 1.1 and verify their original assessments and views. The [1.0 manifest](schemas/v1/manifest-1.0.schema.json) uses a fixed compact budget of 900. From 1.1 the stored contextBudget is required. The optional 1.2 packageDirectory field records the package location relative to the project root. An in-project package uses that location for Git comparison only when the checked package actually occupies it. Migrate by validating the original and creating a child with the same project ID. Unknown versions produce INVALID.

## Validation, budgets and portability

The validator checks schema constraints, ID uniqueness, local references, earlier supersession targets, contradictory live heads, derived Markdown, package membership and payload hashes. Critical gaps or unresolved discrepancies dominate the verdict. READY_WITH_LIMITATIONS identifies noncritical gaps or checks that require the receiving environment. A blocked package can preserve important records. INVALID means structural, security or integrity checks failed. Review the evidence and reason for each assessment. No aggregate percentage is computed.

Use forward slashes, NFC filenames and unique paths across case-insensitive filesystems. Portable payload paths exclude hidden names, dot segments, reserved devices, controls, absolute paths and Windows-specific separators or streams. The fixed root `.gitattributes` is a format-owned exception. A project file locator may start with `.ai/`, `.claude/`, `.agents/`, or `.codex/` for explicitly selected project material. Reviewed Markdown and plain text there can be copied, and ordinary configuration can be referenced by hash. Private harness stores and sensitive files remain excluded. Relative paths may contain ordinary Hebrew and other Unicode letters.

Limits are 8 MiB per copied file, 2 MiB per JSON manifest, brief or ledger, 48 MiB of package content, 512 entries including directories and depth 12. A portable path is at most 220 UTF-16 code units. A receiver can supply 16 ancestors with up to 96 MiB of combined inventoried payload. Larger projects can use smaller delegated packages and independently permissioned references. The compact view budgets roughly four UTF-16 code units per estimated token, from 160 to 32,000. Actual model tokenization varies substantially with language and content. The compact view states how many full records fit.

Original artifacts are limited to reviewed supported formats. Plain UTF-8 documents, PNG, JPEG and WAV can travel as originals. Supported source languages travel as byte-identical text attachments with an added .txt suffix. For example, count.mjs becomes artifacts/E-code/count.mjs.txt. The locator preserves its original name. Executable binaries, shell scripts, archives, databases and active document formats require a reference or a separately reviewed inert excerpt. An oversized file selected by reference may have an unmeasured digest. Store a precise note explaining how to obtain it and why substitution affects continuation. External verification is a dated author claim until confirmed at the destination. No network request is part of validation.

## Adapter contract

Generic and Codex share the environment schema and explicit source allowlist. Generic discovers root-level project markers and optional local Git measurements. Codex adds project-local AGENTS files, skill directories, agent definitions and config markers. Neither scans user-wide harness stores. For a new adapter, return the same environment structure from a bounded, read-only probe. Record inaccessible observations, map implementations to abstract operations and use a reviewed brief for semantic interpretation. A new adapter must ship positive and unavailable-capability fixtures and an updated compatibility entry before claiming support.
