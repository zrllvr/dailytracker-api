export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // Latin diacritics (é -> e, è -> e, ç -> c)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/['’`\-_/\\.,()+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesSearchQuery(
  query: string,
  fields: Array<string | undefined | null>
): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;

  const tokens = normQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeSearchText(fields.filter(Boolean).join(' '));
  const compactHaystack = haystack.replace(/\s+/g, '');

  return tokens.every(
    (token) => haystack.includes(token) || compactHaystack.includes(token)
  );
}
