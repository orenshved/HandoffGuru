![Handoff Guru — a folded-paper H joined by an amber ribbon](docs/handoff-guru-banner.webp)

# Why go beyond “write a handoff.md file”?

A good `handoff.md` tells the next person where you stopped. For a short task in a shared folder, that can be enough. **Handoff Guru also lets the next person check whether the note still holds.** It pairs an Agent Skill that gathers decisions and their sources with an offline tool that checks the files. The next AI agent or teammate gets the approved originals you chose to share, the reasons an approach was rejected, and a record of what still needs verification.

Consider a note that says *“I sent the print job, then the connection dropped.”* Should the next agent submit it again? In the print-run example, the handoff preserves the job ID `print.042`, the desk that owns it, and the missing receipt. Import reports `BLOCKED`. The next action is to check the printer’s receipt register and contact the owner before retrying. [Open the print-run handoff](examples/packages/multiagent/WORK.md)

The benefit shows up again on the *next* handoff. If a selected file has changed, the receiver can detect it. If a decision has changed, the author can record what replaced it and preserve the original reasoning.

**[Explore a finished package](examples/packages/manuscript/START_HERE.md)** · [See a blind handoff trial](docs/evaluation.md#observed-manuscript-outputs) · [Try it yourself](#try-it-yourself)

## How a handoff works

1. **Tell the authoring agent who is taking over and what they need to do.** A designer preparing a proof needs a different handoff from a maintainer taking over an entire repository. The agent reviews the project files and instructions it can access, then prepares a brief with the relevant decisions, unfinished work, and sources you’re willing to share. It records missing history and distinguishes what someone reported from what was verified.
2. **Export a checkpoint.** The local CLI turns that brief into a new folder. It writes a short Markdown entry point, links decisions and tasks to their evidence, includes approved originals when requested, and records SHA-256 checksums for the files. You choose how to deliver the folder.
3. **Let the receiver check the state.** A teammate or fresh chat can open `START_HERE.md` with an ordinary text viewer and follow only the links needed for the task. If the receiver has the CLI and a local copy of the project, `import` validates the package and compares selected files against that workspace. The report identifies the next task, its acceptance criteria, or what needs resolving first.
4. **Keep the history when work moves on.** An update creates a child checkpoint. A revised decision can point back to the one it replaced, so a later agent can see what changed and why. If two people continue independently, `compare` shows where their checkpoints diverged. [Read the worked update and delegation examples](universal-project-handoff/references/workflows.md#validate-publish-and-update)

## What the next agent actually gets

In the **Night Ferry** project, a new designer is asked to finish an accessible route legend. “Use amber” is only part of what they need.

| The designer’s question | What travels in the package |
| --- | --- |
| Which amber? | The original approved palette travels as a PNG. [Open the swatches](examples/packages/creative/artifacts/E-palette/ferry-palette.png) |
| Why did we drop cyan? | Testers read cyan as water. The decision records that finding and says when to reconsider the choice. [Read the design decision](examples/packages/creative/WORK.md#d-color--approve-the-amber-route-marker) |
| What counts as finished? | The next proof must let a viewer distinguish the route by shape in grayscale. [Read the task and acceptance criterion](examples/packages/creative/COMPACT.md) |

For a browser-only assistant, paste `COMPACT.md` and attach the specific evidence it cites. The recipient can use the material without the original conversation, the author’s model, or the skill installed.

**Handing off the same repository?** Export directly to a new `handoff/` directory inside it. A context-only package points to the files your teammate already has, and import checks those files against their recorded hashes. The generated package can be committed and checked out with Git. [Same-repository walkthrough](universal-project-handoff/references/workflows.md#keep-the-handoff-in-the-same-repository)

## Explore by project type

| Example | What to look for |
| --- | --- |
| [Software maintenance](examples/packages/software/START_HERE.md) | A new maintainer can find the parser, the accepted behavior, and the edge case that still needs a test. |
| [Manuscript editing](examples/packages/manuscript/START_HERE.md) | In a blind trial, the package reader recovered the exact stitch pattern and closing line from the proof card. The summary-only reader marked its substitute clue as provisional. [Read both drafts](docs/evaluation.md#observed-manuscript-outputs) |
| [Research](examples/packages/research/START_HERE.md) | The field readings are present. Analysis is blocked until the instrument calibration is confirmed. |
| [Archive recovery](examples/packages/recovery/START_HERE.md) | Surviving catalog entries support an inventory. Missing consent records keep publication on hold. |

## Try it yourself

Open the [sample entry point](examples/packages/manuscript/START_HERE.md) to explore in your browser. To create a package for your own work, install the skill in your authoring environment and give it a request like this one.

> Use $universal-project-handoff to hand this project to the next maintainer. Include what I approved, what we tried and rejected, and the first unfinished task. Show me which files you plan to include.

<details>
<summary><strong>Install the agent skill or run the CLI example</strong></summary>

The CLI uses Node.js 22.16 or later and runs offline. From a terminal with Git installed, clone the repository.

```sh
git clone https://github.com/orenshved/HandoffGuru.git
cd HandoffGuru
```

### Install the agent skill

For a first-time Codex install, copy the `universal-project-handoff` directory into your skills folder. Open a fresh session in the project you want to hand off.

**Windows PowerShell**

```powershell
$skillsDir = Join-Path $HOME '.agents/skills'
New-Item -ItemType Directory -Force $skillsDir | Out-Null
Copy-Item -Recurse ./universal-project-handoff $skillsDir
```

**macOS or Linux shell**

```sh
mkdir -p "$HOME/.agents/skills"
cp -R ./universal-project-handoff "$HOME/.agents/skills/"
```

### Try the CLI

From the cloned repository, export the example, then compare it with the manuscript project.

```sh
node universal-project-handoff/scripts/handoff.mjs export --project examples/source/manuscript --brief examples/briefs/manuscript.json --level self-contained --out my-first-handoff
node universal-project-handoff/scripts/handoff.mjs import --package my-first-handoff --project examples/source/manuscript
```

Open `my-first-handoff/START_HERE.md`. Expect `READY_WITH_LIMITATIONS`. A casting note is missing, and the editor’s task can still proceed. Use a fresh output directory for each export. For your own project, start with the [minimal brief](universal-project-handoff/references/workflows.md#write-the-brief).

</details>

## Verification and further reading

The 36-test suite covers all seven modes, package integrity, checkpoint recovery, and committing a handoff inside its own project. Run `node --test` from the checkout. The [evaluation and compatibility matrix](docs/evaluation.md#compatibility-matrix) records the Windows CLI tests, the independent Codex handoffs, and a text-only Gemma trial. Checksums establish file consistency. Review sensitive material and confirm the sender before relying on a package. [Security and privacy](universal-project-handoff/references/security.md)

[Workflow guide](universal-project-handoff/references/workflows.md) · [Package format and schemas](universal-project-handoff/references/format.md) · [Skill instructions](universal-project-handoff/SKILL.md) · [MIT license](LICENSE)
