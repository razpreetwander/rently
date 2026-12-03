import { Heart, MapPin, ShieldCheck } from 'lucide-react';
import { getCategoryIcon } from '../constants/categories';
import { requiresKycForPrice } from '../services/api';
import { formatINR } from '../utils/geo';
import type { Listing } from '../types';

interface ListingCardProps {
  item: Listing;
  isFav: boolean;
  onToggleFav: (id: number) => void;
  onSelect: (item: Listing) => void;
}

export function ListingCard({ item, isFav, onToggleFav, onSelect }: ListingCardProps) {
  const tags = Object.entries(item.x || {})
    .filter(([, v]) => Boolean(v))
    .slice(0, 3);

  const highValue = requiresKycForPrice(item.price);

  return (
    <div className="card" onClick={() => onSelect(item)}>
      <div className="im">
        {item.photos?.[0] ? (
          <img src={item.photos[0]} alt={item.title} />
        ) : (
          getCategoryIcon(item.cat, 56)
        )}
        <div className="pill">
          {formatINR(item.price)}
          <small> / {item.per}</small>
        </div>
        {highValue && <div className="kyc-pill">KYC &gt; ₹5,000</div>}
        <button
          className={`ht ${isFav ? 'on' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFav(item.id);
          }}
          aria-label="Save"
        >
          <Heart size={18} fill={isFav ? '#f0284a' : 'none'} />
        </button>
      </div>
      <div className="cb">
        <h3>{item.title}</h3>
        <div className="mt">
          <MapPin size={14} />
          <span>
            {item.area}
            {typeof item.d === 'number' ? ` · ${item.d.toFixed(1)} km away` : ''}
          </span>
        </div>
        {tags.length > 0 && (
          <div className="tg">
            {tags.map(([k, v]) => (
              <span key={k}>{v}</span>
            ))}
          </div>
        )}
        <div className="ft">
          <span>{item.owner.name}</span>
          {item.owner.v ? (
            <span className="vb">
              <ShieldCheck size={15} /> Verified
            </span>
          ) : (
            <span style={{ fontSize: 12, color: 'var(--m)' }}>Standard</span>
          )}
        </div>
      </div>
    </div>
  );
}
