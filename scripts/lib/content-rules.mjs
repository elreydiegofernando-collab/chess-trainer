// Content rules for text in the data files (PLAN 2.6; T11 now, T13's walker later).
// Pure functions, no file access. One list of British spellings lives here so the opening names
// and the lesson check read the same words.
//
//   badString(text)       a reason or null: the PLAN 2.6 rule set for ANY string or key
//   badName(text)         a reason or null: badString plus the rules for a shown name
//   walkStrings(v, fn)    calls fn(text, path, isKey) for every string value and every key at any depth
//   checkData(value)      the list of "path: reason" problems for a whole parsed JSON value

// Word starts only, so that "analysis" and "centered" do not match. American spelling is the rule.
export const BRITISH = new RegExp('\\b(?:' + [
  'defence', 'offence', 'pretence', 'centre', 'theatre', 'metre', 'litre', 'fibre', 'colour', 'favour', 'honour', 'humour',
  'labour', 'neighbour', 'behaviour', 'flavour', 'rumour', 'harbour', 'programme', 'licence', 'catalogue', 'dialogue',
  'grey', 'manoeuvre', 'judgement', 'ageing', 'cheque', 'tyre', 'kerb', 'plough', 'sceptic', 'aluminium', 'whilst', 'towards',
  'labelled', 'travelled', 'cancelled', 'modelled', 'levelled', 'fuelled', 'signalled', 'counsellor', 'fulfil(?!l)', 'enrol(?!l)',
  'analyse[sd]?', 'analysing', 'paralyse', '[a-z]*(?:organis|recognis|realis|prioritis|summaris|specialis|criticis|authoris|minimis|maximis|utilis|apologis|emphasis(?:e|ing))[a-z]*',
].join('|') + ')', 'i');

const CONTROL = /\p{Cc}/u; // C0 and C1 controls, tab and newline included
const FORMAT = /\p{Cf}/u; // bidi overrides, zero-width characters, soft hyphen
const LINE_SEP = /[\p{Zl}\p{Zp}]/u; // U+2028 and U+2029
const URL_LIKE = /(?:^|[^a-z0-9])(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i;

// The PLAN 2.6 rule set for a string or a key: no <, >, &#, javascript:, URL, control character,
// Unicode format character, or U+2028/U+2029. Returns a reason or null.
export function badString(text) {
  if (typeof text !== 'string') return 'not a string';
  if (/[<>]/.test(text)) return 'a < or > character';
  if (text.includes('&#')) return 'an &# character reference';
  if (/javascript\s*:/i.test(text)) return 'javascript:';
  if (URL_LIKE.test(text)) return 'a URL';
  if (CONTROL.test(text)) return 'a control character';
  if (FORMAT.test(text)) return 'a Unicode format character';
  if (LINE_SEP.test(text)) return 'U+2028 or U+2029';
  return null;
}

// A shown name: the 2.6 rules, then length, spaces, dashes, character set, markup, British spelling.
export function badName(name) {
  if (typeof name !== 'string' || name.length === 0) return 'empty';
  if (name.length > 120) return 'too long';
  const general = badString(name);
  if (general) return general;
  if (name !== name.trim() || /\s{2}/.test(name)) return 'stray spaces';
  if (/[‐-―−]/.test(name)) return 'a long dash';
  if (/[^\x20-\x7eÀ-ɏ]/.test(name)) return 'a character outside printable ASCII and Latin letters';
  if (/[`\\{}]/.test(name)) return 'markup or a backslash';
  if (BRITISH.test(name)) return 'British spelling';
  return null;
}

export function walkStrings(value, fn, path = '$') {
  if (typeof value === 'string') fn(value, path, false);
  else if (Array.isArray(value)) value.forEach((v, i) => walkStrings(v, fn, `${path}[${i}]`));
  else if (value !== null && typeof value === 'object') {
    for (const k of Object.keys(value)) {
      fn(k, `${path}.${k}`, true);
      walkStrings(value[k], fn, `${path}.${k}`);
    }
  }
}

export function checkData(value) {
  const problems = [];
  walkStrings(value, (text, path, isKey) => {
    const why = badString(text);
    if (why) problems.push(`${path}${isKey ? ' (key)' : ''}: ${why}`);
  });
  return problems;
}
