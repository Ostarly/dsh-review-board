/** Inline SVG icons; no dependency on DSH Client UI packages. */

function Svg({ size = 16, className, children, strokeWidth = 1.8, viewBox = '0 0 24 24', fill = 'none' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={viewBox}
      fill={fill}
      stroke={fill === 'none' ? 'currentColor' : 'none'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export function GuideIcon({ size = 18, className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="7" width="13" height="22" rx="2.5" stroke="#3B73E8" strokeWidth="2" />
      <path d="M8.5 12.5h4M8.5 17h4M8.5 21.5h2.5" stroke="#3B73E8" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="19" y="7" width="13" height="22" rx="2.5" stroke="#E8733B" strokeWidth="2" />
      <path d="M23.5 12.5h4M23.5 17h4M23.5 21.5h2.5" stroke="#E8733B" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="m22.5 22.5 1.8 1.8 3.6-3.8"
        stroke="#E8733B"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ReviewIcon({ size = 14, className }) {
  return <GuideIcon size={size} className={className} />;
}

export function UploadIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </Svg>
  );
}

export function PointerIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M5 3.5 11 20l2.4-6.2L19.5 11 5 3.5Z" />
      <path d="m13.4 13.8 4.9 4.9" />
    </Svg>
  );
}

export function RulerIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="m3 16 13-13 5 5L8 21l-5-5Z" />
      <path d="m7 12 2 2M10 9l2 2M13 6l2 2" />
    </Svg>
  );
}

export function PipetteIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="m15 3 6 6" />
      <path d="m17 5-9.5 9.5c-.7.7-1 1.6-1.2 2.6L6 19l1.9-.3c1-.2 1.9-.5 2.6-1.2L20 8" />
      <path d="m3 21 3-1" />
    </Svg>
  );
}

export function MarkIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <rect x="4" y="5" width="16" height="14" rx="2" strokeDasharray="3 2.5" />
      <path d="M8 5v0M16 19v0" />
    </Svg>
  );
}

export function FitIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" />
    </Svg>
  );
}

export function ExpandIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  );
}

export function DownloadIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 4v11" />
      <path d="m7 11 5 5 5-5" />
      <path d="M4 19h16" />
    </Svg>
  );
}

export function RefreshIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M6.1 8.2A7 7 0 0 1 18.6 7L20 12M4 12l1.4 5A7 7 0 0 0 17.9 15.8" />
    </Svg>
  );
}

export function TrashIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </Svg>
  );
}

export function CloseIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Svg>
  );
}

export function LocateIcon({ size, className }) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </Svg>
  );
}

export function EditIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4M13 20h8" />
    </Svg>
  );
}
export function CopyIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
    </Svg>
  );
}
