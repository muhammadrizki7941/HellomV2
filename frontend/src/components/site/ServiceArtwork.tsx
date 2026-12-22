import { useId } from 'react';

// Preserve the original illustrations on existing member dashboards.
const art = {
  business: {
    x: 6,
    outline: 'M5 138L47 127 47 125 81 116 93 28 210 48 198 140 200 141 199 146 130 173 5 143Z',
  },
  wcc: {
    x: 284,
    outline:
      'M316 63Q313 51 322 49L334 45V41L362 36Q360 26 365 24L407 16Q412 15 429 19L432 26Q458 29 462 43C508 40 511 131 459 139Q443 141 426 131L411 128 389 134Q387 142 367 147Q361 148 355 146L329 136Q323 134 323 125Z',
  },
  invitation: {
    x: 564,
    outline:
      'M598 136L615 35 690 46Q683 30 694 17C674 3 657 21 673 43L662 41C648 13 674 -8 699 14C730 -2 747 36 725 51L712 49C738 40 724 8 703 21Q710 37 699 48L775 63 756 165Z M697 26Q692 32 695 42Q700 36 697 26Z',
  },
  rental: {
    x: 834,
    outline:
      'M863 67Q863 36 889 31Q889 20 897 21L922 26Q929 27 928 42L1012 61Q1012 50 1020 50L1049 57Q1057 60 1056 73C1073 91 1071 115 1054 126C1046 170 1011 190 994 139Q963 150 957 108L947 105C946 131 909 132 901 109C862 145 831 123 863 67Z',
  },
};

export function ServiceArtwork({ service }: { service: keyof typeof art }) {
  const id = useId();
  const { x, outline } = art[service];
  return (
    <svg aria-hidden className="member-art" viewBox={x + ' 0 242 182'}>
      <defs>
        <clipPath id={id}>
          <path d={outline} clipRule="evenodd" />
        </clipPath>
      </defs>
      <image href="/images/rooms/objects.webp" width="1080" height="182" clipPath={'url(#' + id + ')'} />
    </svg>
  );
}
