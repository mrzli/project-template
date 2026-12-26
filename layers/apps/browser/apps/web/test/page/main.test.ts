import { expect, test } from '@project-template/testing-page-test';

test.describe('main', () => {
  test('shows its title as the heading', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading')).toHaveText(await page.title());
  });
});
