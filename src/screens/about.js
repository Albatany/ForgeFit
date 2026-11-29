import { t } from '../i18n/index.js';
import { mascot } from '../ui/html.js';

export const VERSION = '2.0.0';

export function render() {
  return `<header class="page-head"><div><h1>${t('about.title')}</h1><p class="lead">${t('about.lead')}</p></div></header>
    <section class="panel about">${mascot('lg', t('about.mascotAlt'))}
      <div><p class="panel-text">${t('about.body')}</p><p class="meta">${t('app.version', { version: VERSION })}</p>
      <h2>${t('about.creditsTitle')}</h2><ul class="credits">
        <li>${t('about.creditFonts')}</li><li>${t('about.creditData')}</li><li>${t('about.creditMascot')}</li></ul>
      <p class="footnote">${t('about.disclaimer')}</p></div></section>`;
}
