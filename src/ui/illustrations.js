// Original line illustrations in the icon stroke style. Colours come from CSS classes (tokens), never inline.
export const ILLUSTRATIONS = {
  plate: `<svg class="ill ill-plate" viewBox="0 0 160 160" aria-hidden="true">
    <circle class="ill-fill" cx="80" cy="80" r="70"/><circle class="ill-line" cx="80" cy="80" r="70"/><circle class="ill-line ill-soft" cx="80" cy="80" r="56"/>
    <circle class="ill-line" cx="80" cy="80" r="16"/><circle class="ill-hub" cx="80" cy="80" r="7"/>
    <path class="ill-line ill-accent" d="M80 30a50 50 0 0 1 43 25M37 105a50 50 0 0 0 43 25"/>
    <rect class="ill-line ill-soft" x="64" y="34" width="32" height="12" rx="6"/><rect class="ill-line ill-soft" x="64" y="114" width="32" height="12" rx="6"/></svg>`,
  barbell: `<svg class="ill ill-barbell" viewBox="0 0 240 120" aria-hidden="true">
    <path class="ill-line" d="M14 60h212"/><path class="ill-line ill-soft" d="M70 54v12M170 54v12"/>
    <rect class="ill-fill ill-line" x="30" y="22" width="16" height="76" rx="4"/><rect class="ill-fill ill-line" x="48" y="32" width="12" height="56" rx="4"/>
    <rect class="ill-fill ill-line" x="194" y="22" width="16" height="76" rx="4"/><rect class="ill-fill ill-line" x="180" y="32" width="12" height="56" rx="4"/>
    <path class="ill-line ill-accent" d="M38 30v60M202 30v60"/><path class="ill-line ill-soft" d="M96 60h48" stroke-dasharray="2 6"/></svg>`,
  kettlebell: `<svg class="ill ill-kettlebell" viewBox="0 0 140 160" aria-hidden="true">
    <path class="ill-line" d="M44 64V46a26 26 0 0 1 52 0v18"/><path class="ill-line ill-soft" d="M54 62V48a16 16 0 0 1 32 0v14"/>
    <path class="ill-fill ill-line" d="M70 58c-30 0-50 22-50 50 0 18 8 32 18 40h64c10-8 18-22 18-40 0-28-20-50-50-50Z"/>
    <path class="ill-line ill-accent" d="M44 116a28 28 0 0 0 20 22"/><path class="ill-line ill-soft" d="M40 148h60"/></svg>`,
};
export const illustration = name => ILLUSTRATIONS[name] || '';
