import React, { useState } from 'react';
import { ExternalLink, Loader2, MapPin, RotateCw, Search, Star, X } from 'lucide-react';
import { usePlaceAutocomplete } from '../hooks/usePlaceAutocomplete';
import type { SelectedPlaceData } from '../types';

interface PlaceSearchBarProps {
  selectedPlace: SelectedPlaceData | null;
  onPlaceSelected: (place: SelectedPlaceData) => void;
  onClearPlace: () => void;
  placeholder?: string;
}

export const PlaceSearchBar: React.FC<PlaceSearchBarProps> = ({
  selectedPlace,
  onPlaceSelected,
  onClearPlace,
  placeholder = 'Google Maps üzerinde işletmenizi arayın (ör. işletme adı ve ilçe)...',
}) => {
  const [query, setQuery] = useState('');
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const { suggestions, isLoading, error, retry, fetchPlaceDetails } = usePlaceAutocomplete(query);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    setIsFetchingDetails(true);
    setDetailError(null);
    try {
      const place = await fetchPlaceDetails(suggestion);
      if (place) {
        onPlaceSelected(place);
        setQuery('');
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'İşletme bilgileri alınamadı.');
    } finally {
      setIsFetchingDetails(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <label htmlFor="gmp-place-search" className="sr-only">
          Google Maps işletme ara
        </label>
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="gmp-place-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDetailError(null);
            }}
            placeholder={placeholder}
            className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
          />
          {(isLoading || isFetchingDetails) && (
            <Loader2
              className="w-4 h-4 text-teal-700 animate-spin absolute right-3.5"
              aria-hidden="true"
            />
          )}
          {!isLoading && !isFetchingDetails && query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-3 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <ul
            role="listbox"
            aria-label="Google Maps işletme önerileri"
            className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100"
          >
            {suggestions.map((suggestion) => {
              const pred = suggestion.placePrediction;
              if (!pred) return null;
              return (
                <li key={pred.placeId || pred.text.text}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(suggestion)}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {pred.mainText?.text || pred.text.text}
                      </p>
                      {pred.secondaryText?.text && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {pred.secondaryText.text}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(error || detailError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg"
        >
          <span>{detailError || error}</span>
          {error && (
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1 font-semibold underline hover:text-amber-950 whitespace-nowrap cursor-pointer"
            >
              <RotateCw className="w-3 h-3" aria-hidden="true" />
              Tekrar Dene
            </button>
          )}
        </div>
      )}

      {selectedPlace && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900 truncate">
                {selectedPlace.displayName}
              </span>
              {selectedPlace.rating !== undefined && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {selectedPlace.rating.toFixed(1)}
                  {selectedPlace.userRatingCount !== undefined && (
                    <span className="text-slate-500 font-normal">
                      ({selectedPlace.userRatingCount} yorum)
                    </span>
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {selectedPlace.formattedAddress}
              {selectedPlace.primaryTypeDisplayName ? ` · ${selectedPlace.primaryTypeDisplayName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {selectedPlace.googleMapsURI && (
              <a
                href={selectedPlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
              >
                Google Maps&apos;te Aç
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={onClearPlace}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap cursor-pointer"
            >
              Değiştir
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
