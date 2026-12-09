# Task design docs

Every roadmap task gets a design doc **before any code is written**. The doc is written just before the task starts, reviewed and approved by the owner, then implemented exactly as written. If the implementation needs to differ, update the doc first.

- File: `docs/design/<task-id>-<short-slug>.md`, e.g. `P0-07-redact-headers.md`
- The person (or agent) implementing the task must be able to do it from this doc alone, without re-reading the conversation that produced it.
- Keep it short. Most tasks need one page.

## Template

```markdown
# <Task ID>: <Title>

|              |                                 |
| ------------ | ------------------------------- |
| Requirements | <PRD IDs, e.g. F-3>             |
| Depends on   | <task IDs or –>                 |
| Status       | design / approved / implemented |

## Goal

One or two sentences: what changes for the user or the system when this is done.

## Current behaviour

What the code does today, with file:line references.

## Design

- Approach and why it was chosen (alternatives considered, one line each).
- Architecture: which modules change and how they interact. A diagram if the flow crosses packages.
- Interfaces: exact type signatures, protocol messages, config keys, CLI flags.

## Files

| File            | Change                                 |
| --------------- | -------------------------------------- |
| path/to/file.ts | new / modified / deleted: what and why |

## Steps

Ordered, each small enough to verify on its own. Test first where possible.

## Tests

- Unit tests to add (file, cases).
- Integration tests to add or update.
- Manual check, if any.

## Acceptance criteria

- [ ] Checkable statements, each tied to a test or a manual step.

## Out of scope

What this task deliberately does not do.

## Risks / open questions
```
