# 06 — Frontend Navigation & UX Architecture

## 1. Framework & Tooling Choices

- **Framework:** React Native + Expo (managed workflow with dev client for native camera/HEIC/QR capabilities) + TypeScript (strict mode).
- **Navigation:** **Expo Router** (file-based routing built on React Navigation) for clean deep-linking support (`trippix://invite/<code>` and HTTPS Universal/App Links).
- **Server State:** TanStack Query (caching, cursor pagination, pull-to-refresh, optimistic UI for album hide/feedback).
- **Local State:** Zustand (auth session hydration, persistent upload queue metadata).
- **Media:** `expo-image` (disk/memory caching, smooth thumbnails), `expo-image-picker` / `expo-media-library` (batch pick & save downloads), `expo-camera` (QR scanning & guided selfie capture), `expo-crypto` (`SHA-256` hashing before upload).
- **Secure Storage:** `expo-secure-store` (sensitive session preferences; Firebase Auth handles token persistence).

---

## 2. Navigation Tree

```mermaid
flowchart TD
    Root["Root Layout (Auth + Consent Gate)"]
    Root --> AuthStack["Auth Stack (Unauthenticated)"]
    Root --> Onboarding["Face Enrollment Flow (Optional / Guided)"]
    Root --> InviteGate["Deep Link: Invite Preview & Join"]
    Root --> MainTabs["Main Bottom Tabs (Authenticated)"]

    AuthStack --> Welcome["Welcome / Intro"]
    AuthStack --> Login["Login"]
    AuthStack --> Register["Register"]
    AuthStack --> Forgot["Reset Password"]

    Onboarding --> BioNotice["Biometric Privacy Notice & Consent"]
    BioNotice --> SelfieGuide["Guided 3-Angle Selfie Capture"]
    SelfieGuide --> SelfieReview["Review & Submit Enrollment"]
    SelfieReview --> EnrollStatus["Processing / Success / Retry"]

    MainTabs --> TabTrips["Tab: Trips"]
    MainTabs --> TabAlbums["Tab: My Albums"]
    MainTabs --> TabUploads["Tab: Upload Queue"]
    MainTabs --> TabProfile["Tab: Profile"]

    TabTrips --> CreateTrip["Create Trip Modal"]
    TabTrips --> ScanQR["Scan Invite QR Modal"]
    TabTrips --> TripDetail["Trip Detail Hub"]

    TripDetail --> TripAllPhotos["All Photos Grid"]
    TripDetail --> TripMyAlbum["My Personal Album Grid"]
    TripDetail --> TripMyUploads["Uploaded by Me"]
    TripDetail --> TripUpload["Batch Select & Upload"]
    TripDetail --> TripMembers["Members & Roles"]
    TripDetail --> TripInvite["Invite (QR Code + Share Link)"]
    TripDetail --> TripStatus["AI Processing Status"]
    TripDetail --> TripSettings["Trip Settings & Feedback Review"]

    TripAllPhotos --> PhotoViewer["Full-Screen Photo Viewer"]
    TripMyAlbum --> PhotoViewer
    TabAlbums --> AlbumTripView["Personal Album (Per Trip)"]
    AlbumTripView --> PhotoViewer
    PhotoViewer --> ReportMatch["Report Wrong Match Modal"]
    PhotoViewer --> SaveDownload["Download to Device"]

    TabProfile --> ManageConsent["Consent Management"]
    TabProfile --> ManageBio["Face Enrollment & Delete Data"]
    TabProfile --> AccountSettings["Account & Delete Account"]
```

---

## 3. Proposed Expo Router Directory Map

```text
mobile/app/
├── _layout.tsx                      # Providers + Auth & Deep Link Gate
├── (auth)/
│   ├── welcome.tsx
│   ├── login.tsx
│   ├── register.tsx
│   └── forgot-password.tsx
├── invite/
│   └── [code].tsx                   # Preview & Accept Trip Invite (deep link target)
├── enrollment/
│   ├── notice.tsx                   # Explicit biometric notice + opt-in checkbox
│   ├── capture.tsx                  # Guided selfie capture (front / left / right)
│   └── status.tsx                   # Polling enrollment job status / retry
├── (tabs)/
│   ├── _layout.tsx                  # Bottom Tabs: Trips, My Albums, Uploads, Profile
│   ├── trips/
│   │   ├── index.tsx                # Trip list + Create / Join QR actions
│   │   └── [tripId]/
│   │       ├── index.tsx            # Trip Hub (stats, tabs: My Album | All Photos | Uploads)
│   │       ├── members.tsx          # Member list & role controls
│   │       ├── invite.tsx           # QR code display, share link, revoke links
│   │       ├── processing.tsx       # Photo AI pipeline status & retry failed
│   │       ├── feedback.tsx         # Organizer view of flagged matches
│   │       └── settings.tsx         # Edit/archive/leave/delete trip
│   ├── albums/
│   │   └── index.tsx                # Cross-trip summary of personal albums
│   ├── uploads/
│   │   └── index.tsx                # Persistent batch upload queue & progress
│   └── profile/
│       ├── index.tsx                # Profile overview & enrollment badge
│       ├── consents.tsx             # Grant/revoke consent history
│       ├── biometrics.tsx           # Re-enroll or permanently delete face data
│       └── account.tsx              # Account info, cache clear, delete account
└── photo/
    └── [photoId].tsx                # Modal full-screen viewer, download, face overlay toggle, report wrong match
```

---

## 4. Key User Flows & Deep Linking

### 4.1 Invite Deep Link Flow
- Supported formats:
  - Universal/App Link: `https://trippix.app/invite/{short_code}` (configured via `apple-app-site-association` and `assetlinks.json` in production)
  - Custom scheme fallback: `trippix://invite/{short_code}`
- If the user is **signed out** when tapping a link or scanning a QR code, store `pendingInviteCode` in memory/state, complete login/registration, and automatically resume at `/invite/[code]`.
- After joining, if the user has **not** enrolled their face yet, show a non-blocking banner/prompt: *"Set up face enrollment to automatically collect your photos from this trip."* (Always skippable.)

### 4.2 Resilient Upload Queue Flow
1. User picks 1–50 photos from device gallery.
2. App creates local queue entries persisted in AsyncStorage/SQLite with state `queued`.
3. Queue processes uploads with concurrency `2–3` (hashes `SHA-256`, requests `presign`, PUTs directly to S3 with progress bar, calls `/complete`).
4. Duplicates detected by the backend resolve immediately to `completed (duplicate)`.
5. Transient network failures automatically pause/retry without forcing the user to re-select photos.

### 4.3 Essential UX States
| Screen / Feature | Required States |
| --- | --- |
| **My Personal Album** | Not enrolled CTA, Enrolled & waiting for photos, Photos still processing banner, Populated grid, Empty state ("No matches yet") |
| **Photo Viewer** | Thumbnail-to-preview progressive load, optional toggle to highlight *your* detected face box, Download progress/toast, **"Not Me / Report Wrong Match"** action |
| **Enrollment Capture** | Permission denied fallback, live framing guide oval, clear guidance if selfie fails quality/single-face check, explicit delete-selfies confirmation message |
| **Consent & Biometrics** | Toggle/revoke with clear confirmation dialog explaining hard deletion of embeddings & auto-album links |
