import './space-theme.css';

export default function SpaceLogo() {
  return (
    <span className="space-logo">
      <svg viewBox="0 0 36 48" fill="none" strokeLinecap="round" aria-hidden>
        <path d="M11 34C-2 24 2 5 17 5c16 0 18 22 5 22-3 0-5-1-6-3" stroke="#ffc626" strokeWidth="5.5" />
        <path d="M15 39h11m-8 5h5" stroke="white" strokeWidth="3" />
      </svg>
      <span>Hellom<span>space</span></span>
    </span>
  );
}
