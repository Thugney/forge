// Hva som regnes som UI-arbeid, ut fra filstien. Brukes av ui-guard, health og onboard.
const UI_EXT = /\.(tsx|jsx|vue|svelte|astro|mdx|css|scss|sass|less|html?|blade\.php|erb|ejs|twig|hbs|mjml|cshtml|razor)$/i;
const TEXT_FILE = /(^|\/)(locales?|i18n|messages|lang|translations?)\/([^/]+\/){0,3}[^/]+\.(json|ya?ml|po|ts|js)$/i;
// Språkfiler og designverdier som heter det de er: i18n-nb.ts, messages.en.json, tailwind.config.ts, theme.ts.
const NAMED = /(^|\/)((i18n|locales?|messages|translations?)[-._][^/]*\.(ts|js|json)|tailwind\.config\.[cm]?[jt]s|(theme|tokens)\.(ts|js|json|css))$/i;
const NOT_UI = /((^|\/)(tests?|__tests__|specs?|e2e|node_modules|dist|coverage|\.next|playwright-report)\/|\.(test|spec|stories)\.[a-z]+$)/i;

/**
 * True når fila er noe en person ser: side, komponent, stil eller brukertekst.
 * Gi stien relativt til prosjektroten, ellers kan en mappe over prosjektet (…/tests/shop/) gi feil svar.
 * Listen er et beste gjett; regel 20 gjelder uansett.
 */
export function isUiFile(file) {
  if (typeof file !== 'string' || !file) return false;
  const f = file.replace(/\\/g, '/');
  if (NOT_UI.test(f)) return false;
  return UI_EXT.test(f) || TEXT_FILE.test(f) || NAMED.test(f);
}

/** Designfilene agenten skal lese før UI-arbeid. */
export const DESIGN_FILES = ['DESIGN.md', 'PRODUCT.md'];
