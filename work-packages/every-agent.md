# For every agent

You do one work package: the file in this folder that your prompt names. Read CLAUDE.md, then PLAN.md from "Start here", then this
file, then your package. A part of step 6 or 7 also reads [steps-6-and-7.md](steps-6-and-7.md). Don't read the other packages.

- **Norman is not in this conversation.** If a decision is his and isn't answered in your package or the docs, stop and report the
  question instead of guessing.
- **Other sessions work in this folder.** Before you start, run `git status` and `git log`. If another session has uncommitted changes in a
  file you need, stop and report it. Never commit them.
- **Keep it simple** (KISS), and keep the folder rules in PLAN.md.
- **Touch has broken before.** Keep `src/features/battlefield/press.test.ts` and `e2e/touch.spec.ts` passing, and test anything you press
  with several fingers at once. The iPhone (WebKit) tests can't start on this computer; CI runs them.
- **Before committing:** `npm test`, `npm run check`, `npm run build`. Commit only the files you changed, by name (`git commit -- <files>`).
  **Never push.**
- **Docs:** write what was decided while building into the design doc your package names. Tick your part in PLAN.md when its "done" is
  met, with "left: Norman tries it on a phone" where a phone is needed. Delete your package file in the same commit as the tick.

End with a short report: commits, what you decided while building, numbers your package asks for, what Norman should try on the Fairphone
(Android) and the iPhone, and open questions.
