import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Crown,
  Home,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { AuthOnboarding } from './components/AuthOnboarding';
import { FilterSheet } from './components/FilterSheet';
import { KycSheet } from './components/KycSheet';
import { LenderDashboard } from './components/LenderDashboard';
import { ListingCard } from './components/ListingCard';
import { PostListingSheet } from './components/PostListingSheet';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { ProfileView } from './components/ProfileView';
import { RewardedAdAndContactSheet } from './components/RewardedAdAndContactSheet';
import { SplashScreen } from './components/SplashScreen';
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
  FilterState,
  Listing,
  RentalQuery,
  UserProfile,
} from './types';

type MainTab = 'rent' | 'lend' | 'profile';

type ActiveSheet =
  | { type: 'none' }
  | { type: 'filter' }
  | { type: 'post' }
  | { type: 'detail'; item: Listing }
  | { type: 'kyc'; reason?: string; onAfter?: () => void }
  | { type: 'contact'; name: string; phone: string; itemTitle?: string }
  | { type: 'premium' };

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(() => loadLocalProfile());
  const [tab, setTab] = useState<MainTab>(() =>
    loadLocalProfile()?.primaryIntent === 'lend' ? 'lend' : 'rent'
  );
  const [showAllCats, setShowAllCats] = useState(false);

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

  const showToast = (msg: string) => setToastMsg(msg);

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
    setTab(p.primaryIntent === 'lend' ? 'lend' : 'rent');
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
  const visibleCats = showAllCats ? CATEGORIES : CATEGORIES.slice(0, 4);

  return (
    <>
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      {!authReady ? (
        <div className="empty" style={{ paddingTop: 140 }}>
          <div className="brand-pill" style={{ fontSize: 30 }}>
            rental<i>.</i>
          </div>
          <p style={{ marginTop: 8 }}>Loading…</p>
        </div>
      ) : !authUser || !profile ? (
        <AuthOnboarding
          authUser={authUser}
          onAuthSuccess={setAuthUser}
          onProfileComplete={handleProfileComplete}
          onToast={showToast}
        />
      ) : (
        <>
          {tab !== 'profile' && (
            <>
              <div className="map-hero">
                <div className="top-bar">
                  <div className="brand-pill">
                    rental<i>.</i>
                  </div>
                  <button className="loc-pill" onClick={() => setSheet({ type: 'filter' })}>
                    <span className="pulse-dot" />
                    <span>
                      {profile.city} · {filters.radiusKm} km
                    </span>
                    <ChevronRight size={14} color="var(--m)" />
                  </button>
                </div>
              </div>

              <div className="sheet-body">
                <div className="sr">
                  <div className="sb">
                    <Search size={19} color="var(--o)" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        tab === 'rent'
                          ? 'Search rooms, bikes, cameras…'
                          : 'Search your items or requests…'
                      }
                    />
                  </div>
                  <button
                    className="fi"
                    onClick={() => setSheet({ type: 'filter' })}
                    aria-label="Filters"
                  >
                    <SlidersHorizontal size={20} />
                  </button>
                </div>

                {tab === 'rent' && (
                  <>
                    <div className="explore-head">
                      <h2>Explore</h2>
                      <button
                        className="view-all-btn"
                        onClick={() => setShowAllCats((v) => !v)}
                      >
                        {showAllCats ? 'Show Less' : 'View All'} <ChevronRight size={15} />
                      </button>
                    </div>

                    <div className="explore-grid">
                      {visibleCats.map((c) => (
                        <button
                          key={c.name}
                          className={`explore-tile ${cat === c.name ? 'on' : ''}`}
                          onClick={() => setCat(c.name)}
                        >
                          <div className="explore-tile-ico">{c.icon(19)}</div>
                          <span>{c.name}</span>
                        </button>
                      ))}
                    </div>

                    {!hasActivePremium(profile) && (
                      <div
                        className="promo-banner"
                        onClick={() => setSheet({ type: 'premium' })}
                      >
                        <div>
                          <h3>Go Ad-Free with Rental Pass</h3>
                          <p>Unlock contacts instantly · ₹79/mo or ₹699/yr</p>
                        </div>
                        <button className="promo-cta" type="button">
                          <Crown size={12} style={{ display: 'inline', marginRight: 4 }} />
                          Upgrade
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          <main className="fade-slide" key={tab}>
            {tab === 'rent' && (
              <>
                <div className="section-title">
                  <span>{cat === 'All' ? 'Nearby for Rent' : `${cat} Nearby`}</span>
                  <small>{rentFeed.length} items</small>
                </div>

                {rentFeed.length > 0 ? (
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
                    <b
                      style={{
                        display: 'block',
                        color: 'var(--t)',
                        fontSize: 16,
                        marginBottom: 4,
                      }}
                    >
                      Nothing found
                    </b>
                    Try a wider distance or clear your filters.
                  </div>
                )}
              </>
            )}

            {tab === 'lend' && (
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
                onContactRenter={(name, phone, price) =>
                  openContactWithGates(name, phone, price)
                }
              />
            )}

            {tab === 'profile' && (
              <ProfileView
                profile={profile}
                sentQueries={sentQueries}
                myListingsCount={myListings.length}
                onSaveProfile={handleSaveProfile}
                onOpenKyc={() => setSheet({ type: 'kyc' })}
                onOpenPremium={() => setSheet({ type: 'premium' })}
                onGoToLend={() => setTab('lend')}
                onLogout={handleLogout}
                onToast={showToast}
              />
            )}
          </main>

          {tab !== 'profile' && (
            <button className="fab-float" onClick={() => setSheet({ type: 'post' })}>
              <Plus size={18} />
              <span>{tab === 'rent' ? 'Post Request' : 'List Item'}</span>
            </button>
          )}

          <nav className="bottom-nav">
            <button
              className={tab === 'rent' ? 'on' : ''}
              onClick={() => {
                setTab('rent');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="nav-ico-wrap">
                <Home size={20} />
              </div>
              <span>Rent</span>
            </button>
            <button
              className={tab === 'lend' ? 'on' : ''}
              onClick={() => {
                setTab('lend');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="nav-ico-wrap">
                <LayoutGrid size={20} />
              </div>
              <span>Lend</span>
              {pendingIncoming > 0 && <span className="nav-dot" />}
            </button>
            <button
              className={tab === 'profile' ? 'on' : ''}
              onClick={() => {
                setTab('profile');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="nav-ico-wrap">
                <User size={20} />
              </div>
              <span>Profile</span>
            </button>
          </nav>

          {sheet.type === 'filter' && (
            <FilterSheet
              filters={filters}
              onApply={setFilters}
              onUpdateCoords={setCoords}
              onClose={() => setSheet({ type: 'none' })}
              onToast={showToast}
            />
          )}

          {sheet.type === 'post' && (
            <PostListingSheet
              isOffer={tab === 'lend'}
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
        </>
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}

export default App;
