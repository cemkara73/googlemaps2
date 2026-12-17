import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { NearbyCompetitor, PlaceReviewItem, SelectedPlaceData } from '../types';

function checkAndNotifyQuotaError(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export function usePlaceAutocomplete(inputString: string) {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        language: 'tr',
        region: 'TR',
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          checkAndNotifyQuotaError(err);
          setSuggestions([]);
          setIsLoading(false);
          setError('Google Maps işletme önerileri yüklenemedi.');
          console.error('Places autocomplete failed:', err);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setError(null);
    setIsLoading(false);
  }, []);

  const fetchPlaceDetails = useCallback(
    async (
      suggestion: google.maps.places.AutocompleteSuggestion
    ): Promise<SelectedPlaceData | null> => {
      if (!placesLib || !suggestion.placePrediction) return null;

      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'reviews',
            'websiteURI',
            'nationalPhoneNumber',
            'googleMapsURI',
            'primaryType',
            'primaryTypeDisplayName',
          ],
        });

        const loc = place.location;
        const lat = loc ? (typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat)) : 41.0082;
        const lng = loc ? (typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng)) : 28.9784;

        const rawReviews = Array.isArray(place.reviews) ? place.reviews : [];
        const mappedReviews: PlaceReviewItem[] = rawReviews.map((rev, idx) => {
          const r = rev as unknown as Record<string, unknown>;
          const author = r.authorAttribution as Record<string, unknown> | undefined;
          const textVal =
            typeof r.text === 'string'
              ? r.text
              : typeof (r.text as { text?: string } | undefined)?.text === 'string'
                ? (r.text as { text: string }).text
                : '';

          return {
            id: `${place.id || 'place'}-rev-${idx}`,
            authorName:
              typeof author?.displayName === 'string' && author.displayName.trim()
                ? author.displayName
                : 'Google Maps Kullanıcısı',
            authorUri: typeof author?.uri === 'string' ? author.uri : undefined,
            authorPhotoUri: typeof author?.photoURI === 'string' ? author.photoURI : undefined,
            rating: typeof r.rating === 'number' ? r.rating : 5,
            text: textVal.trim(),
            relativeTime:
              typeof r.relativePublishTimeDescription === 'string'
                ? r.relativePublishTimeDescription
                : undefined,
            googleMapsUri:
              typeof r.googleMapsURI === 'string'
                ? r.googleMapsURI
                : typeof place.googleMapsURI === 'string'
                  ? place.googleMapsURI
                  : undefined,
          };
        });

        resetSession();

        return {
          id: place.id || '',
          displayName: place.displayName || suggestion.placePrediction.text.text,
          formattedAddress: place.formattedAddress || '',
          location: { lat, lng },
          rating: typeof place.rating === 'number' ? place.rating : undefined,
          userRatingCount:
            typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
          websiteURI: place.websiteURI || undefined,
          nationalPhoneNumber: place.nationalPhoneNumber || undefined,
          googleMapsURI: place.googleMapsURI || undefined,
          primaryType: place.primaryType || undefined,
          primaryTypeDisplayName: place.primaryTypeDisplayName || undefined,
          reviews: mappedReviews,
        };
      } catch (err) {
        checkAndNotifyQuotaError(err);
        console.error('Place detail fetch failed:', err);
        throw new Error('İşletme detayları ve yorumlar Google Maps üzerinden alınamadı.');
      }
    },
    [placesLib, resetSession]
  );

  const searchNearbyCompetitors = useCallback(
    async (
      origin: { lat: number; lng: number },
      excludePlaceId: string,
      primaryType?: string,
      fallbackQuery?: string
    ): Promise<NearbyCompetitor[]> => {
      if (!placesLib) return [];

      try {
        const fields = [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'websiteURI',
          'googleMapsURI',
          'primaryTypeDisplayName',
        ];

        let placesList: google.maps.places.Place[] = [];

        if (primaryType) {
          const res = await placesLib.Place.searchNearby({
            fields,
            locationRestriction: {
              center: origin,
              radius: 2500,
            },
            includedPrimaryTypes: [primaryType],
            maxResultCount: 10,
            language: 'tr',
            region: 'TR',
          });
          placesList = res.places ?? [];
        } else if (fallbackQuery && fallbackQuery.trim()) {
          const res = await placesLib.Place.searchByText({
            textQuery: fallbackQuery.trim(),
            fields,
            locationBias: {
              center: origin,
              radius: 3000,
            },
            maxResultCount: 10,
            language: 'tr',
            region: 'TR',
          });
          placesList = res.places ?? [];
        }

        return placesList
          .filter((p) => p.id !== excludePlaceId && p.location)
          .slice(0, 8)
          .map((p) => {
            const loc = p.location!;
            return {
              id: p.id || Math.random().toString(36).slice(2),
              displayName: p.displayName || 'Yakın İşletme',
              formattedAddress: p.formattedAddress || undefined,
              location: {
                lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
                lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
              },
              rating: typeof p.rating === 'number' ? p.rating : undefined,
              userRatingCount:
                typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
              websiteURI: p.websiteURI || undefined,
              googleMapsURI: p.googleMapsURI || undefined,
              primaryTypeDisplayName: p.primaryTypeDisplayName || undefined,
            };
          });
      } catch (err) {
        checkAndNotifyQuotaError(err);
        console.error('Nearby competitors search failed:', err);
        throw new Error('Çevredeki rakipler Google Maps üzerinden getirilemedi.');
      }
    },
    [placesLib]
  );

  return {
    isReady: Boolean(placesLib),
    suggestions,
    isLoading,
    error,
    retry,
    resetSession,
    fetchPlaceDetails,
    searchNearbyCompetitors,
  };
}
