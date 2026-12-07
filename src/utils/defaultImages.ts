function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PLACEHOLDER_DRINK_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420" width="420" height="420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF3C7"/>
      <stop offset="100%" stop-color="#FDE68A"/>
    </linearGradient>
    <linearGradient id="tea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#92400E"/>
    </linearGradient>
  </defs>
  <rect width="420" height="420" rx="36" fill="url(#bg)"/>
  <circle cx="210" cy="215" r="145" fill="#FFFBEB" opacity="0.7"/>
  <!-- Straw -->
  <rect x="225" y="45" width="16" height="120" rx="8" transform="rotate(14 225 45)" fill="#78350F"/>
  <!-- Cup body -->
  <path d="M135 140 L285 140 L262 335 C260 348 250 356 237 356 L183 356 C170 356 160 348 158 335 Z" fill="url(#tea)"/>
  <!-- Milk foam -->
  <path d="M135 140 L285 140 L280 185 Q245 202 210 185 Q175 168 140 185 Z" fill="#FFFBEB"/>
  <!-- Lid -->
  <rect x="125" y="122" width="170" height="22" rx="11" fill="#F59E0B"/>
  <!-- Pearls -->
  <circle cx="175" cy="328" r="11" fill="#451A03"/>
  <circle cx="202" cy="334" r="11" fill="#451A03"/>
  <circle cx="230" cy="330" r="11" fill="#451A03"/>
  <circle cx="190" cy="308" r="10" fill="#451A03"/>
  <circle cx="218" cy="310" r="10" fill="#451A03"/>
  <circle cx="244" cy="312" r="9" fill="#451A03"/>
</svg>
`);

export const PLACEHOLDER_PRODUCT_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420" width="420" height="420">
  <defs>
    <linearGradient id="pbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFE4E6"/>
      <stop offset="100%" stop-color="#FECDD3"/>
    </linearGradient>
    <linearGradient id="bottle" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FB7185"/>
      <stop offset="100%" stop-color="#E11D48"/>
    </linearGradient>
  </defs>
  <rect width="420" height="420" rx="36" fill="url(#pbg)"/>
  <circle cx="210" cy="220" r="140" fill="#FFF1F2" opacity="0.8"/>
  <!-- Podium -->
  <ellipse cx="210" cy="340" rx="110" ry="22" fill="#FDA4AF" opacity="0.6"/>
  <!-- Serum Bottle -->
  <rect x="155" y="160" width="110" height="175" rx="24" fill="url(#bottle)"/>
  <rect x="172" y="205" width="76" height="82" rx="12" fill="#FFF1F2" opacity="0.92"/>
  <!-- Neck & Cap -->
  <rect x="188" y="132" width="44" height="32" rx="6" fill="#FDE047"/>
  <rect x="178" y="88" width="64" height="48" rx="12" fill="#881337"/>
  <!-- Sparkles -->
  <circle cx="112" cy="135" r="8" fill="#FB7185" opacity="0.5"/>
  <circle cx="315" cy="155" r="12" fill="#F43F5E" opacity="0.35"/>
</svg>
`);

export const PLACEHOLDER_GADGET_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420" width="420" height="420">
  <defs>
    <linearGradient id="gbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF2F2"/>
      <stop offset="100%" stop-color="#FEE2E2"/>
    </linearGradient>
  </defs>
  <rect width="420" height="420" rx="36" fill="url(#gbg)"/>
  <circle cx="210" cy="210" r="138" fill="#FFFFFF" opacity="0.9"/>
  <!-- Headphones / Bag style icon -->
  <path d="M130 220 C130 155 290 155 290 220" fill="none" stroke="#DC2626" stroke-width="22" stroke-linecap="round"/>
  <rect x="110" y="205" width="42" height="86" rx="18" fill="#1F2937"/>
  <rect x="268" y="205" width="42" height="86" rx="18" fill="#1F2937"/>
  <circle cx="210" cy="285" r="24" fill="#F59E0B" opacity="0.25"/>
</svg>
`);
export const PLACEHOLDER_QR_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <rect width="160" height="160" fill="#ffffff"/>
  <g fill="none" stroke="#0f4c51" stroke-width="5">
    <path d="M20 53V20h33 M107 20h33v33 M20 107v33h33 M107 140h33v-33"/>
  </g>
  <text x="80" y="88" text-anchor="middle" font-family="sans-serif" font-size="34" fill="#0f4c51">QR</text>
  <text x="80" y="111" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#334155">BCEL One</text>
</svg>`);
