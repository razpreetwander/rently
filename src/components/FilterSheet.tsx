import { useState } from 'react';
import { Navigation } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { getCurrentCoords } from '../utils/geo';
import type { FilterState, SortOption } from '../types';

interface FilterSheetProps {
  filters: FilterState;
  onApply: (next: FilterState) => void;
  onUpdateCoords: (c: { lat: number; lng: number }) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function FilterSheet({
  filters,
  onApply,
  onUpdateCoords,
  onClose,
  onToast,
}: FilterSheetProps) {
  const [radiusKm, setRadiusKm] = useState(filters.radiusKm);
  const [maxPrice, setMaxPrice] = useState(String(filters.maxPrice || 0));
  const [sort, setSort] = useState<SortOption>(filters.sort);

  const handleUseLocation = async () => {
    try {
      const p = await getCurrentCoords();
      onUpdateCoords(p);
      onToast('Location updated');
    } catch {
      onToast('Please allow location access');
    }
  };

  return (
    <BottomSheet title="Filters" onClose={onClose}>
      <label className="fld">
        Distance: <b style={{ color: 'var(--o)' }}>{radiusKm}</b> km
      </label>
      <input
        type="range"
        min={1}
        max={50}
        value={radiusKm}
        onChange={(e) => setRadiusKm(Number(e.target.value))}
      />

      <label className="fld">Max price (₹, 0 = no limit)</label>
      <input
        className="inp"
        type="number"
        inputMode="numeric"
        value={maxPrice}
        onChange={(e) => setMaxPrice(e.target.value)}
      />

      <label className="fld">Sort by</label>
      <select
        className="inp"
        value={sort}
        onChange={(e) => setSort(e.target.value as SortOption)}
      >
        <option value="near">Nearest first</option>
        <option value="low">Price: low to high</option>
        <option value="new">Newest first</option>
      </select>

      <button className="btn g" type="button" onClick={handleUseLocation}>
        <Navigation size={18} /> Use my current location
      </button>

      <button
        className="btn"
        onClick={() => {
          onApply({
            radiusKm,
            maxPrice: Number(maxPrice) || 0,
            sort,
          });
          onClose();
        }}
      >
        Show results
      </button>
    </BottomSheet>
  );
}
