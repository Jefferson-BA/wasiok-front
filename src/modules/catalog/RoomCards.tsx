import { soles, type Listing } from '../../api/client';
import { MediaImage, Skeleton } from '../../common/fields';
import { Icon } from '../../common/ui';

export type RoomActions = { favorites: Set<number>; toggle: (id: number) => void; tenant: (next: () => void) => void; session: (next: () => void) => void; favoriteEnabled: boolean };

export function Badges({ listing }: { listing: Listing }) {
  if (!listing.featured && !listing.verified) return null;
  return <div className="badges">
    {listing.featured && <span className="badge featured"><Icon name="star" size={14} />Destacado</span>}
    {listing.verified && <span className="badge verified"><Icon name="shield" size={14} />Cuenta verificada</span>}
  </div>;
}

export function FavoriteButton({ listing, actions }: { listing: Listing; actions: RoomActions }) {
  if (!actions.favoriteEnabled) return null;
  const selected = actions.favorites.has(listing.id);
  return <button type="button" className={'icon-btn favorite' + (selected ? ' selected' : '')}
    aria-label={selected ? 'Quitar de favoritos' : 'Guardar en favoritos'} aria-pressed={selected}
    onClick={() => actions.toggle(listing.id)}><Icon name="heart" /></button>;
}

export function RoomCards({ listings, actions }: { listings: Listing[]; actions: RoomActions }) {
  return <div className="room-grid">{listings.map((listing) => <article className="room-card" key={listing.id}>
    <div className="card-media">
      <a href={'#/cuarto/' + listing.id} tabIndex={-1} aria-hidden="true"><MediaImage src={listing.photos[0]?.url} alt="" /></a>
      <FavoriteButton listing={listing} actions={actions} />
    </div>
    <div className="card-body">
      <Badges listing={listing} />
      <p className="location"><Icon name="pin" size={16} />{listing.district}, {listing.city}</p>
      <h3><a href={'#/cuarto/' + listing.id}>{listing.title}</a></h3>
      <div className="card-bottom"><span className="price">{soles(listing.monthly_rent_cents)} <small>/ mes</small></span><a className="icon-btn card-arrow" href={'#/cuarto/' + listing.id} aria-label={'Ver ' + listing.title}><Icon name="arrow" size={17} /></a></div>
      {listing.services.length > 0 && <ul className="chips">{listing.services.slice(0, 3).map(({ id, name }) => <li key={id}>{name}</li>)}</ul>}
    </div>
  </article>)}</div>;
}

export function RoomGridSkeleton({ label }: { label: string }) {
  return <div className="room-grid" role="status" aria-label={label}>
    {Array.from({ length: 3 }, (_, index) => <div className="room-card" key={index} aria-hidden="true">
      <Skeleton className="card-media" />
      <div className="card-body stack">
        <Skeleton className="skeleton-line short" /><Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line medium" />
      </div>
    </div>)}
  </div>;
}
