# Rules for working on Kotoba

A short summary of our agreements. It exists to keep context between sessions and avoid creating too many branches.

## Feature size

Before starting development, agree on the size. If the user has not named it — **ask before starting work**, do not estimate silently.

- **Large** — a new subsystem, data migration, new platform, or weeks of work.
- **Medium** — several days, several screens, or a noticeable data rework.
- **Small** — up to a day, one screen, or one small feature.

The estimate is shared. When in doubt, use the upper bound.

## Branch capacity

A branch budget is **6 points**:

- large — 6;
- medium — 3;
- small — 2.

Therefore the allowed combinations are:

- 1 large;
- 2 medium;
- 3 small;
- 1 medium + 1 small.

More than that is not allowed. If a feature does not fit in the remaining budget, it waits for the next branch.

**Do not spend budget on:**

- fixes for the current branch found during testing;
- tests, documentation, and refactoring within the current feature;
- wording edits and small polish of work already done.

If a feature turns out to be larger than estimated: stop, re-estimate, and decide whether to split it or move the remainder to the next branch.

## Branches

1. A branch is created from the current `main`.
2. Branches are not stacked. Only one branch is open at any time.
3. Once a branch is full, do not start new features until the current one has been tested and merged.
4. The user tests the branch. Bugs found during testing are fixed in the same branch.
5. A branch is considered ready only after the user explicitly says “it works”.
6. After that — merge into `main` and delete the branch. The next branch may start only after the merge.
7. If the branch implements a feature from `docs/BACKLOG.md`, that feature is removed from the backlog when merging into `main`. The backlog contains only unfinished work.
8. Merging and pushing to `main` happen only after explicit user confirmation.

## Tests

- Every new feature is covered by automated tests.
- A branch is not merged into `main` while `npm run check` is failing.
- If covering a feature requires new infrastructure (jsdom, `fake-indexeddb`), it is part of that feature's work.
- Strategy and current coverage live in `docs/TESTING.md`.

## Code review

“Conduct a code review” does not mean only reading a diff or running tests. You need to fully inventory the code, remove what is unnecessary, and bring the project into order.

Process:

1. **Branch.** Start from a clean `main` and create a separate `refactor/...` or `chore/...` branch. Do not start with a dirty working tree. Do not touch or commit other people's folders such as `kana-*`.
2. **Baseline.** Run `npm run check` before making changes so you know the starting state.
3. **Audit.** Check the whole project, not just recent files:
   - unused exports, functions, constants, types, and entire files;
   - unused dependencies and assets;
   - unused CSS classes, `@keyframes`, and variables;
   - dead props, component branches, and stale styles left after reworks;
   - outdated mentions of modes, version, and capabilities in README and `docs/`;
   - duplication and places that need a small refactoring.
4. **Dynamics.** Do not delete code based on a single search match. Account for:
   - classes built through template strings (`save-status--${...}`, `heatmap-level-*`);
   - lazy imports and paths assembled from strings;
   - test fixtures and utilities used only by tests.
5. **Cleanup.** Remove only what is confirmed dead. Remove unnecessary `export` from symbols used only inside their own file. Do not change behaviour without need. Keep assets with source or licensing value (for example, a full TTF when the subset version is used) and note them separately in the report.
6. **Verification.** After large blocks of changes, run `npm run typecheck` or `npm run check`. The final `npm run check` is mandatory. If UI or CSS changed — also run `npm run build` and smoke-test the main screens in a browser.
7. **Report.** List what was found, what was removed, what was consciously kept, how many tests passed, which commands were run, and what risks remain. Do not merge the branch into `main` without an explicit “it works” from the user.

Completion criterion: the branch was created from a clean `main`, unnecessary code has been removed or reasonably kept, the working tree contains no other people's files, the final `npm run check` passes, and the report is ready.

## Releases

- The version is bumped on release, not for every feature.
- Before a release, verify the version in `package.json`, `package-lock.json`, the README files, and `docs/BACKLOG.md`, and check that the feature description matches the code.
- The installer is built only at the user's request.
- Test installers are named with a suffix to avoid confusion with released builds.

## Feature documentation

- Working notes for a feature (`docs/<FEATURE>.md`) exist only while the feature is in progress.
- After acceptance and merging into `main`, the file is deleted; history remains in git.
- Permanent decisions move to `ARCHITECTURE.md` or `DESIGN.md`, coverage to `TESTING.md`, unfinished items to `BACKLOG.md`.
- The live documents in `docs/` are: architecture, design, testing, backlog, improvements, and site materials.
- Localization rules and the guide for adding a new language live in [`docs/LOCALIZATION.md`](docs/LOCALIZATION.md).

## Backlog and data

- `docs/BACKLOG.md` is the source of truth for priorities and reasons for rejection.
- New ideas and decisions are recorded in the backlog immediately.
- Do not commit other people's working folders (`kana-*` and similar).
- User data matters more than convenience: migrations, imports, and backups must be safe.

## Design

- Accepted decisions about the interface and visual design are recorded in `docs/DESIGN.md`.
- If a new decision changes an old rule, update the existing item rather than adding a contradictory one.
- `DESIGN.md` stores reasons, patterns, and constraints. Token values stay in `src/styles/base.css`; the document refers to them.

## Product principles

- The app is for a real person who wants to learn. The main thing is convenience, flexibility, and clarity, not demonstrating technical capabilities.
- Do not add features for their own sake. The fact that something can be linked, computed, or shown is not a reason to add it to the product.
- Do not build cataloguing systems or artificial connections between cards, texts, phrases, and words. A card is a self-contained unit: we do not store or show where it came from, and we do not link it to the text it came from, another phrase, or the word it was made from; we do not fill the note with the original context.
- This rule applies to connections computed at runtime and to “just showing them side by side”: if a connection does not solve a specific task for the person while studying, it is unnecessary.
- Before adding a feature, ask: what does the person actually do, why do they need this now in their studies, will it make things simpler or more flexible? If there is no answer, do not build it.
- Aesthetics and attention to detail are part of the product, not decoration: rhythm, spacing, focus, hover states, careful animations that respect `prefers-reduced-motion`, empty states, and wording. This is a constant layer of every task, not a separate feature.
- No gamification, reminders, or pressure on the user.
- No settings that break the design.
- No content or data with an unclear license.
