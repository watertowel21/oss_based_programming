const { test, expect } = require('@playwright/test');

test('loads dashboard data and refreshes it for a different repository', async ({ page }) => {
  await page.route('https://api.github.com/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const repository = path.split('/').slice(2, 4).join('/');
    const endpoint = path.slice(`/repos/${repository}`.length);
    const now = Date.now();
    const recent = (hoursAgo) => new Date(now - hoursAgo * 60 * 60 * 1000).toISOString();
    const responses = {
      '': {
        full_name: repository,
        owner: { avatar_url: null },
        description: 'Playwright demo repository',
        html_url: `https://github.com/${repository}`,
      },
      '/pulls': [{
        created_at: recent(4),
        merged_at: recent(1),
        updated_at: recent(1),
      }],
      '/issues': [{
        state: 'open',
        updated_at: recent(1),
      }],
      '/commits': [{
        commit: { author: { date: recent(1) } },
      }],
      '/deployments': [{
        created_at: recent(1),
      }],
    };

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(responses[endpoint]),
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'watertowel21/oss_based_programming' })).toBeVisible();
  await expect(page.getByText('Repository activity')).toBeVisible();

  await page.getByRole('textbox', { name: 'Repository' }).fill('octo/demo');
  await page.getByRole('button', { name: 'Refresh data' }).click();

  await expect(page.getByRole('heading', { name: 'octo/demo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View on GitHub ↗' })).toHaveAttribute(
    'href',
    'https://github.com/octo/demo',
  );
  await expect(page.getByText('3.0h')).toBeVisible();
});
