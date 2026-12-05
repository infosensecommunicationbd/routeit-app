/** "1 order" / "2 orders" — the count followed by the noun, pluralised. */
export const pluralize = (count: number, singular: string, plural: string = `${singular}s`): string =>
  `${count} ${count === 1 ? singular : plural}`;
