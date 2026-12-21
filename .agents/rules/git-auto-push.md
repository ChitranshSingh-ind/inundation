---
description: Automatically commit and push verified changes to GitHub with clear Conventional Commit messages.
---

# Automatic GitHub Commit & Push Rule

After completing a code change or feature request in this repository and verifying that `npm run lint` and `npm run build` (or relevant checks) pass:

1. **Check Status & Diffs First**
   - Run `git status` and review modified/untracked files before staging.
   - **Never** stage or commit secrets, local environment files (`.env`, `.env.local`), local database files (`.data/`), `api.json`, `node_modules/`, or `.next/`.

2. **Write a Good Commit Message**
   - Use **Conventional Commits** format: `<type>(<optional-scope>): <concise imperative summary>` (e.g., `feat(auth): add server-side Google OAuth and workspace isolation`, `fix(scan): enforce 8MB upload limit and magic-byte validation`).
   - Keep the subject line under 72 characters, lowercase after the colon, and free of trailing periods.
   - When multiple files or behaviors changed, add a brief body explaining *what* changed and *why*.

3. **Stage, Commit, and Push**
   - Stage intended files with `git add` (avoid blind `git add -A` if untracked sensitive files exist).
   - Commit with `git commit -m "..."` (and `-m "..."` for the body if needed).
   - Push to the remote tracking branch on GitHub (`git push origin HEAD`).
   - In the final response, include the commit hash, commit message, and target branch.
