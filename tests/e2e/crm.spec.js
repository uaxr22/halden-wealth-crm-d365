// End-to-end CRM journeys (functional + regression). Each test starts from fresh demo data.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#dashboard');
});

test('dashboard shows Power BI KPIs @mobile', async ({ page }) => {
  await expect(page.getByTestId('kpi-aum')).toContainText('£10.13m');
  await expect(page.getByTestId('kpi-clients')).toContainText('8');
  await expect(page.getByTestId('kpi-recon')).toContainText('3');
});

test('TC-1001 new client form enforces mandatory fields', async ({ page }) => {
  await page.goto('./#client-new');
  await page.locator('#cmd-save').click();
  for (const f of ['firstName', 'lastName', 'dateOfBirth', 'email', 'niNumber', 'addressLine1', 'city', 'postcode'])
    await expect(page.locator(`[data-err="${f}"]`)).toBeVisible();
});

test('TC-1002/1003 onboarding: invalid DOB and NI rejected, valid client created with HPW ref', async ({ page }) => {
  await page.goto('./#client-new');
  await page.fill('#f-firstName', 'Imogen'); await page.fill('#f-lastName', 'Carter');
  await page.fill('#f-dateOfBirth', '2015-05-01'); await page.fill('#f-niNumber', 'GB123456A');
  await page.fill('#f-email', 'imogen.carter@example.co.uk'); await page.fill('#f-addressLine1', '4 Mill Lane');
  await page.fill('#f-city', 'York'); await page.fill('#f-postcode', 'yo1 7hh');
  await page.locator('#cmd-save').click();
  await expect(page.locator('[data-err="dateOfBirth"]')).toHaveText('Client must be 18 or over');
  await expect(page.locator('[data-err="niNumber"]')).toContainText('format is invalid');
  await page.fill('#f-dateOfBirth', '1990-05-01'); await page.fill('#f-niNumber', 'ab 12 34 99 d');
  await page.locator('#cmd-save').click();
  await expect(page.getByTestId('record-title')).toHaveText('Imogen Carter');
  await expect(page.locator('.rec-head')).toContainText(/HPW-\d{6}/);
  await expect(page.locator('#f-postcode')).toHaveValue('YO1 7HH');
});

test('BPF: Daniel Moreau moves from Account Opening to Active and syncs to custody', async ({ page }) => {
  await page.goto('./#clients');
  await page.selectOption('#viewsel', 'Clients in onboarding');
  await page.getByRole('link', { name: 'Daniel Moreau' }).click();
  await expect(page.getByTestId('gate')).toContainText('all required steps complete');
  await page.locator('#cmd-next-stage').click();
  await expect(page.locator('.rec-head')).toContainText('Active');
  await page.goto('./#integration');
  await expect(page.getByTestId('int-grid')).toContainText('Daniel Moreau');
});

test('TC-1010 PEP client is blocked at KYC stage', async ({ page }) => {
  await page.goto('./#onboarding');
  await page.getByRole('link', { name: 'Oliver Hartley' }).click();
  await expect(page.getByTestId('gate')).toContainText('EDD Required');
  await page.locator('#cmd-next-stage').click();
  await expect(page.locator('.toast.e')).toContainText('Stage gate');
});

test('TC-1050 ISA contribution above remaining allowance is rejected', async ({ page }) => {
  await page.goto('./#client-C003');
  await page.getByRole('tab', { name: 'Accounts' }).click();
  await page.locator('[data-contrib]').first().click();
  await page.fill('#ct-amt', '20000');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.locator('#ct-msg')).toContainText('Exceeds annual allowance');
});

test('TC-1061 case cannot be resolved without notes, then resolves', async ({ page }) => {
  await page.goto('./#case-CAS-26002');
  await page.locator('#cmd-to-Resolved').click();
  await expect(page.locator('.toast.e')).toContainText('Resolution notes are required');
  await page.fill('#cs-res', 'Drawdown processed and confirmed with client');
  await page.locator('#cmd-to-Resolved').click();
  await expect(page.locator('.rec-head')).toContainText('Resolved');
});

test('TC-1040 address change is audited and sent to CustodyHub', async ({ page }) => {
  await page.goto('./#client-C002');
  await page.fill('#f-postcode', 'nw1 6xe');
  await page.locator('#cmd-save').click();
  await page.getByRole('tab', { name: 'Audit history' }).click();
  await expect(page.locator('table.g')).toContainText('NW1 6XE');
  await page.goto('./#integration');
  await expect(page.getByTestId('int-grid').locator('tbody tr').first()).toContainText('Marcus Bellamy');
});

test('TC-1090 SQL reconciliation finds 3 breaks', async ({ page }) => {
  await page.goto('./#recon');
  await page.locator('#cmd-run-recon').click();
  await expect(page.getByTestId('recon-summary')).toContainText('15 of 17');
  await expect(page.getByTestId('recon-grid').locator('tbody tr')).toHaveCount(3);
});

test('in-app regression pack passes and defect can be raised from a failed manual test', async ({ page }) => {
  await page.goto('./#tests');
  await page.locator('#cmd-run-pack').click();
  await expect(page.getByTestId('kpi-passed')).toContainText('31');
  await expect(page.getByTestId('kpi-failed')).toContainText('0');
  await page.locator('[data-fail="TC-1111"]').click();
  await page.getByRole('button', { name: 'Save bug' }).click();
  await expect(page.getByTestId('defect-board')).toContainText('End-to-end onboarding journey');
});

test('navigation works on a phone @mobile', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.locator('#burger').click();
  await page.getByRole('link', { name: /^Cases/ }).click();
  await expect(page.getByTestId('cases-grid')).toBeVisible();
});
