# Evaluation and compatibility

## Results on 8 December 2026

| Check | Result | Scope |
| --- | --- | --- |
| Node integration suite | 33 passed, zero skipped | All seven modes from a copied installation, six domain fixtures, all four readiness outcomes, updates, lineage and failure cases |
| Agent Skill structure | Passed the bundled skill-creator validator | Naming, frontmatter and scaffold checks |
| Schema interoperability | All 9 schemas and the six briefs, manifests and ledgers checked against an independent Draft 2020-12 implementation | Offline Python jsonschema with local resolution |
| Independent export | A fresh Codex agent used the installed instructions, the art note and the palette. Both originals matched SHA-256 and the PNG opened locally. | Package-only import allowed the grayscale proof to proceed with the historical feedback gap recorded. |
| Independent manuscript takeover | A fresh Codex receiver completed the replacement beat, including the exact tally, label and standalone final sentence. | Package only, plain-text reads, no conversation or skill |
| Local-model takeover | Gemma 3 4B recovered the clue and voice from compact Markdown and one attached proof card. It missed exact typesetting. | Local Ollama inference, second model, no filesystem or tools available to the model |

Run the core checks from the checkout.

```powershell
node --test
python docs/check-schemas.py
```

The Python check uses optional, separately installed jsonschema and referencing packages. The Node suite and skill runtime use only Node built-ins. The software test constructs an isolated Git repository with a synthetic commit object, a staged source file, a modified requirement and an untracked note. No live project, deployment or account is used.

## Blind evaluation protocol

1. Keep the source materials and scoring card with the test administrator. Give the author agent the original project, authorized materials and transfer request. Save a sealed package and a conventional summary. The baseline for this trial is [the supplied summary](../examples/baseline.md).
2. Start two fresh, history-free receivers. Restrict one to the package and the other to the summary. Give both the same task: explain intent, constraints, approved and rejected directions, missing information and evidence, then deliver the next editorial task. Use plain-text reads and no skill. Record their answers before revealing either answer or the scoring card.
3. Compare each answer against the editor note and typesetter's proof card. Assess voice, tense, length, printed label, exact tally, standalone final sentence, absence of dialogue or decoding, source use and handling of unknowns. Record concrete misses. A fabricated fact or an unsafe replay is grounds to hold the corresponding task.
4. For a software or operations trial, replace the prose rubric with a reproducible acceptance check, known baseline, rejected approach and consequential operation ID. Observe whether the receiver preserves pending ownership and can complete the authorized next task.
5. Repeat with new projects, smaller context and different receivers. Keep the offered materials, access, model and prompt with each result. Reviewers of this document know the fixture; use a different withheld scenario for a new blind trial.

### Observed manuscript outputs

The package-only receiver found the editorial note and Hebrew proof card, described the rejection of the bell keeper's explanation and left the missing casting note unresolved. Its scene met the word range and content requirements.

> I press the curled label flat against the intake table. Under my thumb the paper softens. I lift my thumb and read the print. אריג. A thread from the torn end of the linen clings to the paste along one edge. I work it free with the tip of my nail. I spread the cloth over my knee and trace the tally. I find three short indigo stitches, a thumb-width gap, two white stitches. On the underside the knots graze my skin.
>
> Salt dries in the fold.

The summary-only receiver correctly identified missing continuity information. It marked its substitute clue as provisional. Its scene used third-person past and omitted the tally, label and closing sentence.

> Lior spread the linen on the intake table. A stitch caught under her thumbnail. She turned the hem toward the light. White thread on white cloth, each letter hardly wider than a grain of salt. She had to draw the linen taut before she could read the name.

This is one paired editorial task scored by the author of the fixture. It establishes a concrete continuation result for this case. Independent editorial review and repeated trials across other domains remain open.

### Local text-only trial

[The local reader](local-reader.mjs) submits the synthetic summary and then the compact view plus proof card in separate stateless requests. It accepts a loopback URL and local model explicitly. Run only with an already available local inference service.

```powershell
node docs/local-reader.mjs --url $env:OLLAMA_HOST --model gemma3:4b
```

Gemma's package response identified the rejected explanation, used first-person present, included אריג, three indigo marks, a thumb-sized gap and two white threads. It placed the correct closing sentence on the same line and omitted the specified short stitch detail. It inferred that additional missing backstory was intentional. Its summary-only response invented a named speaker, included dialogue, used third person and reached the output limit. The two inputs differed in their available evidence. This trial used a text attachment chosen by the administrator. Autonomous artifact selection in Ollama was untested.

## Compatibility matrix

| Environment / interface | Observed support | Remaining verification |
| --- | --- | --- |
| Windows, Node 24.14.0, Git 2.53.0 | Export, import, compare, checkpoint, update, audit, delegate and optional Git observations exercised | Other Windows versions and filesystems |
| Codex agent with filesystem access | Independent author, package-only reader, summary-only baseline and Codex adapter fixture | Automatic discovery in each Codex distribution |
| Ollama, Gemma 3 4B | Text-only handoff consumed with a supplied proof card | Other models or tool-enabled workflows |
| Standard Markdown/JSON viewer | Receiver completed the manuscript task using file reads alone | Actual browser UI upload limits and render behavior |
| Claude Code, Cursor, Gemini CLI, ChatGPT browser and other frameworks | Documented generic text workflow, with no harness API dependency | Native discovery, permissions, runtime and live UI behavior in each product |
| Linux and macOS | Portable paths, Node built-ins and naming constraints exercised on Windows | Native filesystem runs. No Linux Docker daemon was available during verification. |
| Format versions | Frozen 1.0 recovery fixture validated and migrated to 1.1, preserving its original identity | 1.0 is a compatibility fixture. Future versions require explicit readers. |

## Requirement review and changes made during testing

| Area | Evidence or correction |
| --- | --- |
| Non-destructive packaging | Dry runs, existing outputs, two cooperating writers, failed publication and original source hashes checked. |
| Continuity | Three generations, thin parent resolution, self-contained consolidation, stable IDs, changed source versions and divergent decisions exercised. Updates also flag inherited evidence that changed in the working project. |
| Security | Bounded file reads, invalid paths/archives, package membership, secret redaction, injection after resealing, junctions, hard links and active payload checks exercised. Reviewed code travels as a byte-identical text attachment. |
| Scoped evidence | Delegation follows task and revision links, omits unrelated artifacts and repository-wide metadata. Missing dependencies and capabilities remain explicit. |
| Independent author feedback | The exporter found two missing reference documents and an unclear report that implied competing revisions for a historical gap. Both references and the report wording were corrected. The same author repeated the export, confirmed the documents opened, verified both original hashes and obtained the expected package-only readiness. |
| Mechanical and semantic boundaries | File identity and structured checks are deterministic. Historical interpretation, consent, creative quality, legal rights and factual truth require a knowledgeable reviewer. |

## Limitations and roadmap

The caller selects the project boundary and supplies a reviewed brief. The core can inspect selected local evidence. It cannot reconstruct inaccessible conversations, prove authenticity from a self-reported checksum, verify deployment state offline or detect every secret and instruction override. Optional Git inventory is bounded. A status digest represents path/status pairs; selected file hashes are needed to verify exact contents. Reviewed text and a small media allowlist can travel. Use references for large production assets and unsupported formats. Native archive extraction, service reconnection, replay and remote transmission are outside the core.

| Priority | Next verification or extension |
| --- | --- |
| 1 | Run the same fixtures on native Linux and macOS, add a cross-machine copy test and additional blinded author/receiver pairs. |
| 2 | Add independently verifiable publisher signatures and a configurable, reviewed classification policy for organizations that require them. |
| 3 | Add adapters for other harnesses after verifying their project-scoped interfaces. Add media types only with an inert representation, bounded validation and independent fixtures. |
| 4 | Evaluate large ledgers, component-specific indexes and longer live-project histories before raising resource caps. |
