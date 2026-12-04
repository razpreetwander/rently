import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { AuthOnboarding } from './components/AuthOnboarding';
import { FilterSheet } from './components/FilterSheet';
import { KycSheet } from './components/KycSheet';
import { LenderDashboard } from './components/LenderDashboard';
import { ListingCard } from './components/ListingCard';
import { PostListingSheet } from './components/PostListingSheet';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { ProfileSheet } from './components/ProfileSheet';
import { RewardedAdAndContactSheet } from './components/RewardedAdAndContactSheet';
import { SubscriptionSheet } from './components/SubscriptionSheet';
import { CATEGORIES } from './constants/categories';
import {
  connectRealtimeWS,
  createListing,
  createQuery,
  deleteListing,
  fetchListings,
  fetchQueries,
  loadLocalProfile,
  requiresKycForPrice,
  saveLocalProfile,
  syncProfileToServer,
  updateListing,
  updateQueryStatus,
} from './services/api';
import { hasActivePremium } from './services/billingAndAds';
import { logoutUser, subscribeToAuth, type AuthUser } from './services/firebase';
import { DEFAULT_COORDS, kmDistance } from './utils/geo';
import type {
  AppMode,
  FilterState,
  Listing,
  RentalQuery,
  UserProfile,
} from './types';

type ActiveSheet =
  | { type: 'none' }
  | { type: 'filter' }
  | { type: 'profile' }
  | { type: 'post' }
  | { type: 'detail'; item: Listing }
  | { type: 'kyc'; reason?: string; onAfter?: () => void }
  | { type: 'contact'; name: string; phone: string; itemTitle?: string }
  | { type: 'premium' };

export function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(() => loadLocalProfile());
  const [mode, setMode] = useState<AppMode>(() =>
    loadLocalProfile()?.primaryIntent === 'lend' ? 'do' : 'lo'
  );

  const [listings, setListings] = useState<Listing[]>([]);
  const [queries, setQueries] = useState<RentalQuery[]>([]);
  const [cat, setCat] = useState('All');
  const [search, setSearch] = useState('');
  const [favs, setFavs] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('rently_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [filters, setFilters] = useState<FilterState>({
    radiusKm: 25,
    maxPrice: 0,
    sort: 'near',
  });
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [sheet, setSheet] = useState<ActiveSheet>({ type: 'none' });
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    return subscribeToAuth((u) => {
      setAuthUser(u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    fetchListings().then(setListings);
    fetchQueries().then(setQueries);

    return connectRealtimeWS((event, payload) => {
      if (event === 'LISTING_CREATED') {
        const item = payload as Listing;
        setListings((prev) => (prev.some((x) => x.id === item.id) ? prev : [item, ...prev]));
      } else if (event === 'LISTING_UPDATED') {
        const item = payload as Listing;
        setListings((prev) => prev.map((x) => (x.id === item.id ? item : x)));
      } else if (event === 'LISTING_DELETED') {
        const { id } = payload as { id: number };
        setListings((prev) => prev.filter((x) => x.id !== id));
      } else if (event === 'QUERY_CREATED') {
        const q = payload as RentalQuery;
        setQueries((prev) => (prev.some((x) => x.id === q.id) ? prev : [q, ...prev]));
      } else if (event === 'QUERY_UPDATED') {
        const q = payload as RentalQuery;
        setQueries((prev) => prev.map((x) => (x.id === q.id ? q : x)));
      }
    });
  }, []);

  const toggleFav = (id: number) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('rently_favs', JSON.stringify(next));
      return next;
    });
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    setCoords({ lat: next.lat, lng: next.lng });
    syncProfileToServer(next);
  };

  const handleProfileComplete = (p: UserProfile) => {
    handleSaveProfile(p);
    setMode(p.primaryIntent === 'lend' ? 'do' : 'lo');
    showToast(`Welcome, ${p.name}!`);
  };

  const handleLogout = async () => {
    await logoutUser();
    saveLocalProfile(null);
    setAuthUser(null);
    setProfile(null);
    setSheet({ type: 'none' });
  };

  const openContactWithGates = (
    name: string,
    phone: string,
    itemPrice: number,
    itemTitle?: string
  ) => {
    if (!profile) return;
    if (requiresKycForPrice(itemPrice) && !profile.kyc) {
      setSheet({
        type: 'kyc',
        reason: `This item is priced above ₹5,000. Complete Aadhaar KYC once to contact the owner.`,
        onAfter: () => setSheet({ type: 'contact', name, phone, itemTitle }),
      });
      return;
    }
    setSheet({ type: 'contact', name, phone, itemTitle });
  };

  const handleSendQuery = async (
    item: Listing,
    duration: string,
    startDate: string,
    message: string
  ) => {
    if (!profile) return;
    const send = async () => {
      const created = await createQuery({
        listingId: item.id,
        listingTitle: item.title,
        listingPrice: item.price,
        listingPer: item.per,
        ownerUid: item.owner.uid,
        ownerName: item.owner.name,
        renterUid: profile.uid,
        renterName: profile.name,
        renterPhone: profile.phone,
        renterCity: profile.city,
        duration,
        startDate,
        message,
      });
      setQueries((prev) => (prev.some((x) => x.id === created.id) ? prev : [created, ...prev]));
      showToast('Query sent to owner!');
    };

    if (requiresKycForPrice(item.price) && !profile.kyc) {
      setSheet({
        type: 'kyc',
        reason: `This item is above ₹5,000. Complete Aadhaar KYC to send a rental query.`,
        onAfter: send,
      });
      return;
    }

    await send();
  };

  const enrichedListings = useMemo(() => {
    const w = search.trim().toLowerCase();
    return listings
      .map((l) => ({ ...l, d: kmDistance(coords, { lat: l.lat, lng: l.lng }) }))
      .filter((l) => {
        if (l.d > filters.radiusKm) return false;
        if (filters.maxPrice > 0 && l.price > filters.maxPrice) return false;
        if (cat === 'Saved' && !favs.includes(l.id)) return false;
        if (cat !== 'All' && cat !== 'Saved' && l.cat !== cat) return false;
        if (w && !(l.title + ' ' + l.desc + ' ' + l.area + ' ' + l.cat).toLowerCase().includes(w)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filters.sort === 'near') return (a.d || 0) - (b.d || 0);
        if (filters.sort === 'low') return a.price - b.price;
        return b.id - a.id;
      });
  }, [listings, coords, filters, cat, favs, search]);

  const rentFeed = useMemo(
    () => enrichedListings.filter((l) => l.type === 'offer' && l.available !== false),
    [enrichedListings]
  );

  const wantRequests = useMemo(
    () => enrichedListings.filter((l) => l.type === 'want'),
    [enrichedListings]
  );

  const myListings = useMemo(
    () => listings.filter((l) => profile && l.owner.uid === profile.uid),
    [listings, profile]
  );

  const incomingQueries = useMemo(
    () => queries.filter((q) => profile && q.ownerUid === profile.uid),
    [queries, profile]
  );

  const sentQueries = useMemo(
    () => queries.filter((q) => profile && q.renterUid === profile.uid),
    [queries, profile]
  );

  const pendingIncoming = incomingQueries.filter((q) => q.status === 'pending').length;

  if (!authReady) {
    return (
      <div className="empty" style={{ paddingTop: 120 }}>
        <div className="logo" style={{ fontSize: 28 }}>
          rently<i>.</i>
        </div>
        <p style={{ marginTop: 8 }}>Loading…</p>
      </div>
    );
  }

  if (!authUser || !profile) {
    return (
      <>
        <AuthOnboarding
          authUser={authUser}
          onAuthSuccess={setAuthUser}
          onProfileComplete={handleProfileComplete}
          onToast={showToast}
        />
        {toastMsg && <div className="toast">{toastMsg}</div>}
      </>
    );
  }

  const isRentMode = mode === 'lo';

  return (
    <>
      <header className="app-header">
        <div className="top">
          <div className="logo">
            rently<i>.</i>
          </div>
          <button className="loc" onClick={() => setSheet({ type: 'filter' })}>
            <MapPin size={15} />
            <span>Within {filters.radiusKm} km</span>
          </button>
          <button
            className="av"
            onClick={() => setSheet({ type: 'profile' })}
            aria-label="Profile"
          >
            {profile.name[0]?.toUpperCase() || 'R'}
            {(profile.kyc || hasActivePremium(profile)) && <span className="av-badge" />}
          </button>
        </div>

        <div className="sr">
          <div className="sb">
            <Search size={19} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isRentMode
                  ? 'Search rooms, phones, guitars…'
                  : 'Search items or requests near you'
              }
            />
          </div>
          <button
            className="fi"
            onClick={() => setSheet({ type: 'filter' })}
            aria-label="Filters"
          >
            <SlidersHorizontal size={21} />
          </button>
        </div>
      </header>

      {isRentMode && (
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button
              key={c.name}
              className={`chip ${cat === c.name ? 'on' : ''}`}
              onClick={() => setCat(c.name)}
            >
              {c.icon(16)}
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="hero">
        <h1>{isRentMode ? 'Rent anything, nearby' : 'Lender Dashboard'}</h1>
        <p>
          {isRentMode
            ? 'Rooms, gadgets, instruments & more from people around you.'
            : 'Manage your listed items, respond to queries, or browse requests.'}
        </p>
      </div>

      <main>
        {isRentMode ? (
          rentFeed.length > 0 ? (
            rentFeed.map((item) => (
              <ListingCard
                key={item.id}
                item={item}
                isFav={favs.includes(item.id)}
                onToggleFav={toggleFav}
                onSelect={(it) => setSheet({ type: 'detail', item: it })}
              />
            ))
          ) : (
            <div className="empty">
              <Search size={44} />
              <b style={{ display: 'block', color: 'var(--t)', fontSize: 16, marginBottom: 4 }}>
                Nothing found
              </b>
              Try a wider distance or clear your filters.
            </div>
          )
        ) : (
          <LenderDashboard
            profile={profile}
            myListings={myListings}
            incomingQueries={incomingQueries}
            wantRequests={wantRequests}
            favs={favs}
            onToggleFav={toggleFav}
            onSelectListing={(it) => setSheet({ type: 'detail', item: it })}
            onToggleAvailability={async (it) => {
              const nextAvail = !it.available;
              setListings((prev) =>
                prev.map((x) => (x.id === it.id ? { ...x, available: nextAvail } : x))
              );
              await updateListing(it.id, { available: nextAvail });
              showToast(nextAvail ? 'Marked available' : 'Marked as rented out');
            }}
            onDeleteListing={async (id) => {
              setListings((prev) => prev.filter((x) => x.id !== id));
              await deleteListing(id);
              showToast('Listing deleted');
            }}
            onRespondQuery={async (qId, status) => {
              setQueries((prev) =>
                prev.map((q) => (q.id === qId ? { ...q, status } : q))
              );
              await updateQueryStatus(qId, status);
              showToast(`Query ${status}`);
            }}
            onContactRenter={(name, phone, price) => openContactWithGates(name, phone, price)}
          />
        )}
      </main>

      <div className="dock">
        <button className="fab" onClick={() => setSheet({ type: 'post' })}>
          <Plus size={18} />
          <span>{isRentMode ? 'Post a request' : 'List an item'}</span>
        </button>
        <div className="nav">
          <button
            className={isRentMode ? 'on' : ''}
            onClick={() => {
              setMode('lo');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <ArrowDown size={20} />
            <span>Rent</span>
          </button>
          <button
            className={!isRentMode ? 'on' : ''}
            onClick={() => {
              setMode('do');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <ArrowUp size={20} />
            <span>Lend</span>
            {pendingIncoming > 0 && <span className="nav-dot" />}
          </button>
        </div>
      </div>

      {sheet.type === 'filter' && (
        <FilterSheet
          filters={filters}
          onApply={setFilters}
          onUpdateCoords={setCoords}
          onClose={() => setSheet({ type: 'none' })}
          onToast={showToast}
        />
      )}

      {sheet.type === 'profile' && (
        <ProfileSheet
          profile={profile}
          sentQueries={sentQueries}
          onClose={() => setSheet({ type: 'none' })}
          onSaveProfile={handleSaveProfile}
          onOpenKyc={() => setSheet({ type: 'kyc' })}
          onOpenPremium={() => setSheet({ type: 'premium' })}
          onLogout={handleLogout}
          onToast={showToast}
        />
      )}

      {sheet.type === 'post' && (
        <PostListingSheet
          isOffer={!isRentMode}
          profile={profile}
          coords={coords}
          onUpdateCoords={setCoords}
          onClose={() => setSheet({ type: 'none' })}
          onPublish={async (data) => {
            const created = await createListing(data);
            setListings((prev) =>
              prev.some((x) => x.id === created.id) ? prev : [created, ...prev]
            );
            setSheet({ type: 'none' });
            showToast('Published successfully');
          }}
          onRequireKyc={(reason, pendingAction) =>
            setSheet({ type: 'kyc', reason, onAfter: pendingAction })
          }
          onToast={showToast}
        />
      )}

      {sheet.type === 'detail' && (
        <ProductDetailSheet
          item={sheet.item}
          profile={profile}
          isFav={favs.includes(sheet.item.id)}
          onToggleFav={toggleFav}
          onClose={() => setSheet({ type: 'none' })}
          onRequestContact={(it) =>
            openContactWithGates(it.owner.name, it.owner.phone, it.price, it.title)
          }
          onSendQuery={handleSendQuery}
          onToast={showToast}
        />
      )}

      {sheet.type === 'kyc' && (
        <KycSheet
          profile={profile}
          reason={sheet.reason}
          onClose={() => setSheet({ type: 'none' })}
          onVerified={(last4) => {
            const updated: UserProfile = {
              ...profile,
              kyc: true,
              aadhaarLast4: last4,
              kycAgreedAt: Date.now(),
            };
            handleSaveProfile(updated);
            showToast('Aadhaar KYC verified!');
            const nextAction = sheet.onAfter;
            setSheet({ type: 'none' });
            nextAction?.();
          }}
          onToast={showToast}
        />
      )}

      {sheet.type === 'contact' && (
        <RewardedAdAndContactSheet
          targetName={sheet.name}
          targetPhone={sheet.phone}
          itemTitle={sheet.itemTitle}
          profile={profile}
          onClose={() => setSheet({ type: 'none' })}
          onOpenPremium={() => setSheet({ type: 'premium' })}
        />
      )}

      {sheet.type === 'premium' && (
        <SubscriptionSheet
          profile={profile}
          onClose={() => setSheet({ type: 'none' })}
          onSubscribed={(sub) => {
            handleSaveProfile({ ...profile, subscription: sub });
          }}
          onToast={showToast}
        />
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}

export default App;
