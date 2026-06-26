import { normalizeUrl } from '../src/background/normalizer';

describe('URL Normalization', () => {
  it('lowercases hostnames and removes trailing slashes', () => {
    expect(normalizeUrl('https://EXAMPLE.com/')).toBe('https://example.com');
  });

  it('removes fragments', () => {
    expect(normalizeUrl('https://example.com/page#section')).toBe('https://example.com/page');
  });

  it('rejects invalid schemes', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('mailto:test@test.com')).toBeNull();
  });

  it('handles deep paths correctly', () => {
    expect(normalizeUrl('https://example.com/a/b/c/')).toBe('https://example.com/a/b/c');
  });
});
