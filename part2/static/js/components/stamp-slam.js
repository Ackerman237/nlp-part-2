let filterCounter = 0;

const CATEGORY_TONE_MAP = {
  Infrastruktur: "infrastruktur",
  Kesehatan: "kesehatan",
  "Pelayanan Administrasi": "administrasi",
  Pendidikan: "pendidikan",
  "Transportasi Publik": "transportasi",
};

export function resolveStampTone(labelOrStatus, { lowConfidence = false } = {}) {
  if (labelOrStatus === "out_of_domain") return "out_of_domain";
  if (labelOrStatus === "error") return "error";
  if (lowConfidence) return "ragu";
  return CATEGORY_TONE_MAP[labelOrStatus] || "default";
}

export function createStampSlam({
  title = "TERKLASIFIKASI",
  sub = "KELOMPOK 6",
  tone = "default",
  animate = true,
} = {}) {
  filterCounter += 1;
  const filterId = `stamp-ink-${filterCounter}`;
  const gradWood = `stamp-wood-${filterCounter}`;
  const gradMetal = `stamp-metal-${filterCounter}`;
  const gradKnob = `stamp-knob-${filterCounter}`;

  const wrap = document.createElement("div");
  wrap.className = `stamp-slam ${animate ? "is-animating" : "is-settled"}`;
  wrap.dataset.tone = tone;
  wrap.setAttribute("aria-hidden", "true");

  const cleanSub = `★ ${String(sub).toUpperCase()} ★`;

  wrap.innerHTML = `
    <div class="stamp-slam-shadow"></div>
    <div class="stamp-slam-ring"></div>
    <svg class="stamp-slam-sparks" viewBox="0 0 480 160">
      <circle cx="-18" cy="36" r="5"/>
      <circle cx="-36" cy="96" r="3"/>
      <circle cx="14" cy="182" r="4"/>
      <circle cx="120" cy="-26" r="3"/>
      <circle cx="392" cy="-18" r="5"/>
      <circle cx="498" cy="52" r="4"/>
      <circle cx="488" cy="132" r="6"/>
      <circle cx="330" cy="184" r="3"/>
    </svg>
    <svg class="stamp-slam-cap" viewBox="0 0 480 160">
      <defs>
        <filter id="${filterId}" x="-5%" y="-10%" width="110%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" result="g"/>
          <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4 0 0 0 3.9" result="m"/>
          <feComposite in="g" in2="m" operator="in"/>
        </filter>
      </defs>
      <g filter="url(#${filterId})" fill="none" stroke="currentColor">
        <rect x="6" y="6" width="468" height="148" rx="8" stroke-width="10"/>
        <rect x="22" y="22" width="436" height="116" rx="3" stroke-width="3"/>
        <text x="240" y="90" text-anchor="middle" textLength="380" lengthAdjust="spacingAndGlyphs" fill="currentColor" stroke="none" font-size="40" font-weight="900" letter-spacing="5">${title}</text>
        <text x="240" y="124" text-anchor="middle" ${cleanSub.length > 20 ? 'textLength="360" lengthAdjust="spacingAndGlyphs"' : ""} fill="currentColor" stroke="none" font-size="16" font-weight="700" letter-spacing="4">${cleanSub}</text>
      </g>
    </svg>
    ${
      animate
        ? `<svg class="stamp-slam-tool" viewBox="0 0 480 330">
      <defs>
        <linearGradient id="${gradWood}" x1="0" x2="1"><stop stop-color="#4A2A12"/><stop offset=".32" stop-color="#C98B4E"/><stop offset=".55" stop-color="#9A602E"/><stop offset="1" stop-color="#3B200D"/></linearGradient>
        <linearGradient id="${gradMetal}" x1="0" x2="1"><stop stop-color="#5C616B"/><stop offset=".3" stop-color="#F4F5F8"/><stop offset=".6" stop-color="#9BA0AA"/><stop offset="1" stop-color="#454A53"/></linearGradient>
        <radialGradient id="${gradKnob}" cx=".35" cy=".28" r=".8"><stop stop-color="#E5AE72"/><stop offset=".5" stop-color="#96602F"/><stop offset="1" stop-color="#2E1808"/></radialGradient>
      </defs>
      <circle cx="240" cy="66" r="62" fill="url(#${gradKnob})"/>
      <path d="M210 118h60c-14 30-4 62 34 88H176c38-26 48-58 34-88z" fill="url(#${gradWood})"/>
      <rect x="160" y="200" width="160" height="22" rx="6" fill="url(#${gradMetal})"/>
      <rect x="18" y="220" width="444" height="70" rx="14" fill="url(#${gradWood})"/>
      <rect x="18" y="232" width="444" height="6" fill="#fff" opacity=".18"/>
      <rect x="8" y="290" width="464" height="14" fill="url(#${gradMetal})"/>
      <rect x="14" y="304" width="452" height="22" rx="5" fill="currentColor"/>
    </svg>`
        : ""
    }
  `;

  return wrap;
}
