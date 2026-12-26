// Copied from mrzli/project-template by its sync. Edit it there.
// What an app's page tests need: the configuration that its playwright.config.ts
// exports, and the test and expect that its tests use. Playwright does not
// document that it loads the TypeScript source of another package of the
// workspace, as it does here. Every page test of an app fails when that changes.
export { pageTestConfig, pageTestPort } from './config';
export { expect, test } from './page-test';
