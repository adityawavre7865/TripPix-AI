# TripPix AI — Mobile App (`mobile/`)

React Native + Expo (SDK 58) + TypeScript mobile application using Expo Router, mock data, and interactive in-memory state (no backend connected yet).

## Run Locally

```bash
cd mobile
npm install
npx expo start
```

Press `a` for Android, `i` for iOS, or `w` for Web — or scan the terminal QR code with Expo Go.

### Typecheck

```bash
npm run typecheck
```

## Implemented Screens (19)

1. Splash Screen (`app/index.tsx`)
2. Login (`app/(auth)/login.tsx`)
3. Registration (`app/(auth)/register.tsx`)
4. Home Dashboard (`app/(tabs)/home.tsx`) — **Tab: Home**
5. Create Trip (`app/trip/create.tsx`)
6. Trip Details (`app/trip/[tripId]/index.tsx`)
7. Trip Members (`app/trip/[tripId]/members.tsx`)
8. Invite Members with QR Code (`app/trip/[tripId]/invite.tsx`)
9. Join Trip (`app/trip/join.tsx`) — Demo invite codes: `BALI-48`, `LADAKH-7`
10. Face Registration & Consent (`app/enrollment/index.tsx`)
11. Photo Upload (`app/(tabs)/upload.tsx`) — **Tab: Upload**
12. Upload Progress (`app/upload/progress.tsx`)
13. AI Processing Status (`app/trip/[tripId]/processing.tsx`)
14. Personal Photo Albums (`app/(tabs)/albums.tsx`) — **Tab: My Albums**
15. Complete Trip Gallery (`app/trip/[tripId]/gallery.tsx`)
16. Photo Detail Viewer & Wrong-Match Report (`app/photo/[photoId].tsx`)
17. Download Photographs (`app/downloads.tsx`)
18. Profile & Settings (`app/(tabs)/profile.tsx`) — **Tab: Profile**
19. Privacy & Data Deletion Settings (`app/settings/privacy.tsx`)

## Structure

```text
mobile/
├── app/                 # Expo Router routes (all 19 screens)
└── src/
    ├── components/      # Reusable UI components (Button, Card, PhotoTile, Avatar, etc.)
    ├── data/            # Realistic mock trips, members, photos, invites & sample roll
    ├── store/           # AppContext interactive state store
    ├── theme/           # Travel-inspired design tokens (colors, typography, shadows)
    └── types/           # TypeScript domain models
```
