import './space-theme.css';

export default function SpaceLogo() {
  return (
    <span className="space-logo">
      <svg viewBox="0 0 36 48" fill="none" strokeLinecap="round" aria-hidden>
        <path
          d="M21 31C0 30 1 5 17 5C34 5 32 24 22 23C19 23 16 21 16 17"
          stroke="#ffc626"
          strokeWidth="4.9"
        />
        <path d="M13 37h11m-9 5h7m-5 4h3" stroke="#faf9f6" strokeWidth="2.6" />
      </svg>
      <span>
        Hellom<span>space</span>
      </span>
    </span>
  );
}
