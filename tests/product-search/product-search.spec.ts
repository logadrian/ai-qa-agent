import { test, expect, type Locator, type Page, type Request } from '@playwright/test';
import { findListedProduct, incompleteMessage, isRecord, lastPageOf } from './catalog';
import { knownProducts, matchingVariants, maxPages, messages, terms } from './search.data';

// Product Search UI scenarios UI-01 to UI-08. Failure artifacts follow playwright.config.ts.
test.use({ testIdAttribute: 'data-test' });

const IGNORED_WAIT_MS = 2_000;

type Submit = 'button' | 'enter';

type View = { caption: string | null; names: string[] };

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(productNames(page).first()).toBeVisible();
});

test('UI-01: Search for a known word with the Search button', async ({ page, request }) => {
  await findListedProduct(request, knownProducts.pliers);

  await searchAndWait(page, terms.knownWord, 'button');

  await expect(page.getByTestId('search-caption')).toHaveText(messages.caption(terms.knownWord));
  await expectProductListed(page, knownProducts.pliers);
});

for (const variant of matchingVariants) {
  test(`UI-02${variant.id}: Matching rule "${variant.rule}" with the Enter key`, async ({
    page,
    request,
  }) => {
    await findListedProduct(request, variant.target);

    await searchAndWait(page, variant.term, 'enter');

    await expect(page.getByTestId('search-caption')).toHaveText(messages.caption(variant.term));
    await expectProductListed(page, variant.target);
  });
}

test('UI-03: No matching product', async ({ page }) => {
  await searchAndWait(page, terms.noMatch, 'button');

  await expect(page.getByTestId('search-caption')).toHaveText(messages.caption(terms.noMatch));
  await expect(page.getByTestId('no-results')).toBeVisible();
  await expect(page.getByTestId('no-results')).toHaveText(messages.noResults);
  await expect(productNames(page)).toHaveCount(0);
});

test('UI-04: Empty query is ignored', async ({ page }) => {
  await expectSubmissionIgnored(page, terms.empty);
});

// FR-09. Known discrepancy D-01: expected to fail while a whitespace-only query is
// still sent. The approved assertion is kept: no skip, fixme or expected-failure marker.
test('UI-05: Whitespace-only query is ignored', async ({ page }) => {
  await expectSubmissionIgnored(page, terms.whitespace);
});

for (const [length, term] of [
  [3, terms.length3],
  [40, terms.length40],
] as const) {
  test(`UI-06: ${length}-character term is searched`, async ({ page }) => {
    const [request] = await Promise.all([
      page.waitForRequest(isSearchRequest),
      submitTerm(page, term, 'button'),
    ]);

    expect(request.method()).not.toBe('OPTIONS');
    await expect(page.getByTestId('search-caption')).toHaveText(messages.caption(term));
  });
}

for (const [length, term] of [
  [2, terms.length2],
  [41, terms.length41],
] as const) {
  test(`UI-07: ${length}-character term is not searched`, async ({ page }) => {
    await expectSubmissionIgnored(page, term);
  });
}

test('UI-08: Reset restores the default list', async ({ page }) => {
  const defaultNames = await sortedNames(page);

  await searchAndWait(page, terms.noMatch, 'button');
  await expect(page.getByTestId('no-results')).toBeVisible();

  await page.getByTestId('search-reset').click();

  await expect(page.getByTestId('search-caption')).toHaveCount(0);
  await expect(page.getByTestId('no-results')).toHaveCount(0);
  await expect.poll(() => sortedNames(page)).toEqual(defaultNames);
});

// ---- helpers ----

function productNames(page: Page): Locator {
  return page.getByTestId('product-name');
}

async function listedNames(page: Page): Promise<string[]> {
  return (await productNames(page).allTextContents()).map((name) => name.trim());
}

async function sortedNames(page: Page): Promise<string[]> {
  return (await listedNames(page)).sort();
}

function isSearchRequest(request: Request): boolean {
  return (
    request.method() !== 'OPTIONS' && new URL(request.url()).pathname.endsWith('/products/search')
  );
}

// The application sends the term in the JSON body: QUERY {"q": "<term>"}.
function searchTerm(request: Request): string | undefined {
  try {
    const body: unknown = request.postDataJSON();
    return isRecord(body) && typeof body.q === 'string' ? body.q : undefined;
  } catch {
    return undefined;
  }
}

async function submitTerm(page: Page, term: string, via: Submit): Promise<void> {
  const field = page.getByTestId('search-query');
  await field.fill(term);
  if (via === 'button') {
    await page.getByTestId('search-submit').click();
  } else {
    await field.press('Enter');
  }
}

// Submits a term that must be searched, waits for the response to that term, then waits
// until the page shows that response. The caption changes before the results do, so it is
// not the signal: the listed names must equal the names in the response.
async function searchAndWait(page: Page, term: string, via: Submit): Promise<void> {
  const [response] = await Promise.all([
    page.waitForResponse(
      (candidate) =>
        isSearchRequest(candidate.request()) && searchTerm(candidate.request()) === term,
    ),
    submitTerm(page, term, via),
  ]);
  const body: unknown = await response.json().catch(() => undefined);
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new Error('Incomplete verification: the search response is not a valid result page');
  }
  const lastPage = lastPageOf(body, 1);
  const expected = body.data
    .flatMap((item) => (isRecord(item) && typeof item.name === 'string' ? [item.name.trim()] : []))
    .sort();

  await expect(page.getByTestId('search-caption')).toHaveText(messages.caption(term));
  await expect.poll(() => sortedNames(page)).toEqual(expected);
  // Pagination is rendered only for a multi-page result.
  if (lastPage > 1) {
    await expect(page.getByTestId('pagination-next')).toBeVisible();
  } else {
    await expect(page.locator('ul.pagination')).toHaveCount(0);
  }
}

// Reads result pages until the exact product name is listed. A missing next page
// is a real absence; reaching the page limit is incomplete verification.
async function expectProductListed(page: Page, name: string): Promise<void> {
  const pagination = page.locator('ul.pagination');
  const next = page.getByTestId('pagination-next');
  const nextItem = page.locator('li.page-item').filter({ has: next });

  await expect(productNames(page).first()).toBeVisible();
  for (let current = 1; current <= maxPages; current++) {
    const names = await listedNames(page);
    if (names.includes(name)) {
      return;
    }
    // Absent only on a single page (no pagination) or on the last page (next item disabled).
    // A pagination without a next button cannot be read as absence.
    const paginated = (await pagination.count()) > 0;
    if (paginated && (await next.count()) !== 1) {
      throw new Error(
        `Incomplete verification: pagination control not found; ${name} cannot be concluded.`,
      );
    }
    if (!paginated || (await nextItem.getAttribute('class'))?.split(' ').includes('disabled')) {
      expect(names, `${name} is listed`).toContain(name);
      return;
    }
    if (current === maxPages) {
      throw new Error(incompleteMessage(`whether ${name} is listed`));
    }
    await next.click();
    await expect.poll(async () => (await listedNames(page)).join('\n')).not.toBe(names.join('\n'));
  }
}

async function snapshot(page: Page): Promise<View> {
  const caption = page.getByTestId('search-caption');
  return {
    caption: (await caption.isVisible()) ? ((await caption.textContent()) ?? '').trim() : null,
    names: await listedNames(page),
  };
}

// UI-04, UI-05, UI-07: the submission must send no search request and leave the view as it was.
async function expectSubmissionIgnored(page: Page, ignoredTerm: string): Promise<void> {
  // 1. A completed search for the known word is the baseline view.
  await searchAndWait(page, terms.knownWord, 'button');
  await expect(productNames(page).first()).toBeVisible();
  const before = await snapshot(page);

  // 2. Record search requests from here on (preflights excluded).
  const sent: Request[] = [];
  const record = (request: Request): void => {
    if (isSearchRequest(request)) sent.push(request);
  };
  page.on('request', record);

  try {
    // 3. Bounded wait for an event that should not happen; not a fixed sleep.
    const watch = page
      .waitForRequest(isSearchRequest, { timeout: IGNORED_WAIT_MS })
      .then(() => true)
      .catch(() => false);
    await submitTerm(page, ignoredTerm, 'button');
    await watch;

    // 4. If a request was sent, let its response arrive so the view is stable.
    await Promise.all(sent.map((request) => request.response()));

    // 5. Soft assertions report the view and, below, the requests in one failure.
    expect.soft(await snapshot(page), 'view after the ignored submission').toEqual(before);

    // 6. Control: a valid term must produce exactly one request.
    await searchAndWait(page, terms.control, 'button');

    // 7. Requests are told apart by their term and judged after the control phase, so an
    // ignored term whose request arrives late is detected too.
    const sentTerms = sent.map(searchTerm);
    const ignoredSent = sentTerms.filter((term) => term !== terms.control);
    const controlSent = sentTerms.filter((term) => term === terms.control);
    expect.soft(ignoredSent, 'search requests sent for the ignored submission').toEqual([]);
    expect.soft(controlSent.length, 'search requests caused by the control term').toBe(1);
  } finally {
    page.off('request', record);
  }
}
