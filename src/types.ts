export type NavTab = 'reviews' | 'profile' | 'competitors' | 'seo' | 'tasks';

export type ReplyTone = 'samimi' | 'kurumsal' | 'cozum' | 'kisa';

export interface BusinessProfile {
  businessName: string;
  address: string;
  websiteUrl: string;
  phone: string;
  whatsapp: string;
  email: string;
  metaUrl: string;
  xUrl: string;
  pinterestUrl: string;
  tiktokUrl: string;
  linkedinUrl: string;
  foundedDate: string;
  serviceSubject: string;
  serviceArea: string;
  mission: string;
  vision: string;
  employees: string;
  detailedServices: string;
  workingHours: string;
  brandToneNotes: string;
  uniqueValueProps: string;
  faqNotes: string;
}

export interface PlaceReviewItem {
  id: string;
  authorName: string;
  authorUri?: string;
  authorPhotoUri?: string;
  rating: number;
  text: string;
  relativeTime?: string;
  googleMapsUri?: string;
  isManual?: boolean;
}

export interface SelectedPlaceData {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating?: number;
  userRatingCount?: number;
  websiteURI?: string;
  nationalPhoneNumber?: string;
  googleMapsURI?: string;
  primaryType?: string;
  primaryTypeDisplayName?: string;
  reviews: PlaceReviewItem[];
}

export interface NearbyCompetitor {
  id: string;
  displayName: string;
  formattedAddress?: string;
  location: { lat: number; lng: number };
  rating?: number;
  userRatingCount?: number;
  websiteURI?: string;
  googleMapsURI?: string;
  primaryTypeDisplayName?: string;
}

export interface SavedReplyRecord {
  id: string;
  createdAt: string;
  reviewerName: string;
  rating: number;
  reviewText: string;
  replyText: string;
  tone: ReplyTone;
  sentiment: string;
  suggestedTask?: string;
}

export interface GroundedPlace {
  name?: string;
  url: string;
  reviewSnippets?: Array<{ text?: string; uri?: string }>;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface CompetitorAnalysisResult {
  reportMarkdown: string;
  places: GroundedPlace[];
  actionItems: string[];
  generatedAt: string;
}

export interface SeoAnalysisResult {
  reportMarkdown: string;
  sources: GroundedSource[];
  actionItems: string[];
  websiteUrl: string;
  generatedAt: string;
}

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
}
