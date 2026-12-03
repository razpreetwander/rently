import { useState } from 'react';
import { Navigation } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import {
  CATEGORIES,
  ITEM_FIELDS,
  ROOM_FIELDS,
  WANT_ROOM_FIELDS,
} from '../constants/categories';
import { requiresKycForPrice } from '../services/api';
import { compressImage, getCurrentCoords } from '../utils/geo';
import type { Listing, RentPeriod, UserProfile } from '../types';

interface PostListingSheetProps {
  isOffer: boolean;
  profile: UserProfile;
  coords: { lat: number; lng: number };
  onUpdateCoords: (c: { lat: number; lng: number }) => void;
  onClose: () => void;
  onPublish: (data: Omit<Listing, 'id' | 'createdAt'>) => void;
  onRequireKyc: (reason: string, pendingAction: () => void) => void;
  onToast: (msg: string) => void;
}

export function PostListingSheet({
  isOffer,
  profile,
  coords,
  onUpdateCoords,
  onClose,
  onPublish,
  onRequireKyc,
  onToast,
}: PostListingSheetProps) {
  const selectableCats = CATEGORIES.slice(1, -1).map((c) => c.name);
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState(selectableCats[0]);
  const [price, setPrice] = useState('');
  const [per, setPer] = useState<RentPeriod>('month');
  const [dep, setDep] = useState('0');
  const [area, setArea] = useState(profile.city || '');
  const [desc, setDesc] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [extra, setExtra] = useState<Record<string, string>>({});

  const dynamicFields =
    cat === 'Rooms' && isOffer
      ? ROOM_FIELDS
      : isOffer
        ? ITEM_FIELDS
        : cat === 'Rooms'
          ? WANT_ROOM_FIELDS
          : [];

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const picked = Array.from(files).slice(0, 5 - photos.length);
    try {
      const compressed = await Promise.all(picked.map(compressImage));
      setPhotos((prev) => [...prev, ...compressed].slice(0, 5));
    } catch {
      onToast('Could not process one of the images');
    }
  };

  const handlePinLocation = async () => {
    try {
      const p = await getCurrentCoords();
      onUpdateCoords(p);
      onToast('Pinned to your current location');
    } catch {
      onToast('Please allow location access');
    }
  };

  const submitNow = () => {
    const numPrice = Number(price);
    const cleanedExtra: Record<string, string> = {};
    Object.entries(extra).forEach(([k, v]) => {
      if (v.trim()) cleanedExtra[k] = v.trim();
    });

    onPublish({
      type: isOffer ? 'offer' : 'want',
      title: title.trim(),
      cat,
      price: numPrice,
      per,
      dep: isOffer ? Number(dep) || 0 : 0,
      area: area.trim(),
      lat: coords.lat,
      lng: coords.lng,
      desc: desc.trim(),
      x: cleanedExtra,
      photos,
      available: true,
      owner: {
        uid: profile.uid,
        name: profile.name,
        phone: profile.phone,
        v: profile.kyc,
      },
    });
  };

  const handlePublish = () => {
    const numPrice = Number(price);
    if (!title.trim() || !numPrice || !area.trim()) {
      return onToast('Add a title, price, and area');
    }

    if (requiresKycForPrice(numPrice) && !profile.kyc) {
      onRequireKyc(
        `You are posting an item for ₹${numPrice}. Items above ₹5,000 require Aadhaar KYC & acknowledgement.`,
        submitNow
      );
      return;
    }

    submitNow();
  };

  return (
    <BottomSheet title={isOffer ? 'List an item' : 'Post a request'} onClose={onClose}>
      <label className="fld">Title</label>
      <input
        className="inp"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={isOffer ? 'e.g. Canon DSLR with 2 lenses' : 'e.g. Need a guitar for a month'}
      />

      <label className="fld">Category</label>
      <select
        className="inp"
        value={cat}
        onChange={(e) => {
          setCat(e.target.value);
          setExtra({});
        }}
      >
        {selectableCats.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <div className="row">
        <div>
          <label className="fld">{isOffer ? 'Rent' : 'Budget'} (₹)</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g. 1500"
          />
        </div>
        <div>
          <label className="fld">Per</label>
          <select
            className="inp"
            value={per}
            onChange={(e) => setPer(e.target.value as RentPeriod)}
          >
            <option value="day">day</option>
            <option value="week">week</option>
            <option value="month">month</option>
          </select>
        </div>
      </div>

      {Number(price) > 5000 && !profile.kyc && (
        <div style={{ fontSize: 12.5, color: 'var(--o)', marginTop: 6, fontWeight: 600 }}>
          Note: Price is above ₹5,000 — Aadhaar KYC will be requested on publish.
        </div>
      )}

      {dynamicFields.length > 0 && (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {dynamicFields.map((f) => (
            <div key={f.key} style={{ minWidth: '45%' }}>
              <label className="fld">
                {f.key}
                {!isOffer ? ' (optional)' : ''}
              </label>
              {f.options ? (
                <select
                  className="inp"
                  value={extra[f.key] || ''}
                  onChange={(e) => setExtra((prev) => ({ ...prev, [f.key]: e.target.value }))}
                >
                  <option value="">Select…</option>
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="inp"
                  value={extra[f.key] || ''}
                  onChange={(e) => setExtra((prev) => ({ ...prev, [f.key]: e.target.value }))}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {isOffer && (
        <>
          <label className="fld">Security deposit (₹)</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={dep}
            onChange={(e) => setDep(e.target.value)}
          />
        </>
      )}

      <label className="fld">Area / Locality</label>
      <input
        className="inp"
        value={area}
        onChange={(e) => setArea(e.target.value)}
        placeholder="Locality or landmark"
      />
      <button className="btn g sm" type="button" onClick={handlePinLocation}>
        <Navigation size={16} /> Pin my current location
      </button>

      <label className="fld">Description</label>
      <textarea
        className="inp"
        rows={3}
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        placeholder={
          isOffer
            ? 'Condition, rules, what is included…'
            : 'What exactly do you need and for how long?'
        }
      />

      {isOffer && (
        <>
          <label className="fld">Photos (up to 5)</label>
          <input
            className="inp"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => handleFiles(e.target.files)}
          />
          {photos.length > 0 && (
            <div className="ph2">
              {photos.map((u, i) => (
                <img key={i} src={u} alt="Preview" />
              ))}
            </div>
          )}
        </>
      )}

      <button className="btn" onClick={handlePublish}>
        Publish
      </button>
    </BottomSheet>
  );
}
