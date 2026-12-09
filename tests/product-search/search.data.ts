// Test data for Product Search (plan section 1). No counts, IDs, prices or order.
export const apiBaseUrl = 'https://api.practicesoftwaretesting.com/';

// At most this many result or listing pages are read when looking for a product.
// Reaching it while more pages remain is reported as incomplete verification.
export const maxPages = 10;

export const knownProducts = {
  pliers: 'Pliers',
  longNosePliers: 'Long Nose Pliers',
} as const;

export const terms = {
  knownWord: 'Pliers',
  noMatch: 'zzqxv',
  empty: '',
  whitespace: '   ',
  // Valid control term, used to prove that an ignored submission sent nothing.
  control: 'saw',
  length2: 'ab',
  length3: 'saw',
  length40: 'x'.repeat(40),
  length41: 'x'.repeat(41),
} as const;

export type MatchingVariant = {
  id: 'a' | 'b' | 'c';
  rule: string;
  term: string;
  target: string;
};

export const matchingVariants: MatchingVariant[] = [
  { id: 'a', rule: 'word start', term: 'Plie', target: knownProducts.pliers },
  { id: 'b', rule: 'mixed case', term: 'pLiErS', target: knownProducts.pliers },
  { id: 'c', rule: 'word order', term: 'nose long', target: knownProducts.longNosePliers },
];

export const messages = {
  noResults: 'There are no products found.',
  caption: (term: string): string => `Searched for: ${term}`,
};
