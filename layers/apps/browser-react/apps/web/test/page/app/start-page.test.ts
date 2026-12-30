import { expect, test } from '@project-template/testing-page-test';

test.describe('start-page', () => {
  test('counts the clicks of its button', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading')).toHaveText('Start page');
    await page.getByRole('button', { name: 'Clicked: 0' }).click();
    await expect(page.getByRole('button')).toHaveText('Clicked: 1');
  });

  // Without the library's theme or its classes in the style sheet, a button has
  // no background.
  test("shows the library's button in its look", async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });
});
