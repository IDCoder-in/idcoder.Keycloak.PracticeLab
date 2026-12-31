# IDcoder Profile UI

The Angular 16 website for IDcoder Profile. Users log in through Keycloak, and the website calls the .NET API for their profile.

Keycloak and the API must be running first: see the [main README](../README.md). To build the project from scratch, follow the [step-by-step guide](../docs/END_TO_END_SETUP.md).

| Task | Command |
|------|---------|
| Install packages | `npm install` |
| Start at https://localhost:7100 | `npm start` |
| Production build, into `dist/` | `npm run build` |
| Unit tests (needs Chrome) | `npm test -- --watch=false --browsers=ChromeHeadless` |
