import { normalizeRepository } from './repository';

describe('normalizeRepository', () => {
  test('accepts an owner/name pair with surrounding whitespace', () => {
    expect(normalizeRepository('  octo/demo  ')).toBe('octo/demo');
  });

  test('accepts a GitHub URL and removes its trailing slash', () => {
    expect(normalizeRepository('https://github.com/octo/demo/')).toBe('octo/demo');
  });

  test.each([
    '',
    'octo',
    'octo/demo/extra',
    'https://example.com/octo/demo',
    'octo name/demo',
  ])('rejects invalid repository input: %s', (value) => {
    expect(normalizeRepository(value)).toBeNull();
  });
});
