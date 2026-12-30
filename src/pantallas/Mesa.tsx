/** La mesa de madera donde se apoya el diario: tablas, un plano, una brújula y unas hojas. */
export function Mesa() {
  return (
    <svg className="mesa" viewBox="0 0 1400 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1400" height="900" fill="#8f5d3b" />
      <path d="M0 0h1400v150H0zM0 300h1400v150H0zM0 600h1400v150H0z" fill="#875636" />
      <path
        d="M0 150h1400M0 300h1400M0 450h1400M0 600h1400M0 750h1400M330 0v150M980 150v150M210 300v150M1180 450v150M420 600v150M900 750v150"
        fill="none"
        stroke="#74482b"
        strokeWidth="3"
      />
      <g transform="rotate(-14 90 760)">
        <path d="M-90 620h340v340H-90z" fill="#efe2bf" />
        <path d="M-90 762q110-64 190 0t150-26" fill="none" stroke="#6fa3ad" strokeWidth="16" />
        <path d="M-90 662q130 58 340 8M40 620l58 340" fill="none" stroke="#c9a877" strokeWidth="7" />
        <path d="m130 822 18-34 18 34zm38 10 16-30 16 30z" fill="#5b7a45" />
      </g>
      <g transform="translate(1290 130) rotate(18)">
        <circle r="78" fill="#b98a35" />
        <circle r="64" fill="#f8efdb" />
        <path d="M0-50 12 0h-24z" fill="#a8452f" />
        <path d="M0 50 12 0h-24z" fill="#26382f" />
        <circle r="6" fill="#b98a35" />
      </g>
      <path d="M1230 900q20-120 130-190-10 120-90 190zM1330 900q0-90 70-130v130z" fill="#5f7f40" />
    </svg>
  )
}
