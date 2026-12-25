export type MemberRole = 'owner' | 'admin' | 'photographer' | 'member';

export type ProcessingStatus =
  | 'pending_upload'
  | 'uploaded'
  | 'processing_io'
  | 'processing_ai'
  | 'completed'
  | 'failed';

export type UploadItemStatus =
  | 'queued'
  | 'uploading'
  | 'completed'
  | 'duplicate'
  | 'failed';

export type MatchFeedbackType = 'not_me' | 'wrong_person' | 'missed_me';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUri?: string;
  avatarColor: string;
  initials: string;
  faceEnrolled: boolean;
  enrollmentQuality?: number;
  enrollmentSamples?: number;
  enrolledAt?: string;
  rawSelfiesDeleted: boolean;
}

export interface ConsentRecord {
  id: string;
  type: 'biometric_processing' | 'photo_cloud_storage' | 'terms_of_service';
  title: string;
  description: string;
  policyVersion: string;
  granted: boolean;
  updatedAt: string;
}

export interface TripMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  initials: string;
  avatarColor: string;
  role: MemberRole;
  faceEnrolled: boolean;
  autoAlbumEnabled: boolean;
  photosInAlbum: number;
  joinedAt: string;
}

export interface TripInvitation {
  id: string;
  tripId: string;
  code: string;
  url: string;
  defaultRole: 'member' | 'photographer';
  expiresAt: string;
  maxUses: number | null;
  usedCount: number;
  isRevoked: boolean;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  description: string;
  startDate: string;
  endDate: string;
  coverUri: string;
  coverFallback: string;
  status: 'active' | 'archived';
  allowMemberUploads: boolean;
  ownerId: string;
  members: TripMember[];
  invitations: TripInvitation[];
}

export interface DetectedFaceBox {
  id: string;
  /** Normalized coordinates [0, 1] */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  matchedUserId: string | null;
  matchedName: string | null;
  confidence: number;
  status: 'auto_matched' | 'ambiguous' | 'unmatched' | 'rejected';
}

export interface PhotoItem {
  id: string;
  tripId: string;
  uri: string;
  fallbackColor: string;
  filename: string;
  uploaderId: string;
  uploaderName: string;
  capturedAt: string;
  dayLabel: string;
  width: number;
  height: number;
  fileSizeMB: number;
  camera: string;
  processingStatus: ProcessingStatus;
  faces: DetectedFaceBox[];
  /** User IDs whose personal albums contain this photo (1 photo -> N albums) */
  albumUserIds: string[];
  rejectedUserIds: string[];
  isFavorite?: boolean;
  errorMessage?: string;
}

export interface UploadQueueItem {
  id: string;
  tripId: string;
  filename: string;
  uri: string;
  fallbackColor: string;
  fileSizeMB: number;
  progress: number;
  status: UploadItemStatus;
  errorMessage?: string;
}

export interface DownloadItem {
  id: string;
  photoId: string;
  tripTitle: string;
  filename: string;
  uri: string;
  fallbackColor: string;
  fileSizeMB: number;
  resolution: 'original' | 'preview';
  progress: number;
  status: 'downloading' | 'completed' | 'failed';
  savedAt: string;
}

export interface MatchFeedbackItem {
  id: string;
  photoId: string;
  tripId: string;
  faceId?: string;
  feedbackType: MatchFeedbackType;
  note: string;
  createdAt: string;
  status: 'open' | 'accepted' | 'dismissed';
}

export interface SampleRollPhoto {
  id: string;
  filename: string;
  uri: string;
  fallbackColor: string;
  fileSizeMB: number;
  label: string;
}

export interface JoinableTripPreview {
  code: string;
  tripId: string;
  title: string;
  destination: string;
  dates: string;
  memberCount: number;
  coverUri: string;
  coverFallback: string;
  hostName: string;
  expiresIn: string;
}
