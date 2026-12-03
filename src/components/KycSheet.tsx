import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import type { UserProfile } from '../types';

interface KycSheetProps {
  profile: UserProfile;
  reason?: string;
  onClose: () => void;
  onVerified: (aadhaarLast4: string) => void;
  onToast: (msg: string) => void;
}

export function KycSheet({ profile, reason, onClose, onVerified, onToast }: KycSheetProps) {
  const [aadhaar, setAadhaar] = useState(
    profile.aadhaarLast4 ? `XXXXXXXX${profile.aadhaarLast4}` : ''
  );
  const [agreed, setAgreed] = useState(profile.kyc);

  const handleSubmit = () => {
    const clean = aadhaar.replace(/\s/g, '');
    const keepExisting = clean.startsWith('XXXX') && Boolean(profile.aadhaarLast4);
    if (!keepExisting && !/^\d{12}$/.test(clean)) {
      return onToast('Aadhaar number must be 12 digits');
    }
    if (!agreed) {
      return onToast('Please accept the KYC acknowledgement');
    }
    const last4 = keepExisting ? profile.aadhaarLast4! : clean.slice(-4);
    onVerified(last4);
  };

  return (
    <BottomSheet title="KYC Verification" onClose={onClose}>
      <div className="box" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <ShieldCheck size={30} color="var(--o)" />
        <div>
          <b className="bx-t" style={{ marginBottom: 2 }}>
            Required for items above ₹5,000
          </b>
          <span style={{ fontSize: 13, color: 'var(--m)' }}>
            {reason ||
              'Items priced ₹5,000 or below need no KYC. Above ₹5,000 requires Aadhaar & acknowledgement.'}
          </span>
        </div>
      </div>

      <label className="fld">12-Digit Aadhaar Number</label>
      <input
        className="inp"
        inputMode="numeric"
        maxLength={12}
        placeholder="Enter 12-digit Aadhaar number"
        value={aadhaar}
        onChange={(e) => setAadhaar(e.target.value.replace(/[^\dX]/g, ''))}
      />

      <label className="sw">
        <span>
          I acknowledge and agree to share my Aadhaar details for rental safety &amp; identity
          verification.
        </span>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
      </label>

      <button className="btn" onClick={handleSubmit}>
        Verify &amp; Continue
      </button>
    </BottomSheet>
  );
}
