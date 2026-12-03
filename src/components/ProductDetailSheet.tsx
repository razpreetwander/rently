import { useState } from 'react';
import {
  Heart,
  MapPin,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { getCategoryIcon } from '../constants/categories';
import { requiresKycForPrice } from '../services/api';
import { formatINR } from '../utils/geo';
import type { Listing, UserProfile } from '../types';

interface ProductDetailSheetProps {
  item: Listing;
  profile: UserProfile;
  isFav: boolean;
  onToggleFav: (id: number) => void;
  onClose: () => void;
  onRequestContact: (item: Listing) => void;
  onSendQuery: (item: Listing, duration: string, startDate: string, message: string) => void;
  onToast: (msg: string) => void;
}

export function ProductDetailSheet({
  item,
  profile,
  isFav,
  onToggleFav,
  onClose,
  onRequestContact,
  onSendQuery,
  onToast,
}: ProductDetailSheetProps) {
  const [showQueryForm, setShowQueryForm] = useState(false);
  const [duration, setDuration] = useState(`1 ${item.per}`);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState('');

  const isWant = item.type === 'want';
  const isMine = item.owner.uid === profile.uid;
  const specs = Object.entries(item.x || {}).filter(([, v]) => Boolean(v));
  const needsKyc = requiresKycForPrice(item.price);

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: 'Rently',
          text: `${item.title} (${formatINR(item.price)}/${item.per}) on Rently`,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      onToast('Link copied / share not supported in this browser');
    }
  };

  const handleQuerySubmit = () => {
    if (!message.trim()) return onToast('Please add a short message for the owner');
    onSendQuery(item, duration, startDate, message.trim());
    setShowQueryForm(false);
    setMessage('');
  };

  return (
    <BottomSheet onClose={onClose}>
      <div className="gal">
        {item.photos?.length ? (
          item.photos.map((u, idx) => <img key={idx} src={u} alt={item.title} />)
        ) : (
          <div className="im">{getCategoryIcon(item.cat, 64)}</div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: 16,
          gap: 10,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 21 }}>{item.title}</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="x"
            onClick={() => onToggleFav(item.id)}
            aria-label="Save"
            style={{ color: isFav ? '#f0284a' : undefined }}
          >
            <Heart size={18} fill={isFav ? '#f0284a' : 'none'} />
          </button>
          <button className="x" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
      </div>

      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--o)', marginTop: 6 }}>
        {formatINR(item.price)}
        <small style={{ color: 'var(--m)', fontSize: 14, fontWeight: 600 }}>
          {' '}
          / {item.per}
          {isWant ? ' budget' : ''}
        </small>
      </div>

      <div className="mt">
        <MapPin size={15} />
        <span>
          {item.area}
          {typeof item.d === 'number' ? ` · ${item.d.toFixed(1)} km away` : ''}
        </span>
      </div>

      {item.desc && (
        <p style={{ marginTop: 14, lineHeight: 1.55, fontSize: 15 }}>{item.desc}</p>
      )}

      <div className="box">
        <b className="bx-t">Details</b>
        {item.dep > 0 && (
          <div className="kv">
            <span>Security deposit</span>
            <b>{formatINR(item.dep)}</b>
          </div>
        )}
        <div className="kv">
          <span>Category</span>
          <b>{item.cat}</b>
        </div>
        <div className="kv">
          <span>KYC requirement</span>
          <b style={{ color: needsKyc ? 'var(--o)' : 'var(--g)' }}>
            {needsKyc ? 'Aadhaar KYC required (> ₹5,000)' : 'No KYC needed (≤ ₹5,000)'}
          </b>
        </div>
        {specs.map(([k, v]) => (
          <div className="kv" key={k}>
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
        <div className="kv">
          <span>{isWant ? 'Requested by' : 'Listed by'}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--t)' }}>
            <b>{item.owner.name}</b>
            {item.owner.v && (
              <span className="vb">
                <ShieldCheck size={14} /> Verified
              </span>
            )}
          </span>
        </div>
      </div>

      {!isMine && (
        <>
          {showQueryForm ? (
            <div className="box">
              <b className="bx-t">
                {isWant ? 'Offer your item' : 'Send Rental Query'}
              </b>
              <div className="row">
                <div>
                  <label className="fld">Duration</label>
                  <input
                    className="inp"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 5 days / 2 months"
                  />
                </div>
                <div>
                  <label className="fld">Start Date</label>
                  <input
                    className="inp"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>
              <label className="fld">Message</label>
              <textarea
                className="inp"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Hi, is this available? I would like to rent it..."
              />
              <div className="row">
                <button className="btn g sm" onClick={() => setShowQueryForm(false)}>
                  Cancel
                </button>
                <button className="btn sm" onClick={handleQuerySubmit}>
                  <Send size={15} /> Send Query
                </button>
              </div>
            </div>
          ) : (
            <button className="btn" onClick={() => setShowQueryForm(true)}>
              <Send size={18} /> {isWant ? 'Respond to Request' : 'Send Rental Query'}
            </button>
          )}

          <button className="btn g" onClick={() => onRequestContact(item)}>
            <Phone size={18} color="var(--o)" /> View Contact Number
          </button>
        </>
      )}

      <div className="row">
        <button
          className="btn g"
          onClick={() =>
            window.open(`https://maps.google.com/?q=${item.lat},${item.lng}`, '_blank')
          }
        >
          <MapPin size={17} /> Map
        </button>
        <button className="btn g" onClick={handleShare}>
          <Share2 size={17} /> Share
        </button>
      </div>
    </BottomSheet>
  );
}
