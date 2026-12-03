# Rently — Peer-to-Peer Rental & Lending App

A mobile-first React + TypeScript + Express/WebSocket PWA for renting and lending rooms, electronics, vehicles, instruments, appliances, and tools nearby.

## Features Implemented
- **Firebase Google Sign-In** (+ instant Demo Mode when `.env` is empty)
- **First-Time Onboarding Profile Builder**: Name, 10-digit contact number, city/GPS location, and primary intent (**Rent** vs **Lend**), which sets the user's default Home screen while keeping the Rent/Lend switcher in the bottom dock.
- **Smart KYC Rule (₹5,000 Threshold)**:
  - Items `≤ ₹5,000`: No KYC required.
  - Items `> ₹5,000`: Aadhaar number + KYC acknowledgement required.
- **Renter Home (`Rent`)**: Search, category chips, distance/price/sort filters, favorites, full product detail sheet, Send Rental Query, and View Contact Number.
- **Lender Home (`Lend`)**: Lender dashboard with stats, incoming rental queries (Accept / Decline / Contact), item availability toggle (`Available` / `Rented Out`), and nearby renter requests.
- **Compulsory Rewarded Ad Gate**: Viewing any contact number requires watching a Rewarded Ad (AdMob hook ready + web simulation), unless the user has Rently Premium.
- **Ad-Free Premium Subscription (Google Play Billing)**:
  - Monthly: `₹79 / month`
  - Yearly: `₹699 / year`
- **Real-Time Backend**: Express REST API + WebSocket (`ws`) server syncing listings and queries in real time.

## Run Locally
```bash
pnpm install
pnpm run dev
```
- Frontend: `http://localhost:5173`
- Backend & WebSocket: `http://localhost:3001`

## Production Build
```bash
pnpm run build
pnpm start
```
