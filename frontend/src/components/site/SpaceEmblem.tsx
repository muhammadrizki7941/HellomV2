import { type PointerEvent } from 'react';
import {
  Aperture,
  Boxes,
  BriefcaseBusiness,
  KeyRound,
  Layers3,
  Lightbulb,
  LockKeyhole,
  Mail,
  MessageCircle,
  Newspaper,
  ShoppingBag,
  Store,
  UserRoundPlus,
  type LucideIcon,
} from 'lucide-react';

const emblems: Record<string, LucideIcon> = {
  login: KeyRound,
  register: UserRoundPlus,
  recovery: LockKeyhole,
  staff: Store,
  account: Mail,
  Kontak: MessageCircle,
  Wawasan: Newspaper,
  Produk: ShoppingBag,
  Aplikasi: Layers3,
  Layanan: Boxes,
  Tentang: Lightbulb,
  Portofolio: Aperture,
};

function follow(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse') return;
  const element = event.currentTarget;
  const bounds = element.getBoundingClientRect();
  element.style.setProperty('--pitch', (0.5 - (event.clientY - bounds.top) / bounds.height) * 26 + 'deg');
  element.style.setProperty('--yaw', ((event.clientX - bounds.left) / bounds.width - 0.5) * 40 + 'deg');
}

export default function SpaceEmblem({ name }: { name: string }) {
  const Icon = emblems[name] ?? BriefcaseBusiness;
  return (
    <div
      className="space-art"
      aria-hidden
      onPointerMove={follow}
      onPointerLeave={(event) => {
        event.currentTarget.style.removeProperty('--pitch');
        event.currentTarget.style.removeProperty('--yaw');
      }}
    >
      <div className="space-orbit" />
      <div className="space-stack">
        <div />
        <div />
        <div>
          <Icon strokeWidth={1.5} />
        </div>
      </div>
      <i />
      <i />
      <i />
    </div>
  );
}
