// Hva som regnes som UI-arbeid, ut fra filstien. Brukes av ui-guard, health og onboard.
const UI_EXT = /\.(tsx|jsx|vue|svelte|astro|css|scss|sass|less|html?|blade\.php|erb|twig|hbs|cshtml|razor)$/i;
const TEXT_FILE = /(^|\/)(locales?|i18n|messages|lang|translations?)\/[^/]+(\/[^/]+)?\.(json|ya?ml|po)$/i;
const NOT_UI = /((^|\/)(tests?|__tests__|specs?|e2e|node_modules|dist|build|coverage|\.next)\/|\.(test|spec|stories)\.[a-z]+$)/i;

/** True når fila er noe en person ser: side, komponent, stil eller brukertekst. */
export function isUiFile(file) {
  if (typeof file !== 'string' || !file) return false;
  const f = file.replace(/\\/g, '/');
  if (NOT_UI.test(f)) return false;
  return UI_EXT.test(f) || TEXT_FILE.test(f);
}

/** Designfilene agenten skal lese før UI-arbeid. */
export const DESIGN_FILES = ['DESIGN.md', 'PRODUCT.md'];
