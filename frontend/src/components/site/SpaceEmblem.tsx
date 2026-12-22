import { type CSSProperties, type PointerEvent } from 'react';
import {
  Aperture, Boxes, BriefcaseBusiness, KeyRound, Layers3, Lightbulb, LockKeyhole,
  Mail, MessageCircle, Newspaper, ShoppingBag, Store, UserRoundPlus, type LucideIcon,
} from 'lucide-react';

const emblems: Record<string, [LucideIcon, string]> = {
  login: [KeyRound, '#ffca36'],
  register: [UserRoundPlus, '#78efff'],
  recovery: [LockKeyhole, '#c49aff'],
  staff: [Store, '#78efff'],
  account: [Mail, '#ff90b7'],
  Kontak: [MessageCircle, '#78efff'],
  Wawasan: [Newspaper, '#c49aff'],
  Produk: [ShoppingBag, '#ff90b7'],
  Aplikasi: [Layers3, '#78efff'],
  Layanan: [Boxes, '#c49aff'],
  Tentang: [Lightbulb, '#ffca36'],
  Portofolio: [Aperture, '#ff90b7'],
};

function follow(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse') return;
  const element = event.currentTarget;
  const bounds = element.getBoundingClientRect();
  element.style.setProperty('--pitch', (0.5 - (event.clientY - bounds.top) / bounds.height) * 26 + 'deg');
  element.style.setProperty('--yaw', ((event.clientX - bounds.left) / bounds.width - 0.5) * 40 + 'deg');
}

export default function SpaceEmblem({ name }: { name: string }) {
  const [Icon, hue] = emblems[name] ?? [BriefcaseBusiness, '#ffc625'];
  return (
    <div className="space-art" aria-hidden style={{ '--hue': hue } as CSSProperties}
      onPointerMove={follow} onPointerLeave={event => {
        event.currentTarget.style.removeProperty('--pitch');
        event.currentTarget.style.removeProperty('--yaw');
      }}>
      <div className="space-orbit" />
      <div className="space-stack">
        <div /><div /><div><Icon strokeWidth={1.5} /></div>
      </div>
      <i /><i /><i />
    </div>
  );
}
