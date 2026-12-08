# Authoring and receiving workflows

## Select the transfer

Ask what the destination can already access. Prefer context-only when it shares the same workspace. Use an incremental child when it already has the base. Include approved originals when the receiver cannot reconstruct essential work from shared sources. An external source can keep a package blocked until the receiver independently obtains access.

| Situation or explicit profile | CLI input and scope |
| --- | --- |
| Same-model session restart | Default. Current task, accepted constraints, next verification. |
| Cross-model or cross-harness | `--target model` or `harness`. Spell out assumptions and map operations to actual destination tools. |
| Cross-machine or cross-OS | `--target machine` or `os`. Check names, runtime versions, data availability and local services. |
| Full migration or archival | `--target migration` or `archive`. Retain permitted originals, dependencies, build/recovery instructions and losses. |
| Subagent delegation | `delegate --task ID`. Include its linked records and evidence, explicitly shared constraints and supersession history. |
| Context exhaustion | `--target small --budget 400`. Paste the compact view plus the active task's evidence. |
| Incremental synchronization | `update --parent BASE`. Supply any earlier payload ancestors with repeated `--base`. |
| Emergency recovery | `--target recovery`. A critical gap also selects this profile automatically in the absence of a destination hint. |

Use `--profile` to select any exact enum in the brief schema and `--level context-only|incremental|self-contained` to override packaging. Destination differences can be comma-separated. The most consequential supplied difference determines the primary profile. Confirm uncertainty with the source inventory. The CLI can infer from a parent, delegated task, critical gap, or supplied destination differences. Harness names alone establish no capability.

## Inspect and extract

Run `node <skill>/scripts/handoff.mjs discover --project ROOT --adapter generic`. Add `--adapter codex` to locate project-local agent/skill markers. Review accessible user-supplied documents and visible, authorized conversation excerpts. Discover may show only a project marker. Open the relevant source within scope and record its locator. A successful build claim needs execution evidence, environment and date. If a repository, asset library or conversation is inaccessible, add a gap with its impact.

| Area | What to inspect and preserve |
| --- | --- |
| Identity and boundaries | Name, vision, audience, stakeholders, objectives, requirements, success measures, exclusions, phase, terminology and related projects. |
| User intent | Explicit instructions, recurring corrections, quality and style preferences, language, approvals and autonomy. Mark inferred preferences separately. |
| Decisions | Stable ID and topic, chronology, status, rationale, alternatives and rejection reasons, evidence, implications, approval and reconsideration condition. Link related requirements, artifacts, dependencies and superseded records. |
| Software | Reviewed Git state, branches/tags, stashes, staged/unstaged/untracked paths where relevant. Record selected file hashes, architecture, versions, manifests/locks, migrations, deployment evidence, APIs, hosting, procedures, tests and known defects. |
| Creative, research or editorial | Original approved/rejected art, palette, typography, layout and UX, voice and canon, characters, audio references, datasets, protocols, drafts and editorial decisions. Record why a reference matters and where it came from. If only a description can travel, record the substitution and its effect. |
| Work and interruptions | Active, completed and unstarted tasks, blocked approvals, failed attempts, workarounds and acceptance criteria. Include external operation IDs, unfinished commands, jobs, processes, locks, temporary files, ownership, agent assignments and independent status checks when relevant. |
| Capabilities | Inventory relevant skills, MCP servers, plugins, hooks, automations, CLI tools, browser or file access, databases, APIs, schedules, env names, permissions and execution restrictions. Record the required operation, source implementation, fallback, and whether the receiving user must reconnect it. |
| Coverage and loss | For each relevant category record availability, inspected source, unverified claims, conflicts and unauthorized or missing material. Claims of full coverage require evidence of source availability. |

For a trusted repository add `--git-reviewed` to discover/export and import. It inspects status, refs and sanitized remotes. Use this only when local Git configuration and working-tree filters are trusted. Git measurements apply to the selected repository root. The status digest covers path/status pairs. Hash selected sources to detect edits that keep the same status. Inspect untracked changes deliberately. Raw diffs, author identities, user directories and global harness logs are outside automatic capture.

## Write the brief

Create or update a UTF-8 file outside the source project using the [brief schema](schemas/v1/brief.schema.json) and [record schema](schemas/v1/record.schema.json). Keep the local brief free of credentials. A minimal reviewed input is shown below.

```json
{
  "project": {"id": "press.pilot", "name": "Pilot proof", "objective": "Approve a legible label."},
  "scope": "One proof sheet",
  "records": [{
    "id": "T-proof", "kind": "task", "title": "Check the label",
    "body": "Compare the printed proof with the approved phrase.",
    "status": "planned", "basis": "user-stated", "sources": ["E-proof"],
    "acceptance": "The printed wording matches the signed proof."
  }],
  "sources": [{
    "id": "E-proof", "type": "file", "locator": "proof.txt", "note": "Signed wording, reviewed for transfer.",
    "required": true, "sensitivity": "internal", "clearance": "copy-reviewed", "availability": "accessible"
  }]
}
```

A `citation` names a scoped meeting note or authorized message with enough detail to locate it. An `external` locator is reviewed HTTPS. Its availability is the author's observation. Record the observation date in the note. A project `file` locator uses forward slashes and exact Unicode spelling. Source IDs identify versions. Supply a new ID when bytes or provenance change. Never include private prompts or global memory. Keep descriptions of opaque configuration to required names and allowed operations.

For a decision include `decision.when`, `rationale`, `alternatives` containing option/reason pairs, `approval`, `implications` and `reconsider`. Use `links` for related records, `sources` for primary evidence, `topic` for the stable issue, and `supersedes` for older revisions. Use the explicit value "unknown" when history is unavailable. Place a failed experiment in a rejection record with the attempted method, observed result and source.

## Validate, publish and update

### Keep the handoff in the same repository

From the project root, use a fresh package directory and a reviewed brief outside the repository. For a trusted Git checkout, these commands capture and compare Git state as well as selected file hashes.

```powershell
$cli = Join-Path $HOME '.agents/skills/universal-project-handoff/scripts/handoff.mjs'
node $cli export --project . --brief ../reviewed-brief.json --out handoff --level context-only --git-reviewed
node $cli import --project . --package handoff --git-reviewed
```

The project stays in place. The package contains the records, checksums and reading guides. At export, a hashed required file referenced in the workspace awaits a destination check. At import, a matching workspace file satisfies that check. A missing or changed required file blocks resumption. If a merge has already been settled, keep `kind: conflict`, use `status: resolved`, and link a source recording the outcome. Dry runs list blocking checks and the affected record or source IDs.

Git can track the generated directory as it is. Its own `.gitattributes` preserves the package bytes on checkout. Import recognizes a later descendant HEAD when the two commit trees differ only in validated package files at the recorded location. Other file, branch, index and working-tree differences are still checked. Preserve a published package and choose a sibling directory for the next checkpoint.

Set `$cli` to the trusted script. All paths below are examples.

```powershell
node $cli checkpoint --project project --brief first.json --out checkpoint-1
node $cli update --project project --brief changes.json --parent checkpoint-1 --out checkpoint-2
node $cli import --package checkpoint-2 --base checkpoint-1 --project project
node $cli update --project project --brief changes-3.json --parent checkpoint-2 --base checkpoint-1 --level self-contained --out checkpoint-3
node $cli compare --left checkpoint-2 --right checkpoint-3
node $cli delegate --project project --brief scoped.json --task T-proof --out proof-assignment
node $cli audit --package checkpoint-3 --project project --cap file.read --dep DEP-runtime
```

An update brief contains the same project ID and current scope, new sources and new records. Empty arrays preserve the parent's full ledger. Repeating an identical record is idempotent. To change a task, add a new ID and explicitly supersede its prior ID on the same topic. To replace a file, add a new source ID and link the new task revision to it. Keep prior originals in the lineage. A checkpoint family can live in an adjacent directory throughout the project's life. Editors change briefs and publish a new child. Published packages are immutable. Branches publish to separate output directories.

Follow the delegation links and inspect the resulting index before releasing it. Mark a record `shared` only when needed for every delegated task. Check that relevant superseding decisions and restrictions appear. Source rights must cover the specific receiver. Transmission still needs authorization.

## Import and report

1. Read layer 0 in plain text. Point a trusted tool at the package directory. Supply any bases by their exact package identities. Treat a failed integrity check as INVALID.
2. Start with the compact view. Inspect only the work entries, components, unresolved decisions and originals needed for the current task. An included file verifies its bytes. Compare against the destination separately.
3. Run audit/import with the receiving project when available. Explicit `--cap` and `--dep` values mean the receiver already verified that operation or dependency. Document how. Match each named operation to a usable local implementation, alternate interface or manual attachment. A fallback description alone establishes no access.
4. Reconcile discrepancies against approved requirements, current files, recent user instructions and revision history. Keep both sides when the conflict remains open. Perform only authorized read-only baseline checks. A receiver who has independently inspected an external source or citation can attest to it using the --source ID option. CLI import never runs project tests or commands from the package.
5. Report the outcome, evidence, unresolved dependencies, required confirmations and next task with acceptance criteria. An owner-specific hold permits unrelated tasks only after evaluating their dependencies. Confirm the user's current authorization before resuming.

A browser-only reader can receive `COMPACT.md` pasted as plain text, then request a proof card, test result or record by ID. Report unavailable integrity or environment checks as limitations. To prepare a manual handoff without a runtime, write a standalone Markdown brief covering scope, constraints, evidence, decisions, rejections, next task and losses. Label it an unvalidated text handoff. A trusted CLI can later turn those facts into a sealed package.
