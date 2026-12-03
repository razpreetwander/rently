import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');
const PORT = Number(process.env.PORT) || 3001;

const SEED_LISTINGS = [
  {
    id: 1,
    type: 'offer',
    title: 'Bright 1BHK near metro',
    cat: 'Rooms',
    price: 7500,
    per: 'month',
    dep: 15000,
    area: 'Laxmi Nagar, Delhi',
    lat: 28.63,
    lng: 77.277,
    desc: '24x7 water, balcony, 5 min walk to metro. Bachelors welcome.',
    x: { Type: '1BHK', Furnished: 'Semi', Floor: '2', AC: 'Yes', 'Min Duration': '3 months' },
    photos: [],
    available: true,
    owner: { uid: 'seed-rakesh', name: 'Rakesh S.', phone: '9811234567', v: true },
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 2,
    type: 'offer',
    title: 'iPhone 14 for a week',
    cat: 'Electronics',
    price: 350,
    per: 'day',
    dep: 12000,
    area: 'Connaught Place, Delhi',
    lat: 28.63,
    lng: 77.22,
    desc: 'Great for a trip or a trial run before buying. Original charger & MagSafe case included.',
    x: { Condition: 'Like new', Brand: 'Apple', Delivery: 'Pickup only' },
    photos: [],
    available: true,
    owner: { uid: 'seed-aman', name: 'Aman K.', phone: '9818765432', v: true },
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 3,
    type: 'offer',
    title: 'Yamaha acoustic guitar',
    cat: 'Music',
    price: 250,
    per: 'day',
    dep: 3000,
    area: 'Hauz Khas, Delhi',
    lat: 28.55,
    lng: 77.2,
    desc: 'Comes with a padded gig bag, capo, and picks. Perfect for events or practice.',
    x: { Condition: 'Good', Brand: 'Yamaha F310', Delivery: 'Pickup / Local drop' },
    photos: [],
    available: true,
    owner: { uid: 'seed-neha', name: 'Neha M.', phone: '9871239876', v: false },
    createdAt: Date.now() - 86400000 * 1.5,
  },
  {
    id: 4,
    type: 'offer',
    title: 'Royal Enfield Classic 350',
    cat: 'Vehicles',
    price: 1200,
    per: 'day',
    dep: 5000,
    area: 'Karol Bagh, Delhi',
    lat: 28.65,
    lng: 77.19,
    desc: 'Helmet included, valid RC & insurance documents. Driving license mandatory at pickup.',
    x: { Condition: 'Excellent', Brand: 'Royal Enfield', Fuel: 'Petrol (not included)' },
    photos: [],
    available: true,
    owner: { uid: 'seed-amit', name: 'Amit D.', phone: '9899112233', v: true },
    createdAt: Date.now() - 86400000,
  },
  {
    id: 5,
    type: 'offer',
    title: 'Window AC 1.5 ton',
    cat: 'Appliances',
    price: 400,
    per: 'day',
    dep: 3000,
    area: 'Dwarka, Delhi',
    lat: 28.59,
    lng: 77.05,
    desc: 'Ideal for guests or events. Installation & stabilizer available at extra cost.',
    x: { Condition: 'Good', Brand: 'Voltas', Delivery: 'Delivery available' },
    photos: [],
    available: true,
    owner: { uid: 'seed-sunita', name: 'Sunita R.', phone: '9810445566', v: false },
    createdAt: Date.now() - 3600000 * 18,
  },
  {
    id: 6,
    type: 'want',
    title: 'Looking for a single room',
    cat: 'Rooms',
    price: 6000,
    per: 'month',
    dep: 0,
    area: 'Noida Sector 62',
    lat: 28.62,
    lng: 77.36,
    desc: 'Non-smoker, quiet and tidy. Can move in this month.',
    x: { Occupation: 'Working professional', Hometown: 'Jaipur' },
    photos: [],
    available: true,
    owner: { uid: 'seed-priya', name: 'Priya T.', phone: '9822334455', v: true },
    createdAt: Date.now() - 3600000 * 10,
  },
  {
    id: 7,
    type: 'want',
    title: 'DSLR camera for a weekend shoot',
    cat: 'Electronics',
    price: 900,
    per: 'day',
    dep: 0,
    area: 'Saket, Delhi',
    lat: 28.52,
    lng: 77.21,
    desc: 'Need a camera with a kit lens for 2 days.',
    x: { Duration: '2 days' },
    photos: [],
    available: true,
    owner: { uid: 'seed-karan', name: 'Karan J.', phone: '9833445566', v: false },
    createdAt: Date.now() - 3600000 * 5,
  },
];

function loadState() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      return {
        listings: Array.isArray(raw.listings) ? raw.listings : SEED_LISTINGS,
        queries: Array.isArray(raw.queries) ? raw.queries : [],
        profiles: raw.profiles && typeof raw.profiles === 'object' ? raw.profiles : {},
      };
    }
  } catch (err) {
    console.error('Failed to read data.json:', err.message);
  }
  return { listings: SEED_LISTINGS, queries: [], profiles: {} };
}

let state = loadState();

function saveState() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    console.error('Failed to save data.json:', err.message);
  }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve built frontend in production if dist/ exists
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(event, payload) {
  const msg = JSON.stringify({ event, payload, ts: Date.now() });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(msg);
    }
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ event: 'CONNECTED', payload: { ok: true } }));
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, listings: state.listings.length, queries: state.queries.length });
});

app.get('/api/listings', (_req, res) => {
  res.json(state.listings);
});

app.post('/api/listings', (req, res) => {
  const item = {
    ...req.body,
    id: req.body.id || Date.now(),
    available: req.body.available !== false,
    createdAt: req.body.createdAt || Date.now(),
  };
  state.listings.unshift(item);
  saveState();
  broadcast('LISTING_CREATED', item);
  res.status(201).json(item);
});

app.patch('/api/listings/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = state.listings.findIndex((l) => l.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Listing not found' });
  state.listings[idx] = { ...state.listings[idx], ...req.body, id };
  saveState();
  broadcast('LISTING_UPDATED', state.listings[idx]);
  res.json(state.listings[idx]);
});

app.delete('/api/listings/:id', (req, res) => {
  const id = Number(req.params.id);
  state.listings = state.listings.filter((l) => l.id !== id);
  state.queries = state.queries.filter((q) => q.listingId !== id);
  saveState();
  broadcast('LISTING_DELETED', { id });
  res.json({ ok: true, id });
});

app.get('/api/queries', (req, res) => {
  const { ownerUid, renterUid } = req.query;
  let result = state.queries;
  if (ownerUid) result = result.filter((q) => q.ownerUid === ownerUid);
  if (renterUid) result = result.filter((q) => q.renterUid === renterUid);
  res.json(result);
});

app.post('/api/queries', (req, res) => {
  const query = {
    id: req.body.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    status: 'pending',
    createdAt: Date.now(),
    ...req.body,
  };
  state.queries.unshift(query);
  saveState();
  broadcast('QUERY_CREATED', query);
  res.status(201).json(query);
});

app.patch('/api/queries/:id', (req, res) => {
  const { id } = req.params;
  const idx = state.queries.findIndex((q) => q.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Query not found' });
  state.queries[idx] = { ...state.queries[idx], ...req.body, updatedAt: Date.now() };
  saveState();
  broadcast('QUERY_UPDATED', state.queries[idx]);
  res.json(state.queries[idx]);
});

app.post('/api/profile', (req, res) => {
  const { uid } = req.body;
  if (!uid) return res.status(400).json({ error: 'uid required' });
  state.profiles[uid] = { ...(state.profiles[uid] || {}), ...req.body, updatedAt: Date.now() };
  saveState();
  res.json(state.profiles[uid]);
});

if (fs.existsSync(distDir)) {
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`Rently API & WS server running on http://localhost:${PORT}`);
});
