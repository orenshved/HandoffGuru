# Handoff Guru

Hand a project to another AI agent or teammate with the decisions, evidence, and unfinished work they need to continue. The receiving person or agent starts with one Markdown file. They can read it in a browser, even if they have no access to the original chat or the skill.

**[Open a finished handoff](examples/packages/manuscript/START_HERE.md)** · [Try the CLI](#try-the-cli) · [Install the agent skill](#install-the-agent-skill)

## See what carries over

In the manuscript example, an editor has rejected a scene where the bell keeper explains a clue. The next writer needs the approved narrative voice, the exact stitch pattern, and the Hebrew label on the proof card. The handoff links the editorial decision to the original card and records that the bell keeper’s name is still unknown. In a blind trial, a fresh agent used those files to write the replacement scene with the correct closing line. [Read the compact handoff](examples/packages/manuscript/COMPACT.md) · [See the trial and comparison draft](docs/evaluation.md#observed-manuscript-outputs)

| Explore a different handoff | What the receiver needs to know |
| --- | --- |
| [Software maintenance](examples/packages/software/START_HERE.md) | Which parser behavior is required, where the source lives, and which edge case still needs a test. |
| [Design review](examples/packages/creative/START_HERE.md) | Which ferry-sign palette was approved, why cyan was rejected, and what the next grayscale proof must show. |
| [Research](examples/packages/research/START_HERE.md) | Which field readings are available and why analysis is blocked until calibration is confirmed. |
| [Multi-agent operations](examples/packages/multiagent/START_HERE.md) | Who owns the print job and which receipt to check before anyone submits it again. |
| [Archive recovery](examples/packages/recovery/START_HERE.md) | Which catalog entries survived and which missing consent records block publication. |

## Try the CLI

Use **Node.js 22.16 or later**. The CLI runs offline with Node’s built-in modules. From a terminal with Git installed, clone the repository and open the sample project.

```sh
git clone https://github.com/orenshved/HandoffGuru.git
cd HandoffGuru
```

Export the manuscript and its approved source files, then check the result against the project. These commands work in PowerShell and POSIX shells.

```sh
node universal-project-handoff/scripts/handoff.mjs export --project examples/source/manuscript --brief examples/briefs/manuscript.json --level self-contained --out my-first-handoff
node universal-project-handoff/scripts/handoff.mjs import --package my-first-handoff --project examples/source/manuscript
```

Open `my-first-handoff/START_HERE.md`. The sample reports `READY_WITH_LIMITATIONS`. The missing casting note is recorded, and the editor’s next task can proceed. Each export writes a new directory outside the source project. Choose a fresh `--out` name to run it again, or add `--dry-run` to preview an export.

For your own project, the **brief** names the project, the records to preserve, and the sources the recipient may receive. An agent using the skill can prepare it with you. For CLI-only use, start from the [minimal brief](universal-project-handoff/references/workflows.md#write-the-brief) or the [working manuscript input](examples/briefs/manuscript.json).

## Install the agent skill

The installable directory is `universal-project-handoff/`. For a first-time Codex install, run the commands for your shell from the cloned repository.

<details>
<summary><strong>Windows · PowerShell</strong></summary>

```powershell
$skillsDir = Join-Path $HOME '.agents/skills'
New-Item -ItemType Directory -Force $skillsDir | Out-Null
Copy-Item -Recurse ./universal-project-handoff $skillsDir
```

</details>

<details>
<summary><strong>macOS or Linux · shell</strong></summary>

```sh
mkdir -p "$HOME/.agents/skills"
cp -R ./universal-project-handoff "$HOME/.agents/skills/"
```

</details>

Start a fresh Codex session in the **project you want to hand off** and try this prompt.

> Use $universal-project-handoff to prepare this project for the next maintainer. Include the approved decisions, rejected approaches, and unfinished work. Show me which source files you plan to include.

To receive a package with any text-capable assistant, give it `START_HERE.md`, followed by the files it needs for the task. For a small chat window, paste `COMPACT.md` and attach the evidence it cites.

## What to open in a package

| File | Use it to |
| --- | --- |
| [`START_HERE.md`](examples/packages/manuscript/START_HERE.md) | Find the reading order and check what the receiver can verify. |
| [`COMPACT.md`](examples/packages/manuscript/COMPACT.md) | Pick up the current task in a small context window. |
| [`WORK.md`](examples/packages/manuscript/WORK.md) and [`INDEX.md`](examples/packages/manuscript/INDEX.md) | Trace a constraint or decision back to its evidence and find earlier revisions. |
| [`TRANSFER_REPORT.md`](examples/packages/manuscript/TRANSFER_REPORT.md) | See what was verified, omitted, inferred, or still needs access. |
| [`manifest.json`](examples/packages/manuscript/manifest.json), [`records/`](examples/packages/manuscript/records), and [`artifacts/`](examples/packages/manuscript/artifacts) | Verify SHA-256 checksums, inspect the canonical records, and open the selected originals. |

Use `export` and `import` for a transfer, `checkpoint` and `update` to keep a project’s history over time, `delegate` for one task, `compare` for divergent checkpoints, and `audit` to check readiness. [CLI workflows and examples](universal-project-handoff/references/workflows.md)

## Verification and limits

Run `node --test` from the checkout. The 33-test suite covers the seven modes, six example projects, package integrity, and checkpoint recovery. The CLI was exercised on Windows. A separate text-only trial used Gemma 3 4B through Ollama. Native macOS, Linux, and other agent interfaces are listed separately in the [compatibility matrix](docs/evaluation.md#compatibility-matrix).

Review source material before sharing, including private details and media metadata. A matching checksum establishes that the bytes match the manifest. Verify the sender separately when origin matters. [Security and privacy](universal-project-handoff/references/security.md)

[Package format and JSON schemas](universal-project-handoff/references/format.md) · [Skill instructions](universal-project-handoff/SKILL.md) · [Architecture](docs/architecture.md) · [MIT license](LICENSE)
