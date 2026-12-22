// Copied from mrzli/project-template by its sync. Edit it there.
import { pageTestConfig } from './src';

// This package's own page tests, which make their pages themselves, so nothing
// is built or served for them. Two of them must fail to pass, which the list
// reporter shows as failures.
export default { ...pageTestConfig(), webServer: undefined, reporter: 'dot' };
