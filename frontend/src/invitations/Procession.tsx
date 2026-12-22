import type { Theme } from './api';
import './procession.css';

function Courier() {
  return (
    <svg viewBox="0 0 160 120" className="iv-courier" strokeLinejoin="round" stroke="#b89974" fill="#fffdf6">
      <path className="iv-wing" d="M86 69Q58 59 45 12Q70 38 89 39Q104 41 98 68Z" fill="#ebe4de" />
      <path d="M18 53L57 63Q74 49 99 54Q117 32 134 56L149 61L133 63Q111 92 62 74L19 86Q9 82 22 74Q3 72 18 65Q6 58 18 53" />
      <circle cx="126" cy="54" r="2.3" fill="#38250f" />
      <path d="M133 56L149 61L132 63" fill="#d39640" />
      <path
        className="iv-wing"
        d="M100 65Q80 11 8 4Q9 13 31 21Q5 14 14 25L37 34Q13 30 25 41L48 49Q27 47 43 58Q72 77 100 65"
      />
      <g className="iv-letter">
        <path d="M143 61L110 84H154Z" fill="none" />
        <path d="M108 84H156V112H108Z" fill="#fbe6ce" />
        <path d="M108 84L132 101L156 84Z" />
        <circle cx="132" cy="99" r="4" fill="#a24847" />
      </g>
    </svg>
  );
}

function Gunungan() {
  return (
    <svg className="iv-kayon" viewBox="0 0 100 174" stroke="#e6ba66" strokeWidth="1.4" fill="#581920">
      <path d="M50 3Q44 32 13 73Q-10 106 22 135L50 154L78 135Q110 106 87 73Q56 32 50 3Z" />
      <path d="M50 21Q41 50 19 78Q1 105 27 130L50 145L73 130Q99 105 81 78Q59 50 50 21Z" fill="none" />
      <path d="M50 30V173M17 104L50 78L83 104L50 95Z" fill="#efbf64" />
      {[1, -1].map((k) => (
        <g key={k} transform={'translate(50 0) scale(' + k + ' 1)'}>
          <path
            d="M0 140V98L19 105V125ZM0 78Q30 69 18 60Q12 57 12 64Q16 65 16 62M0 66Q13 59 8 49Q3 53 7 56M0 89Q33 70 31 88M0 122Q17 101 11 114Q6 118 5 114"
            fill="none"
          />
          <circle cx="10" cy="126" r="2.7" fill="#efbf64" />
        </g>
      ))}
    </svg>
  );
}

export function Procession({ design, page }: { design: Theme['design']; page: string }) {
  if (page === 'rsvp' || page === 'gallery') return null;
  return (
    <div key={page} aria-hidden="true" className="iv-procession">
      {design === 'sky' && (
        <>
          <div className="iv-cloud" />
          <div className="iv-cloud iv-near" />
        </>
      )}
      {(design === 'meadow' || design === 'sky') && ['welcome', 'closing'].includes(page) && <Courier />}
      {design === 'heritage' && <Gunungan />}
      {design === 'seal' && page === 'welcome' && <div className="iv-light" />}
      {design === 'palace' && (
        <>
          <div className="iv-lantern" />
          <div className="iv-lantern iv-right" />
        </>
      )}
    </div>
  );
}
