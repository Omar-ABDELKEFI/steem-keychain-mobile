# Branch Protection Rules

## `main` Branch

The `main` branch has the following protection rules configured in GitHub:

### Required Reviews

- **Required approving reviews:** 1
- **Dismiss stale reviews:** ✅ Enabled
- **Require review from code owners:** ✅ Enabled

### Required Status Checks

- **Require status checks to pass before merging:** ✅ Enabled
- **Required checks:**
  - `0-Error Code Audit`
  - `Lint, Typecheck, and Test (20)`
  - `Dependency Audit`
  - `Secret Scanning (Gitleaks)`

### Branch Restrictions

- **Restrict who can push:** Only repository admins
- **Allow force pushes:** ❌ Disabled
- **Allow deletions:** ❌ Disabled
- **Require linear history:** ✅ Enabled (squash merge)

### Conversation Resolution

- **Require conversation resolution before merging:** ✅ Enabled

## Setup Instructions (Repository Admin)

1. Go to **Settings → Branches → Add branch protection rule**
2. Branch name pattern: `main`
3. Enable all settings listed above
4. Click **Create** / **Save changes**
