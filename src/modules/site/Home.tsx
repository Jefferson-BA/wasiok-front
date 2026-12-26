import { MediaImage } from '../../common/fields';
import { Icon } from '../../common/ui';
import { siteDetails } from './siteDetails';

export function Home({ publish, showFavorites }: { publish: () => void; showFavorites: boolean }) {
  return <main className="home">
    <section className="hero"><div className="shell hero-grid">
      <div className="hero-copy stack">
        <span className="hero-label"><Icon name="pin" size={16} /> Alquiler de cuartos en Perú</span>
        <h1>Encuentra tu<br className="desktop-break" /> <em>próximo cuarto.</em></h1>
        <p>Filtra habitaciones por zona y presupuesto. Guarda las que te interesen y coordina una visita directamente con el propietario.</p>
        <div className="row hero-actions">
          <a className="btn primary" href="#/explorar">Explorar cuartos <Icon name="arrow" size={18} /></a>
          {showFavorites && <a className="text-btn" href="#/favoritos"><Icon name="heart" size={17} /> Ver favoritos</a>}
        </div>
      </div>
      <div className="hero-image"><MediaImage src="/cuarto-lima.jpg" alt="Habitación luminosa con cama, escritorio y plantas" eager /></div>
    </div></section>
    <section className="shell section home-guide" aria-labelledby="home-guide-heading">
      <h2 id="home-guide-heading" className="public-title">De la búsqueda a la visita</h2>
      <div className="home-steps">
        <div><Icon name="search" size={25} /><h3>Busca por zona</h3><p>Combina ubicación, precio y servicios para acotar la búsqueda.</p></div>
        <div><Icon name="heart" size={25} /><h3>Compara tus favoritos</h3><p>Guarda los cuartos que quieras volver a consultar.</p></div>
        <div><Icon name="shield" size={25} /><h3>Visita antes de pagar</h3><p>Coordina por WhatsApp y verifica el cuarto antes de entregar un adelanto.</p></div>
      </div>
    </section>
    <section className="shell section home-owner" aria-labelledby="home-owner-heading">
      <div className="home-owner-image"><MediaImage src="/cuarto-balcon.jpg" alt="Habitación con escritorio y balcón" /></div>
      <div className="stack">
        <h2 id="home-owner-heading" className="public-title">¿Tienes un cuarto libre?</h2>
        <p>Publica su precio, fotos y servicios para que los interesados puedan encontrarte.</p>
        <div className="row"><button className="btn primary" type="button" onClick={publish}>Publicar un cuarto</button><a href="#/planes" className="text-btn">Ver planes <Icon name="arrow" size={17} /></a></div>
      </div>
    </section>
  </main>;
}

export function InformationPage({ page }: { page: 'ayuda' | 'privacidad' | 'terminos' }) {
  const title = { ayuda: 'Centro de ayuda', privacidad: 'Privacidad', terminos: 'Términos de uso' }[page];
  return <main className="shell section stack information-page">
    <h1 className="public-title">{title}</h1>
    {page === 'ayuda' ? <>
      <section className="panel stack"><h2>¿Cómo contacto al propietario?</h2><p>Inicia sesión como inquilino, entra a la ficha del cuarto y selecciona Contactar por WhatsApp.</p></section>
      <section className="panel stack"><h2>¿Dónde reporto un anuncio?</h2><p>Abre la ficha del cuarto y usa el botón Reportar anuncio. Tu reporte llegará al equipo de moderación.</p></section>
      {siteDetails.supportEmail && <a className="text-btn" href={'mailto:' + siteDetails.supportEmail}>Escribir a soporte</a>}
    </> : <p className="notice caution">{page === 'privacidad' ? 'La política de privacidad oficial se publicará en esta sección.' : 'Los términos de uso oficiales se publicarán en esta sección.'}</p>}
  </main>;
}
