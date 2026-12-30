import { expect, test } from '@project-template/testing-page-test';

test.describe('unknown-page', () => {
  test('shows at an address without a page, and leads to the start page', async ({ page }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading')).toHaveText('No page at this address');
    await page.getByRole('link').click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading')).toHaveText('Start page');
  });
});
