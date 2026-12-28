interface ClinicLogoProps {
  idSuffix: string;
  className?: string;
}

export function ClinicLogo({ idSuffix, className = 'w-full h-full' }: ClinicLogoProps) {
  const gradId = `gmCrossGrad_${idSuffix}`;
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo Griya Medistra"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#173e6f" />
          <stop offset="60%" stopColor="#173e6f" />
          <stop offset="100%" stopColor="#0d9b76" />
        </linearGradient>
      </defs>
      <path d="M138 24 A84 84 0 1 0 138 176 A66 66 0 1 1 138 24 Z" fill="#e51d25" />
      <path
        d="M98 119 L72 119 A18 18 0 0 1 72 83 L98 83 L98 56 A18 18 0 0 1 134 56 L134 83 L160 83 A18 18 0 0 1 160 119 L134 119 L134 146 A18 18 0 0 1 98 146 L98 139"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
