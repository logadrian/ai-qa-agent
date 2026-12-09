import type { APIRequestContext } from '@playwright/test';
import { apiBaseUrl, maxPages } from './search.data';

export const requestOptions = {
  timeout: 10_000,
  maxRedirects: 0,
};

export type ListedProduct = {
  name: string;
  brandName?: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function incompleteMessage(subject: string): string {
  return (
    `Incomplete verification: the limit of ${maxPages} pages was reached while more pages remain; ` +
    `${subject} cannot be concluded.`
  );
}

// Returns last_page of a listing or result page. Missing, invalid or inconsistent
// metadata is incomplete verification: it is never read as the last page.
export function lastPageOf(body: Record<string, unknown>, page: number): number {
  const { last_page: lastPage, current_page: currentPage } = body;
  if (
    typeof lastPage !== 'number' ||
    !Number.isInteger(lastPage) ||
    lastPage < page ||
    (currentPage !== undefined && currentPage !== page)
  ) {
    throw new Error(
      `Incomplete verification: pagination metadata missing or inconsistent on page ${page}`,
    );
  }
  return lastPage;
}

// Precondition lookup through the product listing (not through search).
// A missing product is a test data precondition failure, not a defect. Reaching the
// page limit with pages remaining is incomplete verification, not absence.
export async function findListedProduct(
  request: APIRequestContext,
  name: string,
): Promise<ListedProduct> {
  for (let page = 1; page <= maxPages; page++) {
    let body: unknown;
    let status: number;
    try {
      const response = await request.get(`${apiBaseUrl}products?page=${page}`, requestOptions);
      status = response.status();
      body = await response.json().catch(() => undefined);
      await response.dispose().catch(() => undefined);
    } catch {
      throw new Error('Test data precondition: product listing request failed (details suppressed)');
    }
    if (status !== 200 || !isRecord(body) || !Array.isArray(body.data)) {
      throw new Error(
        `Test data precondition: product listing page ${page} was not readable (status ${status})`,
      );
    }

    for (const item of body.data) {
      if (isRecord(item) && item.name === name) {
        const brand = item.brand;
        const brandName = isRecord(brand) && typeof brand.name === 'string' ? brand.name : undefined;
        return { name, brandName };
      }
    }

    if (page >= lastPageOf(body, page)) {
      throw new Error(`Test data precondition: ${name} not listed`);
    }
    if (page === maxPages) {
      throw new Error(`Test data precondition: ${incompleteMessage(`whether ${name} is listed`)}`);
    }
  }
  throw new Error(`Test data precondition: ${name} not listed`);
}
