/** Íconos propios, trazo redondeado, heredan el color del texto. */

export function Logo() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#2c5b3c" />
      <path d="M12 36 L32 18 L52 36" fill="none" stroke="#f2ecdd" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 36 V50 H46 V36" fill="none" stroke="#f2ecdd" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29 50 V40 H35 V50" fill="none" stroke="#a8752c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Trazo({ children, size = 22 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function IconoCasa() {
  return (
    <Trazo>
      <path d="M4 11 L12 4 L20 11" />
      <path d="M6.5 10 V19 H17.5 V10" />
      <path d="M10.5 19 V14 H13.5 V19" />
    </Trazo>
  );
}

export function IconoCrear() {
  return (
    <Trazo>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8.5 V15.5 M8.5 12 H15.5" />
    </Trazo>
  );
}

export function IconoTransparencia() {
  return (
    <Trazo>
      <path d="M3 18 H21" />
      <path d="M12 4 V18" />
      <path d="M5 8 H9 M15 8 H19" />
      <circle cx="7" cy="14" r="2.4" />
      <circle cx="17" cy="14" r="2.4" />
    </Trazo>
  );
}

export function IconoCuenta() {
  return (
    <Trazo>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 19 C5 15.5 8 13.5 12 13.5 C16 13.5 19 15.5 19 19" />
    </Trazo>
  );
}

export function IconoCandado() {
  return (
    <Trazo size={18}>
      <rect x="5" y="10.5" width="14" height="9" rx="2.5" />
      <path d="M8 10.5 V7.8 A4 4 0 0 1 16 7.8 V10.5" />
    </Trazo>
  );
}

export function IconoEnlace() {
  return (
    <Trazo size={18}>
      <path d="M9 15 L15 9" />
      <path d="M11 6.5 L13 4.5 A3.7 3.7 0 0 1 18.2 9.7 L16.5 11.4" />
      <path d="M13 17.5 L11 19.5 A3.7 3.7 0 0 1 5.8 14.3 L7.5 12.6" />
    </Trazo>
  );
}

/** Franja decorativa del hero: casitas del barrio bajo un mismo techo. */
export function Skyline() {
  return (
    <svg className="hero-skyline" viewBox="0 0 1080 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {/* bases */}
      <path d="M0 120 H1080 V104 H0 Z" fill="#e2ead8" />
      {/* arco de fútbol con red */}
      <g stroke="#2c5b3c" strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M60 104 V38 A26 26 0 0 1 112 38 V104" />
        <path d="M64 66 H108 M66 82 H106 M70 52 H102" strokeWidth="2.5" />
      </g>
      {/* casa con techo alto */}
      <g>
        <path d="M170 104 V60 H240 V104" fill="#fbf8ef" stroke="#2c5b3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M158 62 L205 26 L252 62" fill="#2c5b3c" />
        <rect x="196" y="82" width="18" height="22" fill="#a8752c" stroke="#8a4a2b" strokeWidth="3" />
      </g>
      {/* escuela: nave con campanario */}
      <g>
        <path d="M320 104 V56 H460 V104" fill="#fbf8ef" stroke="#2c5b3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M306 58 L390 20 L474 58" fill="none" stroke="#2c5b3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M386 20 V2" stroke="#8a4a2b" strokeWidth="4" />
        <path d="M386 8 A9 9 0 0 1 386 26 A9 9 0 0 1 386 8" fill="#a8752c" stroke="#8a4a2b" strokeWidth="2.5" />
        <g fill="#e2ead8" stroke="#8a4a2b" strokeWidth="2.5">
          <rect x="338" y="70" width="22" height="16" rx="3" />
          <rect x="379" y="70" width="22" height="16" rx="3" />
          <rect x="420" y="70" width="22" height="16" rx="3" />
        </g>
      </g>
      {/* árbol */}
      <g>
        <path d="M560 104 V74" stroke="#8a4a2b" strokeWidth="6" strokeLinecap="round" />
        <circle cx="560" cy="58" r="22" fill="#2c5b3c" />
        <circle cx="544" cy="70" r="14" fill="#234a31" />
        <circle cx="577" cy="70" r="13" fill="#234a31" />
      </g>
      {/* casa con techo a dos aguas */}
      <g>
        <path d="M660 104 V62 H730 V104" fill="#fbf8ef" stroke="#2c5b3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M648 64 L695 28 L742 64" fill="#a8752c" stroke="#8a4a2b" strokeWidth="4" strokeLinejoin="round" />
        <rect x="686" y="80" width="18" height="24" fill="#e2ead8" stroke="#2c5b3c" strokeWidth="3" />
      </g>
      {/* banco de plaza */}
      <g stroke="#8a4a2b" strokeWidth="5" strokeLinecap="round">
        <path d="M790 84 H880" />
        <path d="M798 84 V104 M872 84 V104" />
        <path d="M790 72 H880" strokeWidth="4" />
      </g>
      {/* farol */}
      <g stroke="#8a4a2b" strokeWidth="4" strokeLinecap="round">
        <path d="M940 104 V40" />
        <circle cx="940" cy="34" r="8" fill="#a8752c" />
      </g>
      {/* casa chica con techo plano */}
      <g>
        <path d="M990 104 V66 H1050 V104" fill="#fbf8ef" stroke="#2c5b3c" strokeWidth="5" strokeLinejoin="round" />
        <path d="M982 68 L1020 44 L1058 68" fill="none" stroke="#2c5b3c" strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="1008" y="82" width="24" height="22" fill="#a8752c" stroke="#8a4a2b" strokeWidth="3" />
      </g>
    </svg>
  );
}
