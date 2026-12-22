import SpaceEmblem from '@/components/site/SpaceEmblem';
import ServiceRooms from '@/components/site/ServiceRooms';
import '@/components/site/space-home.css';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Store, UserRound, Play } from 'lucide-react';
import { usePageMeta } from '@/components/site/PageHero';
import useSiteData from '@/components/site/useSiteData';
import useFlagshipApps from '@/components/site/useFlagshipApps';
import PublicBannerSlot from '@/components/site/PublicBannerSlot';
import DemoVideo from '@/components/site/DemoVideo';
import { SITE_PAGES } from '@/data/siteNav';

export default function BerandaPage() {
  const { content, clients } = useSiteData();
  const { apps } = useFlagshipApps();
  const about = content.about;
  const demoVisible = Boolean(about?.demo_video_enabled && about.demo_video_url);
  usePageMeta('Hellom Space — Satu Ruang Untuk Semua Kebutuhanmu', 'Jelajahi aplikasi, website, wedding content, undangan digital dan rental PS3 di Hellomspace, Abung Semuli, Lampung Utara.', '/');
  return (
    <div className="hellom-home">
      <ServiceRooms />
      <div className="home-container space-y-4">
        <PublicBannerSlot position="header" compact />
        <PublicBannerSlot position="hero" />
      </div>
      <section className="home-container home-apps">
        <h2>Temukan aplikasi untuk <em>kebutuhanmu</em></h2>
        {demoVisible && <a href="#video-demo" className="home-demo-link"><Play size={17} /> Tonton demo</a>}
        <div className="home-app-grid">
          {apps.map((app) => { const Icon = app.icon; return (
            <article key={app.key} className="home-app-card">
              <div className="home-app-copy"><h3><Icon />{app.name}</h3><p>{app.summary}</p><Link className="home-outline" to={`/aplikasi/${app.key}`}>Pelajari {app.name}<ArrowRight size={18} /></Link></div>
              {app.banner ? <img className="home-app-banner" src={app.banner} alt={app.name} loading="lazy" /> : <div className="home-product-art"><SpaceEmblem name={app.key === 'pos' ? 'staff' : 'Aplikasi'} /></div>}
            </article>
          ); })}
        </div>
      </section>
      <section className="home-container home-audience">
        <h2>Untuk individu, kreator, dan pemilik usaha</h2>
        <div>{[
          { icon: UserRound, title: 'Individu', text: 'Wujudkan ide dan proyek pribadi.' },
          { icon: Camera, title: 'Kreator', text: 'Bangun karya dan jangkau audiens lebih luas.' },
          { icon: Store, title: 'Pemilik Usaha', text: 'Kelola dan kembangkan bisnis dengan lebih mudah.' },
        ].map(({ icon: Icon, title, text }) => <article key={title}><span><Icon /></span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
      </section>
      {demoVisible && <section id="video-demo" className="home-container home-demo"><span className="home-eyebrow">LIHAT CARA KERJANYA</span><h2>{about?.demo_video_title || 'Kenalan lebih dekat dengan Hellom'}</h2>{about?.demo_video_description && <p>{about.demo_video_description}</p>}<DemoVideo url={about!.demo_video_url!} title={about?.demo_video_title || 'Video demo Hellom'} /></section>}
      <section className="home-container home-explore"><span className="home-eyebrow">LEBIH BANYAK DI HELLOM SPACE</span><h2>Setiap ide punya ruang untuk tumbuh.</h2><nav aria-label="Jelajahi seluruh halaman">{SITE_PAGES.filter(page => page.path !== '/').map(page => <Link to={page.path} key={page.path}>{page.label}<ArrowRight size={18} /></Link>)}</nav></section>
      {clients.length > 0 && <section className="home-container home-trust"><p>Dipercaya oleh</p><div>{clients.map(client => <span key={client.id}>{client.name}</span>)}</div></section>}
      <section className="home-closing"><h2>Siap memulai?</h2><p>Langkah kecil hari ini, kemungkinan besar esok hari.</p><div className="home-actions"><Link to="/aplikasi" className="home-button">Jelajahi Aplikasi <ArrowRight /></Link><Link to="/kontak" className="home-outline">Mulai Proyek <ArrowRight size={18} /></Link></div></section>
    </div>
  );
}
