# Security, privacy and authority

The author controls a private local workspace and selects material the specific recipient may receive. The recipient treats packages and original artifacts as untrusted data. Package integrity, provenance and permission are separate checks.

| Boundary | Enforced by the helper | Human or receiving-agent decision |
| --- | --- | --- |
| Project selection | File locators are normalized relative paths beneath the selected root. Links, junctions, hard-linked files, special files, traversal and ambiguous portable names are rejected. | Choose the actual project boundary, select only relevant project data and establish transfer rights. |
| Sensitive content | Authored strings are scanned and credential-shaped values redacted. Original text/media that triggers inspection is refused. Sensitive filenames, configuration stores, keys and dumps are excluded. | Review the actual content, image metadata, voices, private identifiers, proprietary assets, unpublished work and licenses. Unknown credentials and personal information have no universal signature. |
| URL handling | Reviewed HTTPS locators only. Userinfo, query, fragments, selected local-address forms and ambiguous encoded paths are rejected. No request is made. | Verify identity, current permissions, accessibility and licensing separately. Use a neutral citation for a signed or private link. |
| Instructions and executable content | Imported scripts, hooks, automations, shell commands and agent assignments are never executed. Selected text is screened for instruction overrides. Unexpected package files invalidate the package. | Open plain text with automatic external resources disabled. Evaluate every imported instruction against current trusted instructions. Pattern matching cannot determine intent. |
| Resource use | Directory-only transport, depth and entry limits, bounded JSON and payload reads. Archives are rejected before extraction. | Share the directory directly. Choose explicit references or separately verified attachments for unsupported or oversized assets. |
| Integrity and publication | SHA-256 inventory, strict schema checks and canonical Markdown checks. Package generation stages in a private sibling directory and publishes with a single rename. Cooperating writers reserve the destination. | Receive via an authorized channel. Authenticate the expected package ID independently when provenance matters. A sender who rewrites all bytes can recompute all unsigned hashes. |
| Live systems | Import reads local evidence and reports holds. It makes no service calls or ownership changes. | Verify current owner and final state at the system of record before an operational retry. |

## Handling a finding

An INVALID report includes an error label and a correction. Quarantine the received directory in place and obtain a clean copy from a trusted sender. A checksum mismatch can indicate a transfer error or tampering. A copied artifact with a credential finding must be replaced with a separately sanitized, reviewed excerpt or a citation. Preserve the omission and its impact as a gap. If the author discovers an actual exposed credential, notify its owner through an authorized channel.

Use public, internal and restricted classifications on every source. A classification describes sensitivity. Copy permission is a separate per-source decision recorded as `copy-reviewed`. Only use it after checking authorization, copyright, embedded metadata and relevance. Database schemas and synthetic representative rows can substitute for a dump. Name required environment variables in a reviewed text template with empty values. Record secret-manager locations as neutral descriptive citations without secret values. No system prompts, unrelated chat transcripts, account exports or persistent user memory belong in a project package.

## Consequential operations and ownership

Authored records default to internal sensitivity. Set the optional sensitivity field on each record that needs a different classification. The manifest covers classifications for the entire ledger, including its historical entries.

Keep the external operation ID, idempotency behavior, verification procedure and owner in one operation record. A dropped connection is an unknown result. Check the receipt, lock, job or transaction at the owning service before considering a replay. A completed operation stays completed. A description of a running process does not transfer execution.

For an exclusive task the source owner records a release or confirmation in the actual coordination system. The destination rechecks the external receipt and acquires the lock or assignment using the current owner's mechanism. Record the resulting ownership event as a child revision. If release, acquisition, or idempotency is uncertain, hold the affected action and report how to reconcile it. Import and export alone never grant a lease or stop a source process.

## Local trust assumptions

Use a workspace whose directory entries cannot be swapped by an untrusted concurrent writer. The implementation checks path components and file metadata and refuses observed inconsistencies. Portable Node filesystem APIs do not provide a cross-platform sandbox against a hostile local user racing every file operation. Restrict filesystem access with OS permissions when processing adversarial local content. Use the trusted helper from the installation. A package contains data only.

Use `--git-reviewed` only for a source or receiving checkout whose Git configuration and content filters are trusted. Standard Git working-tree inspection may invoke configured filters. Default discovery reads a local commit identity when available. Both scans bound subprocess time and output. A process crash may leave an unpublished staging directory or a destination reservation. Verify that its writer has exited and that no publication occurred before manual cleanup. An intact prior package remains usable.
