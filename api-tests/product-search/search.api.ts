import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  incompleteMessage,
  isRecord,
  lastPageOf,
  requestOptions,
} from '../../tests/product-search/catalog';
import { apiBaseUrl, maxPages } from '../../tests/product-search/search.data';

export type SearchMethod = 'GET' | 'QUERY';

export type PageResult = {
  status: number;
  // Undefined when the response body is not readable JSON.
  body: unknown;
};

export type SearchResult = {
  status: number;
  firstBody: unknown;
  // Products of every page read, in page order.
  products: unknown[];
  // String names of those products.
  names: string[];
  // True when the page limit was reached while more pages remain.
  incomplete: boolean;
};

const searchUrl = `${apiBaseUrl}products/search`;

export function searchPage(
  request: APIRequestContext,
  method: SearchMethod,
  term: string,
  page?: number,
): Promise<PageResult> {
  if (method === 'GET') {
    const params: Record<string, string> = { q: term };
    if (page !== undefined) params.page = String(page);
    return send(`GET /products/search`, () => request.get(searchUrl, { ...requestOptions, params }));
  }
  const data: Record<string, string> = { q: term };
  if (page !== undefined) data.page = String(page);
  return send(`QUERY /products/search`, () =>
    request.fetch(searchUrl, {
      ...requestOptions,
      method: 'QUERY',
      headers: { 'Content-Type': 'application/json' },
      data,
    }),
  );
}

// FR-14: raw text body with a content type other than application/json.
export function queryWithContentType(
  request: APIRequestContext,
  contentType: string,
  rawBody: string,
): Promise<PageResult> {
  return send('QUERY /products/search (raw)', () =>
    request.fetch(searchUrl, {
      ...requestOptions,
      method: 'QUERY',
      headers: { 'Content-Type': contentType },
      data: rawBody,
    }),
  );
}

// Reads the first result page and any further pages, up to the page limit.
export async function searchAllPages(
  request: APIRequestContext,
  method: SearchMethod,
  term: string,
): Promise<SearchResult> {
  const first = await searchPage(request, method, term);
  const result: SearchResult = {
    status: first.status,
    firstBody: first.body,
    products: [],
    names: [],
    incomplete: false,
  };
  if (first.status !== 200) {
    return result;
  }

  let current = first;
  for (let page = 1; page <= maxPages; page++) {
    const { body } = current;
    // A page that cannot be read is incomplete verification, never an empty page.
    if (!isRecord(body) || !Array.isArray(body.data)) {
      throw new Error(
        `Incomplete verification: page ${page} response body is not a valid result page`,
      );
    }
    collect(result, body.data);
    if (page >= lastPageOf(body, page)) {
      return result;
    }
    if (page === maxPages) {
      result.incomplete = true;
      return result;
    }
    current = await searchPage(request, method, term, page + 1);
    if (current.status !== 200) {
      // A later page that cannot be read leaves the verification incomplete.
      result.incomplete = true;
      return result;
    }
  }
  return result;
}

export function pageLimitMessage(subject: string): string {
  return incompleteMessage(subject);
}

function collect(result: SearchResult, data: unknown[]): void {
  for (const item of data) {
    result.products.push(item);
    if (isRecord(item) && typeof item.name === 'string') {
      result.names.push(item.name);
    }
  }
}

async function send(label: string, call: () => Promise<APIResponse>): Promise<PageResult> {
  let response: APIResponse;
  try {
    response = await call();
  } catch {
    throw new Error(`${label}: request failed (details suppressed)`);
  }
  try {
    const body: unknown = await response.json().catch(() => undefined);
    return { status: response.status(), body };
  } finally {
    await response.dispose().catch(() => undefined);
  }
}
