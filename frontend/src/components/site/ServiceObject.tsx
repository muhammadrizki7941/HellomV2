import sprite from './service-objects.svg?no-inline';
import type { ObjectName } from './spaceServices';

export default function ServiceObject({ name }: { name: ObjectName }) {
  return (
    <svg width="100%" viewBox="0 0 180 143" aria-hidden="true" focusable="false">
      <use href={sprite + '#hs-' + name} />
    </svg>
  );
}
