# P0-01: CI on GitHub Actions

|              |          |
| ------------ | -------- |
| Requirements | F-18     |
| Depends on   | –        |
| Status       | approved |

## Goal

Every pull request and every push to `main` runs lint, format check, type check, tests and build on GitHub Actions. A red check blocks the merge. Every later task relies on this to prove it did not break anything.

## Current behaviour

- No CI exists. `.github/` is missing, and the Jenkinsfiles were removed when the project moved off Bitbucket.
- The only gate is the local pre-commit hook (`lefthook.yml`): lint-staged, `yarn tsc --noEmit`, `yarn test`. It can be skipped with `--no-verify` and does not run on GitHub.
- Root scripts in `package.json` already cover everything CI needs: `lint`, `format:check`, `tsc`, `test`, `test:ci`, `build`.
- Toolchain: Yarn 4.11.0 through `packageManager` (Corepack), `nodeLinker: node-modules`, `engines.node: ">=18"`.

**Checked on 2026-12-09** in a fresh clone of `main` (Node 26.10, Yarn 4.11 through Corepack). Every command passes:

| Command                    | Result                           | Time |
| -------------------------- | -------------------------------- | ---- |
| `yarn install --immutable` | pass                             | –    |
| `yarn lint`                | pass (0 errors, **88 warnings**) | 3 s  |
| `yarn tsc`                 | pass                             | 3 s  |
| `yarn format:check`        | pass                             | 1 s  |
| `yarn test`                | pass (729 tests)                 | 7 s  |
| `yarn build`               | pass                             | 6 s  |

Tests do not need a build first: the Jest configs map workspace packages to their `src`.

## Design

### Approach

One workflow file, `.github/workflows/ci.yml`, with one job that runs the steps in sequence on a Node version matrix.

Alternatives considered:

- _A separate job for each check (lint, tsc, test, build)._ The failing check shows up faster, but each job repeats install (about 30–60 s) for checks that take 1–7 s. Rejected for now. Separate **steps** still show which check failed.
- _A reusable workflow or composite action._ Not needed for one workflow. Revisit in P0-41 (release), which needs the same setup.

### Node versions

`engines.node` says `>=18`, but Node 18 and Node 20 have reached end of life. CI tests the two supported LTS lines, **22 and 24**. This task also changes `engines.node` to `">=22"` in the root `package.json` (no package declares `engines` today), so the declared support matches what is tested. _Owner check: confirm dropping Node 18/20._

### Workflow

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    name: Check (Node ${{ matrix.node }})
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      fail-fast: false
      matrix:
        node: [22, 24]
    steps:
      - uses: actions/checkout@<pinned-sha> # v7
      - uses: actions/setup-node@<pinned-sha> # v7
        with:
          node-version: ${{ matrix.node }}
          package-manager-cache: false
      - run: corepack enable
      - id: yarn-cache
        run: echo "dir=$(yarn config get cacheFolder)" >> "$GITHUB_OUTPUT"
      - name: Cache Yarn
        uses: actions/cache@<pinned-sha> # v6
        with:
          path: ${{ steps.yarn-cache.outputs.dir }}
          key: yarn-${{ runner.os }}-${{ matrix.node }}-${{ hashFiles('yarn.lock') }}
          restore-keys: yarn-${{ runner.os }}-${{ matrix.node }}-
      - run: yarn install --immutable
      - run: yarn lint
      - run: yarn format:check
      - run: yarn tsc
      - run: yarn test:ci
      - run: yarn build
      - name: Upload test reports
        if: always() && matrix.node == 24
        uses: actions/upload-artifact@<pinned-sha> # v7
        with:
          name: test-reports
          path: output/
          retention-days: 14
```

Details:

- **Pinned action SHAs.** Each `uses:` is pinned to a full commit SHA with the version in a comment, a supply-chain safeguard for a public repo. The implementer looks up the current SHA of each tag when writing the file.
- **Corepack before install.** `corepack enable` makes `yarn` resolve to 4.11.0 from `packageManager`. `setup-node`'s built-in caching runs before Corepack and calls the wrong Yarn, so it is turned off (`package-manager-cache: false`). The Yarn cache folder is cached by hand. Yarn 4 uses a global cache by default, so the path comes from `yarn config get cacheFolder` instead of being hard-coded.
- **`test:ci` instead of `test`.** It writes coverage and JUnit to `output/`, which are uploaded once (Node 24) for debugging. `output/` is already in `.gitignore`.
- **`permissions: contents: read`.** Least privilege. Nothing in this workflow writes to the repo.
- **`concurrency`.** A new push to the same branch cancels the run that is still going.
- **Lint warnings do not fail CI.** There are 88 today. Making them fail is out of scope (see Out of scope).

### Branch protection

After the first green run on `main`, the owner enables branch protection on `main`: require the checks `Check (Node 22)` and `Check (Node 24)` to pass before merging. The repo owner does this in GitHub settings. It is not part of the code change.

### README badge

Add a CI status badge at the top of `README.md`:
`[![CI](https://github.com/yairpi165/devlens-rn/actions/workflows/ci.yml/badge.svg)](https://github.com/yairpi165/devlens-rn/actions/workflows/ci.yml)`.
P0-02/P0-03 do not touch the repo URL. When the owner renames the GitHub repo, GitHub redirects the old badge URL, and P0-44 (README rewrite) updates it.

## Files

| File                       | Change                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml` | new: the workflow above                                                                                                   |
| `package.json`             | modified: `engines.node` to `">=22"`                                                                                      |
| `README.md`                | modified: CI badge                                                                                                        |
| `.claude/CLAUDE.md`        | modified: add a "CI: GitHub Actions (`.github/workflows/ci.yml`)" line, with the commands it runs, to the Testing section |

## Steps

1. Look up the commit SHAs of the latest releases of `actions/checkout`, `actions/setup-node`, `actions/cache`, `actions/upload-artifact` (on 2026-12-09: v7.0.1, v7.2.0, v6.1.0, v7.0.2).
2. Write `.github/workflows/ci.yml`.
3. Run the same command sequence locally in a fresh clone on Node 22 and on Node 24 (`npx -y node@22`, or nvm), to catch version problems before pushing.
4. Update `engines.node`.
5. Add the badge and the CLAUDE.md notes.
6. Push the branch, open a PR, and confirm both matrix jobs are green on the PR.
7. **Failure test:** on a throwaway commit on the PR branch, break one test and confirm the job fails at the `yarn test:ci` step. Revert the commit.
8. Merge. Confirm the run on `main` is green, then ask the owner to turn on branch protection.

## Tests

This task's test is the workflow itself:

- Both matrix jobs pass on the PR (step 6).
- A deliberately broken test makes the job fail at the right step (step 7).
- The test reports artifact is attached to the Node 24 run.
- A second push to the same PR cancels the first run (concurrency).

No unit tests are added.

## Acceptance criteria

- [ ] `.github/workflows/ci.yml` runs on every PR and every push to `main`.
- [ ] It runs install (immutable), lint, format check, type check, tests with reports, and build, on Node 22 and 24.
- [ ] A failing test, type error or lint error fails the run, and the failing step is named.
- [ ] Every action is pinned to a full commit SHA.
- [ ] The workflow token is read-only.
- [ ] Root `engines.node` is `">=22"`.
- [ ] The README shows the CI badge.
- [ ] The run on `main` after merge is green.

## Out of scope

- Failing CI on lint warnings. Proposal for a later cleanup: set `--max-warnings 88` now and lower it over time. Not in this task.
- Release and publish (P0-41), clean-machine install check (P0-28), overhead gate (P0-35), bundle test (P0-40).
- Windows and macOS runners. They come with the desktop builds in Phase 1.
- Dependabot or Renovate.
- Branch protection itself, which the owner turns on in GitHub settings (see Branch protection).

## Risks / open questions

- **Dropping Node 18/20 support** is a product decision. It is in this doc for the owner to confirm.
- Node 26 is the local version but is not in the matrix, because it is not an LTS line. If a contributor hits a Node 26-only problem, we add it then.
- Pinned SHAs need updating by hand until Dependabot is set up.

## Implementation notes

- **Yarn hardened mode.** On public pull requests Yarn 4 turns on hardened mode and re-checks lockfile resolutions. The lockfile had `node-gyp@npm:latest → 12.2.0`, an implicit dependency Yarn adds for native builds, while npm's `latest` had moved to 13.2.0. Install failed with `YN0078 Invalid resolution` on both jobs. Fix: re-resolve the entry and pin it with `"resolutions": { "node-gyp": "13.2.0" }` in the root `package.json`, so a future npm release cannot break CI again. Bump the pin on purpose when needed.
