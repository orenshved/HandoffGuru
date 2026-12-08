# Architecture and implementation plan

The unit of transfer is an immutable directory. The author supplies an evidence-backed brief. A trusted local program captures selected file identities, turns the brief into a linked ledger, renders human entry points and seals the inventory. A receiver validates the directory with its own tooling or uses the included manual procedure. The authoring model handles interpretation, while the program owns integrity and filesystem decisions.

## Standards and existing approaches

| Source | Design decision |
| --- | --- |
| [Agent Skills specification](https://agentskills.io/specification) and [authoring guidance](https://agentskills.io/skill-creation/best-practices) | Match directory name and YAML frontmatter. Keep mode details in references and utilities in scripts. |
| [JSON Schema 2020-12](https://json-schema.org/draft/2020-12) | Publish strict, local schemas. Use the same definitions for validation and authoring. |
| [BagIt, RFC 8493](https://www.rfc-editor.org/rfc/rfc8493) | Adopt a complete payload inventory and checksum fixity. The manifest is specific to this format. |
| [W3C PROV-DM](https://www.w3.org/TR/prov-dm/) | Link claims to entities and observations, carry derivation through immutable source and revision IDs. |
| [Architecture Decision Records](https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions) | Keep dated rationale, consequences and superseded decisions available to later owners. |
| [A2A task lifecycle](https://a2a-protocol.org/latest/topics/life-of-a-task/) | Preserve task identifiers, statuses and artifact references. Runtime messaging and ownership confirmation stay with the receiver. |
| [AGENTS.md](https://agents.md/) and [Codex instruction discovery](https://developers.openai.com/codex/guides/agents-md/) | Discover project-local guidance by name. Generic and Codex adapters expose observations and their limits. |

## Build sequence

1. Define the brief, canonical ledger, manifest, directory boundaries and read order.
2. Implement strict schema checks, bounded reads, portable paths, content inspection and source discovery.
3. Implement the export/import round trip and render the receiver's independent Markdown entry point.
4. Add immutable checkpoints, incremental payloads, scoped delegation, comparison and receiver capability checks.
5. Exercise six domains/scenarios, multiple generations, hostile inputs, state drift and a package-only blind receiver alongside a summary-only baseline.
6. Document observed compatibility, review failures and verify fixes.

A skill installation and a project package have different trust boundaries. Only the former contains tools. A package is passive data. Live environments and operation ownership are checked again at the destination.
