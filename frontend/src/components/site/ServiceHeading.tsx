import type { ReactNode } from 'react';
import ServiceObject from './ServiceObject';
import { spaceServices, type ObjectName } from './spaceServices';
import './service-heading.css';

type Props = {
  name: ObjectName;
  title?: string | null;
  intro: string;
  children?: ReactNode;
};

/** Carry the selected object into the page without delaying the catalogue or booking form. */
export default function ServiceHeading({ name, title, intro, children }: Props) {
  const service = spaceServices.find((item) => item.name === name);
  return (
    <header className="service-heading">
      <h1>{title || service?.title}</h1>
      <div className="service-heading-art" aria-hidden="true">
        <ServiceObject name={name} />
      </div>
      <p>{intro}</p>
      {children && <div className="service-heading-actions">{children}</div>}
    </header>
  );
}
