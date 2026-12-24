import { t } from "@/i18n";

/** Vue provisoire de la capitale, à remplacer par une image de `public/assets/backgrounds`. */
export function CapitalVista() {
  return (
    <svg
      className="vista"
      viewBox="0 0 960 260"
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={t.capital.illustration}
    >
      <defs>
        <linearGradient id="vista-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d4a68" />
          <stop offset=".5" stopColor="#7fb0a4" />
          <stop offset=".85" stopColor="#f0d59a" />
        </linearGradient>
        <linearGradient id="vista-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fb3ab" />
          <stop offset="1" stopColor="#17426a" />
        </linearGradient>
      </defs>
      <path d="M0 0h960v260H0Z" fill="url(#vista-sky)" />
      <circle cx="480" cy="104" r="50" fill="#f8dc93" />
      <circle cx="480" cy="104" r="66" fill="none" stroke="#f8dc93" strokeWidth="1.5" opacity=".7" />
      <path d="M0 172 120 128l90 30 130-52 110 58 150-44 110 40 120-34 130 46v80H0Z" fill="#c69a63" opacity=".6" />
      <g stroke="#6d4a28" strokeWidth="1" strokeLinejoin="round">
        <path d="m250 196 92-118 34 118Z" fill="#f2deb0" />
        <path d="m342 78 34 118h58Z" fill="#b98d57" />
        <path d="m548 196 72-92 27 92Z" fill="#f2deb0" />
        <path d="m620 104 27 92h45Z" fill="#b98d57" />
        <path d="m324 101 18-23 18 23-12 0Z" fill="#dba63c" />
      </g>
      <path d="M0 194h960v24H0Z" fill="#a98450" />
      <g stroke="#5c3d20" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M52 200v-44h70v44ZM132 200v-62h56v62ZM770 200v-56h64v56ZM842 200v-38h76v38ZM704 200v-34h58v34Z" fill="#ecd3a0" />
        <path d="M46 156h82v-7H46ZM127 138h66v-7h-66ZM765 144h74v-7h-74ZM837 162h86v-7h-86ZM699 166h68v-7h-68Z" fill="#23817f" />
        <path d="M412 206 422 116h46l6 90ZM486 206l6-90h46l10 90Z" fill="#f7e6be" />
        <path d="M416 116h56v-9h-60ZM488 116h56l4-9h-60Z" fill="#23817f" />
        <path d="M472 206v-62h16v62Z" fill="#dfc28a" />
        <path d="M474 206v-40h12v40Z" fill="#33241a" />
        <path d="M426 200l5-74M442 200l2-74M518 200l-2-74M534 200l-5-74" stroke="#a4472f" strokeWidth="3" />
        <path d="M388 208v-88l5-11 5 11v88ZM562 208v-88l5-11 5 11v88Z" fill="#e3c88f" />
        <path d="m388 120 5-11 5 11ZM562 120l5-11 5 11Z" fill="#dba63c" />
      </g>
      <g fill="#33241a" opacity=".75">
        <path d="M66 200v-18h9v18ZM94 200v-18h9v18ZM144 170h7v10h-7ZM168 170h7v10h-7ZM784 172h8v11h-8ZM810 172h8v11h-8ZM862 184h8v16h-8ZM890 184h8v16h-8Z" />
      </g>
      <path d="M0 212h960v48H0Z" fill="url(#vista-river)" />
      <path d="M0 211h960" stroke="#f4dfae" strokeWidth="2" />
      <path d="M60 230h70M190 243h90M330 228h46M452 236h56M600 246h80M730 229h64M850 241h70M430 246h30M500 226h30" stroke="#f3dfa9" strokeWidth="1.5" opacity=".55" />
      <g stroke="#3f2a18" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M250 232h64l-10 12h-44Z" fill="#7a4b2a" />
        <path d="M286 180v50h30Z" fill="#f7e8c3" />
        <path d="M281 192v38h-22Z" fill="#dcbf86" />
        <path d="M676 228h50l-8 10h-34Z" fill="#7a4b2a" />
        <path d="M704 188v38h22Z" fill="#f7e8c3" />
      </g>
      <g stroke="#53702f" strokeWidth="4" fill="none" strokeLinecap="round">
        {[18, 214, 360, 596, 748, 938].map((x) => (
          <g key={x} transform={`translate(${x} 212)`}>
            <path d="M0 0q2-22 3-42" stroke="#6b4826" />
            <path d="M3-42q-12-9-20 5M3-42q-8-14-17-9M3-42q9-14 18-8M3-42q13-7 19 6M3-42q0 8-9 14M3-42q4 7 11 13" />
          </g>
        ))}
      </g>
    </svg>
  );
}
