import { expect, test } from '@playwright/test';
import { assertSafeEnvironment } from '../auth/api.client';
import { findListedProduct, isRecord } from '../../tests/product-search/catalog';
import { knownProducts, matchingVariants, terms } from '../../tests/product-search/search.data';
import {
  pageLimitMessage,
  queryWithContentType,
  searchAllPages,
  searchPage,
  type SearchMethod,
  type SearchResult,
} from './search.api';

assertSafeEnvironment();

const methods: SearchMethod[] = ['GET', 'QUERY'];

type FieldType = 'integer' | 'string' | 'number' | 'boolean' | 'object';

const bodyFields: Record<string, FieldType> = {
  current_page: 'integer',
  from: 'integer',
  last_page: 'integer',
  per_page: 'integer',
  to: 'integer',
  total: 'integer',
};

const productFields: Record<string, FieldType> = {
  id: 'string',
  name: 'string',
  description: 'string',
  co2_rating: 'string',
  price: 'number',
  is_location_offer: 'boolean',
  is_rental: 'boolean',
  in_stock: 'boolean',
  is_eco_friendly: 'boolean',
  brand: 'object',
  category: 'object',
  product_image: 'object',
};

for (const method of methods) {
  test(`API-0${method === 'GET' ? 1 : 2}: ${method} search for a known word`, async ({
    request,
  }) => {
    await findListedProduct(request, knownProducts.pliers);

    const result = await searchAllPages(request, method, terms.knownWord);

    expect(result.status, `${method} status`).toBe(200);
    expect(isRecord(result.firstBody) && Array.isArray(result.firstBody.data), 'data is an array').toBe(true);
    expectListed(result, knownProducts.pliers, `${method} ${terms.knownWord}`);
    checkOptionalFields(result);
  });
}

for (const variant of matchingVariants) {
  for (const method of methods) {
    test(`API-03${variant.id}: ${method} matching rule "${variant.rule}"`, async ({ request }) => {
      await findListedProduct(request, variant.target);

      const result = await searchAllPages(request, method, variant.term);

      expect(result.status, `${method} status`).toBe(200);
      expectListed(result, variant.target, `${method} ${variant.term}`);
    });
  }
}

for (const method of methods) {
  test(`API-04: ${method} no matching product`, async ({ request }) => {
    const result = await searchPage(request, method, terms.noMatch);

    expect(result.status, `${method} status`).toBe(200);
    expect(isRecord(result.body) ? result.body.data : undefined, 'data is an empty array').toEqual([]);
    expect(isRecord(result.body) ? result.body.total : undefined, 'total').toBe(0);
  });
}

test('API-05: Brand name alone does not find a product', async ({ request }) => {
  const product = await findListedProduct(request, knownProducts.pliers);
  if (product.brandName === undefined) {
    throw new Error(`Test data precondition: brand name of ${knownProducts.pliers} not available`);
  }
  const productName = knownProducts.pliers.toLowerCase();
  const brandWord = product.brandName
    .split(/[^\p{L}\p{N}]+/u)
    .find((word) => word.length > 0 && !productName.includes(word.toLowerCase()));
  if (brandWord === undefined) {
    throw new Error(
      `Test data precondition: brand of ${knownProducts.pliers} has no word absent from its name`,
    );
  }

  const result = await searchAllPages(request, 'GET', brandWord);

  expect(result.status, 'GET status').toBe(200);
  if (!result.names.includes(knownProducts.pliers) && result.incomplete) {
    throw new Error(pageLimitMessage(`whether ${knownProducts.pliers} is absent`));
  }
  expect(result.names, `${knownProducts.pliers} is absent for the brand word`).not.toContain(
    knownProducts.pliers,
  );
});

test('API-06: QUERY with an unsupported content type', async ({ request }) => {
  const result = await queryWithContentType(request, 'text/plain', `q=${terms.knownWord}`);

  expect(result.status).toBe(415);
});

// ---- helpers ----

function expectListed(result: SearchResult, name: string, label: string): void {
  if (!result.names.includes(name) && result.incomplete) {
    throw new Error(pageLimitMessage(`whether ${name} is listed`));
  }
  expect(result.names, `${label}: ${name} is in data`).toContain(name);
}

function hasType(value: unknown, type: FieldType): boolean {
  switch (type) {
    case 'integer':
      return Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'string':
    case 'boolean':
      return typeof value === type;
    case 'object':
      return isRecord(value);
  }
}

// Optional documented fields: a wrong type fails; absence passes; null is only
// recorded as an observation (field names only, no values).
function checkOptionalFields(result: SearchResult): void {
  const mismatches = new Set<string>();
  const nulls = new Set<string>();

  const check = (target: unknown, fields: Record<string, FieldType>, location: string): void => {
    if (!isRecord(target)) return;
    for (const [field, type] of Object.entries(fields)) {
      const value = target[field];
      if (value === undefined) continue;
      if (value === null) nulls.add(`${location}.${field}`);
      else if (!hasType(value, type)) mismatches.add(`${location}.${field} (expected ${type})`);
    }
  };

  check(result.firstBody, bodyFields, 'body');
  for (const product of result.products) check(product, productFields, 'product');

  expect([...mismatches], 'optional fields present with a wrong type').toEqual([]);

  for (const entry of nulls) {
    test.info().annotations.push({ type: 'schema-observation', description: `${entry} is null` });
  }
  if (nulls.size > 0) {
    console.log(`schema-observation: null in ${[...nulls].join(', ')}`);
  }
}
