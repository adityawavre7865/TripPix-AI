import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  CURRENT_USER_ID,
  initialConsents,
  initialDownloads,
  initialPhotos,
  initialTrips,
  initialUser,
  joinablePreviews,
} from '../data/mockData';
import {
  ConsentRecord,
  DownloadItem,
  MatchFeedbackItem,
  MatchFeedbackType,
  MemberRole,
  PhotoItem,
  Trip,
  TripInvitation,
  UploadQueueItem,
  UserProfile,
} from '../types/models';

interface CreateTripInput {
  title: string;
  destination: string;
  description: string;
  startDate: string;
  endDate: string;
  coverUri: string;
  coverFallback: string;
  allowMemberUploads: boolean;
}

interface UploadSelectionInput {
  filename: string;
  uri: string;
  fallbackColor: string;
  fileSizeMB: number;
}

interface AppContextValue {
  isAuthenticated: boolean;
  user: UserProfile;
  consents: ConsentRecord[];
  trips: Trip[];
  photos: PhotoItem[];
  uploadQueue: UploadQueueItem[];
  downloads: DownloadItem[];
  feedbacks: MatchFeedbackItem[];
  wifiOnlyUploads: boolean;
  notificationsEnabled: boolean;
  downloadResolution: 'original' | 'preview';

  // Auth actions
  login: (email: string, name?: string) => void;
  register: (name: string, email: string) => void;
  logout: () => void;

  // Profile & settings
  setWifiOnlyUploads: (val: boolean) => void;
  setNotificationsEnabled: (val: boolean) => void;
  setDownloadResolution: (val: 'original' | 'preview') => void;
  toggleConsent: (type: ConsentRecord['type'], granted: boolean) => void;
  completeFaceEnrollment: (samples: number) => void;
  deleteBiometricData: () => void;
  deleteAccount: () => void;

  // Trip actions
  createTrip: (input: CreateTripInput) => Trip;
  joinTripByCode: (code: string) => Trip | null;
  toggleTripArchive: (tripId: string) => void;
  leaveTrip: (tripId: string) => void;
  updateMemberRole: (tripId: string, memberId: string, role: MemberRole) => void;
  removeMember: (tripId: string, memberId: string) => void;
  createInvitation: (
    tripId: string,
    defaultRole: 'member' | 'photographer',
    maxUses: number | null,
    expiryDays: number
  ) => TripInvitation;
  revokeInvitation: (tripId: string, invitationId: string) => void;

  // Photo & upload actions
  startUploadBatch: (tripId: string, items: UploadSelectionInput[]) => void;
  retryUploadItem: (itemId: string) => void;
  clearCompletedUploads: () => void;
  retryPhotoProcessing: (photoId: string) => void;
  runAiProcessingForTrip: (tripId: string) => void;
  toggleFavorite: (photoId: string) => void;
  removeFromMyAlbum: (photoId: string) => void;
  reportMatchFeedback: (
    photoId: string,
    type: MatchFeedbackType,
    note: string,
    faceId?: string
  ) => void;

  // Downloads
  downloadPhotos: (photoIds: string[], resolution?: 'original' | 'preview') => void;
  clearDownloadHistory: () => void;

  // Helpers
  getTripById: (tripId: string) => Trip | undefined;
  getTripPhotos: (tripId: string) => PhotoItem[];
  getMyAlbumPhotos: (tripId?: string) => PhotoItem[];
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function todayFormatted(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function futureFormatted(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<UserProfile>(initialUser);
  const [consents, setConsents] = useState<ConsentRecord[]>(initialConsents);
  const [trips, setTrips] = useState<Trip[]>(initialTrips);
  const [photos, setPhotos] = useState<PhotoItem[]>(initialPhotos);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>(initialDownloads);
  const [feedbacks, setFeedbacks] = useState<MatchFeedbackItem[]>([]);
  const [wifiOnlyUploads, setWifiOnlyUploads] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [downloadResolution, setDownloadResolution] = useState<'original' | 'preview'>('original');

  const idCounter = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idCounter.current += 1;
    return `${prefix}-${Date.now().toString(36)}-${idCounter.current}`;
  }, []);

  const login = useCallback((email: string, name?: string) => {
    const cleanEmail = email.trim().toLowerCase() || initialUser.email;
    const derivedName =
      name?.trim() ||
      (cleanEmail === initialUser.email
        ? initialUser.name
        : cleanEmail.split('@')[0].replace(/[._-]/g, ' '));
    setUser((prev) => ({
      ...prev,
      email: cleanEmail,
      name: derivedName.replace(/\b\w/g, (c) => c.toUpperCase()),
      initials: getInitials(derivedName),
    }));
    setIsAuthenticated(true);
  }, []);

  const register = useCallback((name: string, email: string) => {
    const cleanName = name.trim() || 'Traveler';
    setUser({
      id: CURRENT_USER_ID,
      name: cleanName,
      email: email.trim().toLowerCase(),
      initials: getInitials(cleanName),
      avatarColor: '#0E6B78',
      faceEnrolled: false,
      rawSelfiesDeleted: true,
    });
    setConsents((prev) =>
      prev.map((c) =>
        c.type === 'biometric_processing'
          ? { ...c, granted: false, updatedAt: todayFormatted() }
          : { ...c, granted: true, updatedAt: todayFormatted() }
      )
    );
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
  }, []);

  const deleteBiometricData = useCallback(() => {
    setUser((prev) => ({
      ...prev,
      faceEnrolled: false,
      enrollmentQuality: undefined,
      enrollmentSamples: undefined,
      enrolledAt: undefined,
      rawSelfiesDeleted: true,
    }));
    setConsents((prev) =>
      prev.map((c) =>
        c.type === 'biometric_processing'
          ? { ...c, granted: false, updatedAt: todayFormatted() }
          : c
      )
    );
    setTrips((prev) =>
      prev.map((trip) => ({
        ...trip,
        members: trip.members.map((m) =>
          m.userId === CURRENT_USER_ID
            ? { ...m, faceEnrolled: false, photosInAlbum: 0 }
            : m
        ),
      }))
    );
    setPhotos((prev) =>
      prev.map((photo) => ({
        ...photo,
        albumUserIds: photo.albumUserIds.filter((uid) => uid !== CURRENT_USER_ID),
        faces: photo.faces.map((f) =>
          f.matchedUserId === CURRENT_USER_ID
            ? { ...f, matchedUserId: null, matchedName: null, status: 'unmatched' }
            : f
        ),
      }))
    );
  }, []);

  const toggleConsent = useCallback(
    (type: ConsentRecord['type'], granted: boolean) => {
      if (type === 'biometric_processing' && !granted) {
        deleteBiometricData();
        return;
      }
      setConsents((prev) =>
        prev.map((c) =>
          c.type === type ? { ...c, granted, updatedAt: todayFormatted() } : c
        )
      );
    },
    [deleteBiometricData]
  );

  const completeFaceEnrollment = useCallback(
    (samples: number) => {
      setUser((prev) => ({
        ...prev,
        faceEnrolled: true,
        enrollmentQuality: 0.92 + Math.min(samples, 3) * 0.02,
        enrollmentSamples: samples,
        enrolledAt: todayFormatted(),
        rawSelfiesDeleted: true,
      }));
      setConsents((prev) =>
        prev.map((c) =>
          c.type === 'biometric_processing'
            ? { ...c, granted: true, updatedAt: todayFormatted() }
            : c
        )
      );
      // Simulate late-joiner backfill matching into existing trips
      setTrips((prev) =>
        prev.map((trip) => ({
          ...trip,
          members: trip.members.map((m) =>
            m.userId === CURRENT_USER_ID ? { ...m, faceEnrolled: true } : m
          ),
        }))
      );
      setPhotos((prev) =>
        prev.map((photo) => {
          if (
            photo.faces.length > 0 &&
            !photo.rejectedUserIds.includes(CURRENT_USER_ID) &&
            !photo.albumUserIds.includes(CURRENT_USER_ID)
          ) {
            return { ...photo, albumUserIds: [...photo.albumUserIds, CURRENT_USER_ID] };
          }
          return photo;
        })
      );
    },
    []
  );

  const deleteAccount = useCallback(() => {
    deleteBiometricData();
    setTrips(initialTrips);
    setPhotos(initialPhotos);
    setUploadQueue([]);
    setDownloads([]);
    setFeedbacks([]);
    setUser(initialUser);
    setConsents(initialConsents);
    setIsAuthenticated(false);
  }, [deleteBiometricData]);

  const createTrip = useCallback(
    (input: CreateTripInput): Trip => {
      const id = nextId('trip');
      const code = `${input.title
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 4)
        .toUpperCase() || 'TRIP'}-${Math.floor(10 + Math.random() * 89)}`;
      const newTrip: Trip = {
        id,
        title: input.title.trim(),
        destination: input.destination.trim(),
        description: input.description.trim(),
        startDate: input.startDate.trim() || todayFormatted(),
        endDate: input.endDate.trim() || futureFormatted(5),
        coverUri: input.coverUri,
        coverFallback: input.coverFallback,
        status: 'active',
        allowMemberUploads: input.allowMemberUploads,
        ownerId: CURRENT_USER_ID,
        members: [
          {
            id: nextId('mem'),
            userId: CURRENT_USER_ID,
            name: user.name,
            email: user.email,
            initials: user.initials,
            avatarColor: user.avatarColor,
            role: 'owner',
            faceEnrolled: user.faceEnrolled,
            autoAlbumEnabled: true,
            photosInAlbum: 0,
            joinedAt: todayFormatted(),
          },
        ],
        invitations: [
          {
            id: nextId('inv'),
            tripId: id,
            code,
            url: `https://trippix.app/invite/${code}`,
            defaultRole: 'member',
            expiresAt: futureFormatted(14),
            maxUses: 15,
            usedCount: 0,
            isRevoked: false,
          },
        ],
      };
      setTrips((prev) => [newTrip, ...prev]);
      return newTrip;
    },
    [nextId, user]
  );

  const joinTripByCode = useCallback(
    (rawCode: string): Trip | null => {
      const normalized = rawCode.trim().toUpperCase();
      // Check if user already belongs to a trip with this code
      const existing = trips.find((t) =>
        t.invitations.some((i) => i.code.toUpperCase() === normalized && !i.isRevoked)
      );
      if (existing) return existing;

      const preview = joinablePreviews[normalized];
      if (!preview) return null;

      const joinedTrip: Trip = {
        id: preview.tripId,
        title: preview.title,
        destination: preview.destination,
        description: `Joined via invite code ${preview.code}. Hosted by ${preview.hostName}.`,
        startDate: preview.dates.split('–')[0]?.trim() || preview.dates,
        endDate: preview.dates.split('–')[1]?.trim() || preview.dates,
        coverUri: preview.coverUri,
        coverFallback: preview.coverFallback,
        status: 'active',
        allowMemberUploads: true,
        ownerId: 'host-user',
        members: [
          {
            id: nextId('mem'),
            userId: 'host-user',
            name: preview.hostName,
            email: 'host@example.com',
            initials: getInitials(preview.hostName),
            avatarColor: '#E86F51',
            role: 'owner',
            faceEnrolled: true,
            autoAlbumEnabled: true,
            photosInAlbum: 0,
            joinedAt: 'Dec 12, 2026',
          },
          {
            id: nextId('mem'),
            userId: CURRENT_USER_ID,
            name: user.name,
            email: user.email,
            initials: user.initials,
            avatarColor: user.avatarColor,
            role: 'member',
            faceEnrolled: user.faceEnrolled,
            autoAlbumEnabled: true,
            photosInAlbum: 0,
            joinedAt: todayFormatted(),
          },
        ],
        invitations: [
          {
            id: nextId('inv'),
            tripId: preview.tripId,
            code: preview.code,
            url: `https://trippix.app/invite/${preview.code}`,
            defaultRole: 'member',
            expiresAt: futureFormatted(6),
            maxUses: 12,
            usedCount: preview.memberCount,
            isRevoked: false,
          },
        ],
      };
      setTrips((prev) => [joinedTrip, ...prev]);
      return joinedTrip;
    },
    [nextId, trips, user]
  );

  const toggleTripArchive = useCallback((tripId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? { ...t, status: t.status === 'active' ? 'archived' : 'active' }
          : t
      )
    );
  }, []);

  const leaveTrip = useCallback((tripId: string) => {
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
  }, []);

  const updateMemberRole = useCallback(
    (tripId: string, memberId: string, role: MemberRole) => {
      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId
            ? {
                ...t,
                members: t.members.map((m) =>
                  m.id === memberId ? { ...m, role } : m
                ),
              }
            : t
        )
      );
    },
    []
  );

  const removeMember = useCallback((tripId: string, memberId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? { ...t, members: t.members.filter((m) => m.id !== memberId) }
          : t
      )
    );
  }, []);

  const createInvitation = useCallback(
    (
      tripId: string,
      defaultRole: 'member' | 'photographer',
      maxUses: number | null,
      expiryDays: number
    ): TripInvitation => {
      const code = `TPX-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const invite: TripInvitation = {
        id: nextId('inv'),
        tripId,
        code,
        url: `https://trippix.app/invite/${code}`,
        defaultRole,
        expiresAt: futureFormatted(expiryDays),
        maxUses,
        usedCount: 0,
        isRevoked: false,
      };
      setTrips((prev) =>
        prev.map((t) =>
          t.id === tripId ? { ...t, invitations: [invite, ...t.invitations] } : t
        )
      );
      return invite;
    },
    [nextId]
  );

  const revokeInvitation = useCallback((tripId: string, invitationId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              invitations: t.invitations.map((i) =>
                i.id === invitationId ? { ...i, isRevoked: true } : i
              ),
            }
          : t
      )
    );
  }, []);

  const simulateUploadItem = useCallback(
    (queueItem: UploadQueueItem, isDuplicate: boolean) => {
      const steps = [24, 52, 78, 100];
      steps.forEach((progress, idx) => {
        setTimeout(() => {
          if (isDuplicate && progress === 52) {
            setUploadQueue((prev) =>
              prev.map((q) =>
                q.id === queueItem.id
                  ? { ...q, progress: 100, status: 'duplicate' }
                  : q
              )
            );
            return;
          }
          if (isDuplicate && progress > 52) return;

          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === queueItem.id
                ? {
                    ...q,
                    progress,
                    status: progress === 100 ? 'completed' : 'uploading',
                  }
                : q
            )
          );

          if (progress === 100 && !isDuplicate) {
            const newPhoto: PhotoItem = {
              id: nextId('photo'),
              tripId: queueItem.tripId,
              uri: queueItem.uri,
              fallbackColor: queueItem.fallbackColor,
              filename: queueItem.filename,
              uploaderId: CURRENT_USER_ID,
              uploaderName: user.name,
              capturedAt: 'Just now',
              dayLabel: 'New Upload',
              width: 4032,
              height: 3024,
              fileSizeMB: queueItem.fileSizeMB,
              camera: 'Mobile Upload · Original',
              processingStatus: 'processing_ai',
              albumUserIds: user.faceEnrolled ? [CURRENT_USER_ID] : [],
              rejectedUserIds: [],
              faces: user.faceEnrolled
                ? [
                    {
                      id: nextId('face'),
                      x1: 0.3,
                      y1: 0.24,
                      x2: 0.5,
                      y2: 0.5,
                      matchedUserId: CURRENT_USER_ID,
                      matchedName: user.name.split(' ')[0],
                      confidence: 0.91,
                      status: 'auto_matched',
                    },
                  ]
                : [],
            };
            setPhotos((prev) => [newPhoto, ...prev]);
          }
        }, (idx + 1) * 550);
      });
    },
    [nextId, user]
  );

  const startUploadBatch = useCallback(
    (tripId: string, items: UploadSelectionInput[]) => {
      const created: UploadQueueItem[] = items.map((item) => ({
        id: nextId('uq'),
        tripId,
        filename: item.filename,
        uri: item.uri,
        fallbackColor: item.fallbackColor,
        fileSizeMB: item.fileSizeMB,
        progress: 4,
        status: 'queued',
      }));
      setUploadQueue((prev) => [...created, ...prev]);

      created.forEach((queueItem) => {
        const isDuplicate = photos.some(
          (p) => p.tripId === tripId && p.filename === queueItem.filename
        );
        simulateUploadItem(queueItem, isDuplicate);
      });
    },
    [nextId, photos, simulateUploadItem]
  );

  const retryUploadItem = useCallback(
    (itemId: string) => {
      const item = uploadQueue.find((q) => q.id === itemId);
      if (!item) return;
      setUploadQueue((prev) =>
        prev.map((q) =>
          q.id === itemId ? { ...q, status: 'uploading', progress: 12, errorMessage: undefined } : q
        )
      );
      simulateUploadItem(item, false);
    },
    [simulateUploadItem, uploadQueue]
  );

  const clearCompletedUploads = useCallback(() => {
    setUploadQueue((prev) =>
      prev.filter((q) => q.status === 'queued' || q.status === 'uploading' || q.status === 'failed')
    );
  }, []);

  const retryPhotoProcessing = useCallback((photoId: string) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId
          ? { ...p, processingStatus: 'processing_ai', errorMessage: undefined }
          : p
      )
    );
    setTimeout(() => {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                processingStatus: 'completed',
                albumUserIds:
                  p.albumUserIds.length > 0 ? p.albumUserIds : [CURRENT_USER_ID, 'user-rohan'],
                faces:
                  p.faces.length > 0
                    ? p.faces
                    : [
                        {
                          id: `rf-${Date.now()}`,
                          x1: 0.28,
                          y1: 0.26,
                          x2: 0.46,
                          y2: 0.52,
                          matchedUserId: CURRENT_USER_ID,
                          matchedName: 'Aditya',
                          confidence: 0.89,
                          status: 'auto_matched',
                        },
                      ],
              }
            : p
        )
      );
    }, 1200);
  }, []);

  const runAiProcessingForTrip = useCallback((tripId: string) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.tripId === tripId && p.processingStatus !== 'completed'
          ? { ...p, processingStatus: 'completed', errorMessage: undefined }
          : p
      )
    );
  }, []);

  const toggleFavorite = useCallback((photoId: string) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, isFavorite: !p.isFavorite } : p))
    );
  }, []);

  const removeFromMyAlbum = useCallback((photoId: string) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId
          ? {
              ...p,
              albumUserIds: p.albumUserIds.filter((uid) => uid !== CURRENT_USER_ID),
              rejectedUserIds: p.rejectedUserIds.includes(CURRENT_USER_ID)
                ? p.rejectedUserIds
                : [...p.rejectedUserIds, CURRENT_USER_ID],
              faces: p.faces.map((f) =>
                f.matchedUserId === CURRENT_USER_ID
                  ? { ...f, status: 'rejected' }
                  : f
              ),
            }
          : p
      )
    );
  }, []);

  const reportMatchFeedback = useCallback(
    (photoId: string, type: MatchFeedbackType, note: string, faceId?: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;
      const item: MatchFeedbackItem = {
        id: nextId('fb'),
        photoId,
        tripId: target.tripId,
        faceId,
        feedbackType: type,
        note: note.trim(),
        createdAt: todayFormatted(),
        status: 'open',
      };
      setFeedbacks((prev) => [item, ...prev]);
      if (type === 'not_me') {
        removeFromMyAlbum(photoId);
      }
    },
    [nextId, photos, removeFromMyAlbum]
  );

  const downloadPhotos = useCallback(
    (photoIds: string[], resolution?: 'original' | 'preview') => {
      const res = resolution || downloadResolution;
      const newItems: DownloadItem[] = [];
      photoIds.forEach((pid) => {
        const photo = photos.find((p) => p.id === pid);
        if (!photo) return;
        const trip = trips.find((t) => t.id === photo.tripId);
        newItems.push({
          id: nextId('dl'),
          photoId: photo.id,
          tripTitle: trip?.title || 'TripPix Trip',
          filename: photo.filename,
          uri: photo.uri,
          fallbackColor: photo.fallbackColor,
          fileSizeMB: res === 'original' ? photo.fileSizeMB : Number((photo.fileSizeMB * 0.25).toFixed(1)),
          resolution: res,
          progress: 35,
          status: 'downloading',
          savedAt: 'Saving now...',
        });
      });
      if (newItems.length === 0) return;
      setDownloads((prev) => [...newItems, ...prev]);

      setTimeout(() => {
        setDownloads((prev) =>
          prev.map((d) =>
            newItems.some((n) => n.id === d.id)
              ? { ...d, progress: 100, status: 'completed', savedAt: 'Just now' }
              : d
          )
        );
      }, 900);
    },
    [downloadResolution, nextId, photos, trips]
  );

  const clearDownloadHistory = useCallback(() => {
    setDownloads([]);
  }, []);

  const getTripById = useCallback(
    (tripId: string) => trips.find((t) => t.id === tripId),
    [trips]
  );

  const getTripPhotos = useCallback(
    (tripId: string) => photos.filter((p) => p.tripId === tripId),
    [photos]
  );

  const getMyAlbumPhotos = useCallback(
    (tripId?: string) =>
      photos.filter(
        (p) =>
          p.albumUserIds.includes(CURRENT_USER_ID) &&
          (!tripId || p.tripId === tripId)
      ),
    [photos]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isAuthenticated,
      user,
      consents,
      trips,
      photos,
      uploadQueue,
      downloads,
      feedbacks,
      wifiOnlyUploads,
      notificationsEnabled,
      downloadResolution,
      login,
      register,
      logout,
      setWifiOnlyUploads,
      setNotificationsEnabled,
      setDownloadResolution,
      toggleConsent,
      completeFaceEnrollment,
      deleteBiometricData,
      deleteAccount,
      createTrip,
      joinTripByCode,
      toggleTripArchive,
      leaveTrip,
      updateMemberRole,
      removeMember,
      createInvitation,
      revokeInvitation,
      startUploadBatch,
      retryUploadItem,
      clearCompletedUploads,
      retryPhotoProcessing,
      runAiProcessingForTrip,
      toggleFavorite,
      removeFromMyAlbum,
      reportMatchFeedback,
      downloadPhotos,
      clearDownloadHistory,
      getTripById,
      getTripPhotos,
      getMyAlbumPhotos,
    }),
    [
      isAuthenticated,
      user,
      consents,
      trips,
      photos,
      uploadQueue,
      downloads,
      feedbacks,
      wifiOnlyUploads,
      notificationsEnabled,
      downloadResolution,
      login,
      register,
      logout,
      toggleConsent,
      completeFaceEnrollment,
      deleteBiometricData,
      deleteAccount,
      createTrip,
      joinTripByCode,
      toggleTripArchive,
      leaveTrip,
      updateMemberRole,
      removeMember,
      createInvitation,
      revokeInvitation,
      startUploadBatch,
      retryUploadItem,
      clearCompletedUploads,
      retryPhotoProcessing,
      runAiProcessingForTrip,
      toggleFavorite,
      removeFromMyAlbum,
      reportMatchFeedback,
      downloadPhotos,
      clearDownloadHistory,
      getTripById,
      getTripPhotos,
      getMyAlbumPhotos,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
