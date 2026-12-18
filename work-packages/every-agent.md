# For every agent

You do one work package: the file in this folder that your prompt names. Read CLAUDE.md, then PLAN.md from "Start here", then this
file, then your package, and the design doc it names. Don't read the other packages.

- **Norman is not in this conversation.** If a decision is his and isn't answered in your package or the docs, stop and report the
  question instead of guessing.
- **Other sessions work in this folder.** Before you start, run `git status` and `git log`. If another session has uncommitted changes in a
  file you need, stop and report it. Never commit them.
- **Keep it simple** (KISS), and keep the folder rules in PLAN.md.
- **Touch has broken before.** Keep `src/ui/press.test.ts` and `e2e/touch.spec.ts` passing, and test anything you press
  with several fingers at once. The iPhone (WebKit) tests can't start on this computer; CI runs them.
- **UI follows `docs/ui-kit.md`:** only its colours, corners, sizes, fonts and pieces. Reuse a kit piece first, even if it fits less
  well. Only when nothing in the kit really fits may you propose a new piece: stop and report it as a question, with the rules you
  propose and why no existing piece works. It is built only with Norman's approval, and its rules go into `docs/ui-kit.md`. Name every place
  where your work differs from the kit in your report.
- **Before committing:** `npm test`, `npm run check`, `npm run build`. Commit only the files you changed, by name (`git commit -- <files>`).
  **Never push.**
- **Docs:** write what was decided while building into the design doc your package names. Tick your part in PLAN.md when its "done" is
  met, with "left: Norman tries it on a phone" where a phone is needed. Delete your package file in the same commit as the tick.

End with a short report: commits, what you decided while building, numbers your package asks for, what Norman should try on the Fairphone
(Android) and the iPhone, and open questions.
