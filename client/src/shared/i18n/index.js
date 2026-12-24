import en from './en.js';
import uk from './uk.js';

const DICTS = { en, uk };

export function makeTranslator(lang) {
  const dict = DICTS[lang] || DICTS.en;
  return (key) => dict[key] ?? DICTS.en[key] ?? key;
}
