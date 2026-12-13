/**
 * SKU Utilities for auto-generating clean, unique product SKUs.
 */

const cleanAlphaNum = (value: string): string =>
  (value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

const getPrefix = (brand?: string, name?: string): string => {
  const brandWords = (brand || '').trim().split(/\s+/).filter(Boolean);
  if (brandWords.length >= 2) {
    return brandWords
      .slice(0, 3)
      .map((w) => cleanAlphaNum(w)[0] || '')
      .join('')
      .slice(0, 3) || 'PRD';
  }
  if (brandWords.length === 1) {
    const code = cleanAlphaNum(brandWords[0]).slice(0, 3);
    if (code.length >= 2) return code;
  }

  const nameWords = (name || '').trim().split(/\s+/).filter(Boolean);
  if (nameWords.length >= 2) {
    const initials = nameWords
      .slice(0, 3)
      .map((w) => cleanAlphaNum(w)[0] || '')
      .join('');
    if (initials.length >= 2) return initials;
  }
  if (nameWords.length === 1) {
    const code = cleanAlphaNum(nameWords[0]).slice(0, 3);
    if (code.length >= 2) return code;
  }

  return 'PRD';
};

const getNameCode = (name?: string): string => {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) {
    return cleanAlphaNum(words[0]).slice(0, 3);
  }
  return words
    .slice(0, 3)
    .map((w) => cleanAlphaNum(w)[0] || '')
    .join('');
};

/**
 * Generates an uppercase, unique SKU such as "APX-WE-4821" or "PRD-4821".
 */
export function generateProductSku(
  name?: string,
  brand?: string,
  existingSkus: string[] = []
): string {
  const prefix = getPrefix(brand, name);
  const nameCode = brand?.trim() ? getNameCode(name) : '';
  const existing = new Set(existingSkus.map((s) => (s || '').trim().toUpperCase()));

  for (let attempt = 0; attempt < 20; attempt++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = nameCode ? `${prefix}-${nameCode}-${num}` : `${prefix}-${num}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }

  const fallback = Date.now().toString().slice(-5);
  return nameCode ? `${prefix}-${nameCode}-${fallback}` : `${prefix}-${fallback}`;
}
