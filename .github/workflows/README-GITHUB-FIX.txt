GitHub Actions fix (2026-11-30)

The release workflow previously configured actions/setup-node with `cache: npm`.
setup-node requires a committed package-lock.json, npm-shrinkwrap.json, or yarn.lock
when npm caching is enabled. This project does not include a lockfile, so setup-node
failed before dependency installation.

The cache setting has been removed from .github/workflows/release-all.yml.
The workflow still installs dependencies with `npm install`, then builds the Windows
installer and portable executable. No GitHub token is needed for the local electron-builder
step because dist:win uses `--publish never`; the GitHub Release action uses the
workflow-provided GITHUB_TOKEN with contents: write permission.
