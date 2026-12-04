const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

/** Returns true when text actually contains Urdu/Arabic characters. */
export function hasArabicScript(text?: string | null): boolean {
  if (!text) return false;
  return ARABIC_SCRIPT_RE.test(text);
}

/**
 * Picks clean display font without flipping horizontal layout direction.
 * Latin names/titles always stay in crisp Plus Jakarta Sans display even when app language is Urdu.
 */
export function displayFontClass(text: string | undefined | null, fallbackUr: boolean): string {
  if (text ? hasArabicScript(text) : fallbackUr) {
    return "urdu-display";
  }
  return "font-editorial";
}
