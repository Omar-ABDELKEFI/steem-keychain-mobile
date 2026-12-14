## 📝 Architectural Description

<!-- Describe your changes, the business logic, and the "why" behind this PR. -->

## 🛡️ Enterprise Checklist

<!-- You MUST check all of these boxes before submitting. If your code fails the automated CI pipeline, your PR will be closed. -->

- [ ] I have read the `CONTRIBUTING.md` guidelines.
- [ ] **Type Safety:** My code contains ZERO `any` types. I have used explicit interfaces or `unknown`.
- [ ] **Data Security:** I have completely removed all `console.log`, `console.warn`, and `console.error` statements to prevent private key leakage.
- [ ] **Validation:** I have successfully run `npx tsc --noEmit` and `npx eslint "src/**/*.{ts,tsx}" --max-warnings=0` locally with exactly 0 errors.
- [ ] **Error Handling:** All thrown errors correctly pass the underlying cause (e.g., `new Error('msg', { cause: err })`).

## 🔗 Related Issues

<!-- Link any GitHub issues this PR resolves here (e.g., Fixes #123) -->
