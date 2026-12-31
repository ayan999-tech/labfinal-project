import React from "react";
export function Sub() {
  return (
    <g stroke="#003d38" strokeWidth="3" strokeLinejoin="round">
      <path
        fill="#ffbe44"
        d="M-69 1l-37-22v43L-69 11M-37-20l7-26h39l10 27M-50 28v15h86V26"
      />
      <path fill="none" strokeWidth="6" d="M-18-46v-15h14M-63 44H54" />
      <rect x="-82" y="-30" width="162" height="63" rx="32" fill="#ffda6d" />
      <path
        fill="#eaa342"
        stroke="none"
        d="M-77 12H75Q67 31 49 31H-50Q-69 30-77 12"
      />
      <path d="M-52-29v59M-41-29v59M-21-6h21m-21 8h21m-21 8h21" fill="none" />
      <circle cx="42" r="26" fill="#fff2b1" />
      <circle cx="42" r="19" fill="#09554e" />
      <path
        d="M31-3q4-10 14-9"
        fill="none"
        stroke="#a9efda"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="-1" cy="-61" r="5" fill="#ff895d" />
    </g>
  );
}
export default function Scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 700 670"
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label="A yellow research submersible scanning an under-ice canyon"
    >
      <defs>
        <linearGradient id="sea" x2="0" y2="1">
          <stop stopColor="#013e37" />
          <stop offset=".58" stopColor="#127b72" />
          <stop offset="1" stopColor="#83cbb0" />
        </linearGradient>
        <linearGradient id="beam">
          <stop stopColor="#fff4b0" stopOpacity=".64" />
          <stop offset="1" stopColor="#fff4b0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="700" height="670" fill="url(#sea)" />
      <path
        fill="#bcffdf"
        opacity=".055"
        d="M440 0H580L224 670H0ZM607 0H658L433 670H320Z"
      />
      {[85, 135, 185, 235].map((r) => (
        <circle
          key={r}
          cx="329"
          cy="390"
          r={r}
          fill="none"
          stroke="#befde8"
          opacity=".24"
          strokeDasharray={r === 185 ? "5 7" : ""}
        />
      ))}
      {Array.from({ length: 90 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 173) % 700}
          cy={215 + ((i * 139) % 436)}
          r={(i % 3) * 0.7 + 0.5}
          fill="white"
          opacity=".46"
        />
      ))}
      <path
        fill="#23796e"
        d="M0 399l123 67 74 94 104 22 66 53 87-102 88-21 45-70 113-83v311H0"
      />
      <path
        fill="#07574e"
        d="M0 338l53 42 33 108 52 16 70 81 83 33 34 52H0M700 302l-55 57-21 99-66 47-21 72-92 23-45 70h300"
      />
      <path
        fill="#013e37"
        d="M0 415l42 49 29 89 57 23 49 53 101 41H0M700 412l-56 77-22 83-51 31-29 36-76 31h234"
      />
      <g transform="translate(321 423) rotate(-8) scale(1.14)">
        <path fill="url(#beam)" d="M77-9L325-86V90L77 9Z" />
        <Sub />
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          cx={188 - 13 * i}
          cy={432 - i * i * 4}
          r={4 + i}
          stroke="#adf4db"
          fill="none"
        />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          transform={
            "translate(" +
            (380 + i * 27) +
            " " +
            (560 - i * 8 + (i % 2) * 20) +
            ")"
          }
          fill="#034b43"
          d="M0 0q10-9 22 0l7-5v10l-7-5Q10 9 0 0"
        />
      ))}
    </svg>
  );
}
