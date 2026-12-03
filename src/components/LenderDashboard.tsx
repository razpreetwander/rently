import { useState } from 'react';
import { Check, Package, Phone, Trash2, X } from 'lucide-react';
import { ListingCard } from './ListingCard';
import { formatINR } from '../utils/geo';
import type { Listing, RentalQuery, UserProfile } from '../types';

interface LenderDashboardProps {
  profile: UserProfile;
  myListings: Listing[];
  incomingQueries: RentalQuery[];
  wantRequests: Listing[];
  favs: number[];
  onToggleFav: (id: number) => void;
  onSelectListing: (item: Listing) => void;
  onToggleAvailability: (item: Listing) => void;
  onDeleteListing: (id: number) => void;
  onRespondQuery: (queryId: string, status: 'accepted' | 'declined') => void;
  onContactRenter: (name: string, phone: string, price: number) => void;
}

export function LenderDashboard({
  myListings,
  incomingQueries,
  wantRequests,
  favs,
  onToggleFav,
  onSelectListing,
  onToggleAvailability,
  onDeleteListing,
  onRespondQuery,
  onContactRenter,
}: LenderDashboardProps) {
  const [tab, setTab] = useState<'mine' | 'wants'>('mine');
  const pendingCount = incomingQueries.filter((q) => q.status === 'pending').length;

  return (
    <div>
      <div className="stats-grid">
        <div className="stat-card">
          <strong>{myListings.length}</strong>
          <span>My Listings</span>
        </div>
        <div className="stat-card">
          <strong>{incomingQueries.length}</strong>
          <span>Total Queries</span>
        </div>
        <div className="stat-card">
          <strong>{pendingCount}</strong>
          <span>Pending</span>
        </div>
      </div>

      <div className="seg-tabs">
        <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>
          My Items &amp; Queries ({incomingQueries.length})
        </button>
        <button className={tab === 'wants' ? 'on' : ''} onClick={() => setTab('wants')}>
          People Looking ({wantRequests.length})
        </button>
      </div>

      {tab === 'mine' ? (
        <div style={{ padding: '0 16px' }}>
          <h3 style={{ fontSize: 16, margin: '14px 0 8px' }}>
            Incoming Queries on Your Items
          </h3>
          {incomingQueries.length === 0 ? (
            <div className="box" style={{ color: 'var(--m)', fontSize: 13.5 }}>
              No rental queries yet. When renters message you about your items, they will appear
              here in real time.
            </div>
          ) : (
            incomingQueries.map((q) => (
              <div className="box" key={q.id}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <b style={{ fontSize: 15 }}>{q.listingTitle}</b>
                  <span className={`status-pill ${q.status}`}>{q.status}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--m)', marginTop: 4 }}>
                  From <b>{q.renterName}</b> ({q.renterCity}) · {q.duration} from {q.startDate}
                </div>
                <p style={{ fontSize: 13.5, marginTop: 8, lineHeight: 1.45 }}>{q.message}</p>

                <div className="row" style={{ marginTop: 10 }}>
                  {q.status === 'pending' && (
                    <>
                      <button
                        className="btn sm"
                        onClick={() => onRespondQuery(q.id, 'accepted')}
                      >
                        <Check size={15} /> Accept
                      </button>
                      <button
                        className="btn g sm"
                        onClick={() => onRespondQuery(q.id, 'declined')}
                      >
                        <X size={15} /> Decline
                      </button>
                    </>
                  )}
                  <button
                    className="btn g sm"
                    onClick={() =>
                      onContactRenter(q.renterName, q.renterPhone, q.listingPrice)
                    }
                  >
                    <Phone size={14} color="var(--o)" /> Contact
                  </button>
                </div>
              </div>
            ))
          )}

          <h3 style={{ fontSize: 16, margin: '20px 0 8px' }}>Your Listed Items</h3>
          {myListings.length === 0 ? (
            <div className="empty" style={{ padding: '32px 16px' }}>
              <Package size={40} />
              <b style={{ display: 'block', color: 'var(--t)', marginBottom: 4 }}>
                No items listed yet
              </b>
              Tap &ldquo;List an item&rdquo; below to start earning from things you own.
            </div>
          ) : (
            myListings.map((item) => {
              const itemQueries = incomingQueries.filter((q) => q.listingId === item.id).length;
              return (
                <div className="box" key={item.id}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div onClick={() => onSelectListing(item)} style={{ cursor: 'pointer', flex: 1 }}>
                      <b style={{ fontSize: 16 }}>{item.title}</b>
                      <div style={{ fontSize: 13, color: 'var(--m)', marginTop: 3 }}>
                        {formatINR(item.price)}/{item.per} · {item.cat} · {itemQueries} queries
                      </div>
                    </div>
                    <button
                      className="x"
                      onClick={() => onDeleteListing(item.id)}
                      aria-label="Delete listing"
                    >
                      <Trash2 size={16} color="var(--r)" />
                    </button>
                  </div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button
                      className="btn g sm"
                      onClick={() => onToggleAvailability(item)}
                    >
                      {item.available ? 'Mark as Rented Out' : 'Mark Available'}
                    </button>
                    <button className="btn g sm" onClick={() => onSelectListing(item)}>
                      View Details
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div>
          {wantRequests.length === 0 ? (
            <div className="empty">
              <Package size={40} />
              <b style={{ display: 'block', color: 'var(--t)', marginBottom: 4 }}>
                No rental requests nearby
              </b>
              Try increasing your search distance in Filters.
            </div>
          ) : (
            wantRequests.map((item) => (
              <ListingCard
                key={item.id}
                item={item}
                isFav={favs.includes(item.id)}
                onToggleFav={onToggleFav}
                onSelect={onSelectListing}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
