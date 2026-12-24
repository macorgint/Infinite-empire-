import { t } from "@/i18n";

/** Portrait provisoire en SVG, à remplacer par une image de `public/assets/portraits`. */
export function RulerPortrait({ name }: { name: string }) {
  return (
    <svg className="portrait" viewBox="0 0 120 140" role="img" aria-label={t.ruler.portrait(name)}>
      <defs>
        <linearGradient id="portrait-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f6f78" />
          <stop offset="1" stopColor="#e2c078" />
        </linearGradient>
        <linearGradient id="portrait-skin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b87a4b" />
          <stop offset="1" stopColor="#8d5632" />
        </linearGradient>
      </defs>
      <path d="M0 0h120v140H0Z" fill="url(#portrait-sky)" />
      <circle cx="60" cy="50" r="43" fill="#f2cf7c" opacity=".55" />
      <path d="M33 54C27 82 25 100 20 118h80c-5-18-7-36-13-64Z" fill="#17294b" />
      <path d="M31 66h14M29 78h15M27 90h16M25 102h17M89 66H75M91 78H76M93 90H77M95 102H78" stroke="#d3a74f" strokeWidth="3.5" />
      <path d="M51 82h18v22H51Z" fill="#8a5431" />
      <path d="M12 140c3-22 20-32 48-32s45 10 48 32Z" fill="url(#portrait-skin)" />
      <path d="M26 140c4-20 16-30 34-30s30 10 34 30Z" fill="#d3a74f" />
      <path d="M33 140c4-16 13-24 27-24s23 8 27 24Z" fill="#238a87" />
      <path d="M40 140c3-12 9-18 20-18s17 6 20 18Z" fill="#a4472f" />
      <path d="M46 140c2-8 6-12 14-12s12 4 14 12Z" fill="#d3a74f" />
      <path d="M41 50c0 26 8 39 19 39s19-13 19-39c0-14-38-14-38 0Z" fill="url(#portrait-skin)" />
      <path d="M43 57.500q6-4 13-.5M77 57.500q-6-4-13-.5" stroke="#2a1a12" strokeWidth="1.8" fill="none" />
      <path d="M44 63.500q6-5 12 0-6 3.5-12 0Zm20 0q6-5 12 0-6 3.5-12 0Z" fill="#fbf1da" />
      <circle cx="50.5" cy="63" r="2" fill="#1c5c60" />
      <circle cx="69.5" cy="63" r="2" fill="#1c5c60" />
      <path d="M44 63.500l-5 1.500M76 63.500l5 1.500M44 63.500q6-5 12 0M64 63.500q6-5 12 0" stroke="#1d1410" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M60 61v11q-3 2.5-4.5 0" stroke="#6b3d22" strokeWidth="1.4" fill="none" />
      <path d="M53.5 79q3.5-2 6.5-.5 3-1.5 6.5.5-6.5 5-13 0Z" fill="#8c2f27" />
      <path d="M33 56c0-26 10-36 27-36s27 10 27 36c-8-9-17-11-27-11s-19 2-27 11Z" fill="#17294b" />
      <path d="M35 51c7-8 15-10 25-10s18 2 25 10l1 6c-8-8-17-10-26-10s-18 2-26 10Z" fill="#d3a74f" />
      <path d="M41 25 36 6l13 9L60 1l11 14 13-9-5 19c-10-6-28-6-38 0Z" fill="#d3a74f" stroke="#8c6727" strokeWidth="1" />
      <path d="m60 9 5 8-5 9-5-9Z" fill="#59c4bb" stroke="#17626a" strokeWidth="1" />
      <circle cx="60" cy="45" r="4" fill="#a4472f" stroke="#f0d38a" strokeWidth="1.4" />
      <path d="M36 72v12M84 72v12" stroke="#59c4bb" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
