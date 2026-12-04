import { useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, MapPin, ShieldCheck } from 'lucide-react';
import { signInWithGoogle, isFirebaseConfigured, type AuthUser } from '../services/firebase';
import { getCurrentCoords, DEFAULT_COORDS } from '../utils/geo';
import type { PrimaryIntent, UserProfile } from '../types';

interface AuthOnboardingProps {
  authUser: AuthUser | null;
  onAuthSuccess: (u: AuthUser) => void;
  onProfileComplete: (p: UserProfile) => void;
  onToast: (msg: string) => void;
}

export function AuthOnboarding({
  authUser,
  onAuthSuccess,
  onProfileComplete,
  onToast,
}: AuthOnboardingProps) {
  const [loading, setLoading] = useState(false);
  const [demoEmail, setDemoEmail] = useState('rahul.sharma@gmail.com');

  const [name, setName] = useState(authUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [intent, setIntent] = useState<PrimaryIntent>('rent');

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const user = await signInWithGoogle(demoEmail);
      setName(user.displayName);
      onAuthSuccess(user);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLocate = async () => {
    try {
      const pos = await getCurrentCoords();
      setCoords(pos);
      onToast('GPS location captured!');
    } catch {
      onToast('Could not access GPS — please enter your city manually');
    }
  };

  const handleSaveOnboarding = () => {
    if (!name.trim()) return onToast('Please enter your full name');
    if (!/^\d{10}$/.test(phone.trim())) return onToast('Enter a valid 10-digit mobile number');
    if (!city.trim()) return onToast('Please enter your city / area');
    if (!authUser) return;

    const profile: UserProfile = {
      uid: authUser.uid,
      email: authUser.email,
      photoURL: authUser.photoURL,
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      lat: coords.lat,
      lng: coords.lng,
      primaryIntent: intent,
      kyc: false,
      subscription: {
        plan: 'none',
        active: false,
        provider: 'demo',
      },
    };
    onProfileComplete(profile);
  };

  if (!authUser) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="brand-pill" style={{ fontSize: 34 }}>
            rental<i>.</i>
          </div>
          <p style={{ color: 'var(--m)', fontSize: 14, marginTop: 8, lineHeight: 1.5 }}>
            Rent or lend rooms, electronics, bikes, instruments &amp; tools from verified people
            nearby.
          </p>

          <div className="box" style={{ marginTop: 18, background: 'var(--bg)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <ShieldCheck size={22} color="var(--g)" />
              <span style={{ fontSize: 13, color: 'var(--m)', lineHeight: 1.4 }}>
                No KYC needed for items up to ₹5,000. Aadhaar KYC only for high-value rentals.
              </span>
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div style={{ marginTop: 14 }}>
              <label className="fld">Demo Google Email (Firebase keys not set)</label>
              <input
                className="inp"
                type="email"
                value={demoEmail}
                onChange={(e) => setDemoEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>
          )}

          <button className="btn" onClick={handleGoogleLogin} disabled={loading}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z" />
            </svg>
            {loading ? 'Signing in…' : 'Continue with Google'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h2 style={{ fontSize: 22, letterSpacing: '-0.03em' }}>Complete your profile</h2>
        <p style={{ color: 'var(--m)', fontSize: 13.5, marginTop: 4 }}>
          Signed in as <b>{authUser.email}</b>
        </p>

        <label className="fld">Your Full Name</label>
        <input
          className="inp"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Rahul Sharma"
        />

        <div className="row">
          <div>
            <label className="fld">Contact Number</label>
            <input
              className="inp"
              type="tel"
              maxLength={10}
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="10-digit mobile"
            />
          </div>
          <div>
            <label className="fld">Your Location / City</label>
            <input
              className="inp"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Delhi, Noida"
            />
          </div>
        </div>

        <button className="btn g sm" type="button" onClick={handleLocate}>
          <MapPin size={16} /> Pin my current GPS location
        </button>

        <label className="fld" style={{ marginTop: 18 }}>
          What do you mainly want to do? (Sets your Home)
        </label>
        <div className="intent-grid">
          <button
            type="button"
            className={`intent-opt ${intent === 'rent' ? 'on' : ''}`}
            onClick={() => setIntent('rent')}
          >
            <ArrowDownCircle size={24} color="var(--o)" />
            <h4>Rent Items</h4>
            <p>Browse &amp; rent things nearby (Leni hai)</p>
          </button>
          <button
            type="button"
            className={`intent-opt ${intent === 'lend' ? 'on' : ''}`}
            onClick={() => setIntent('lend')}
          >
            <ArrowUpCircle size={24} color="var(--o)" />
            <h4>Lend Items</h4>
            <p>List items &amp; manage queries (Deni hai)</p>
          </button>
        </div>

        <p style={{ fontSize: 12, color: 'var(--m)', marginTop: 10 }}>
          You can always switch between Rent &amp; Lend anytime from the bottom bar.
        </p>

        <button className="btn" onClick={handleSaveOnboarding}>
          Start using Rently
        </button>
      </div>
    </div>
  );
}
