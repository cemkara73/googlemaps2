import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  CheckSquare,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import { PlaceSearchBar } from './PlaceSearchBar';
import { usePlaceAutocomplete } from '../hooks/usePlaceAutocomplete';
import type {
  BusinessProfile,
  CompetitorAnalysisResult,
  NearbyCompetitor,
  SelectedPlaceData,
} from '../types';

interface CompetitorMapPanelProps {
  profile: BusinessProfile;
  businessMarkdown: string;
  selectedPlace: SelectedPlaceData | null;
  onPlaceSelected: (place: SelectedPlaceData) => void;
  onClearPlace: () => void;
  competitors: NearbyCompetitor[];
  onCompetitorsLoaded: (items: NearbyCompetitor[]) => void;
  analysisResult: CompetitorAnalysisResult | null;
  onAnalysisComplete: (result: CompetitorAnalysisResult) => void;
  onQueueGoogleTask: (title: string, notes: string) => void;
}

const DEFAULT_CENTER = { lat: 41.0082, lng: 28.9784 }; // İstanbul

interface MapViewportUpdaterProps {
  center: { lat: number; lng: number };
}

const MapViewportUpdater: React.FC<MapViewportUpdaterProps> = ({ center }) => {
  const map = useMap();
  const lat = center.lat;
  const lng = center.lng;

  useEffect(() => {
    if (map) {
      map.panTo({ lat, lng });
      map.setZoom(14);
    }
  }, [map, lat, lng]);

  return null;
};

interface CompetitorPinMarkerProps {
  competitor: NearbyCompetitor;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}

const CompetitorPinMarker: React.FC<CompetitorPinMarkerProps> = ({
  competitor,
  isSelected,
  onSelect,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={competitor.location}
        title={competitor.displayName}
        onClick={onSelect}
      >
        <Pin background="#334155" borderColor="#0f172a" glyphColor="#ffffff" />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="p-1 max-w-[220px] space-y-1">
            <p className="text-xs font-bold text-slate-900">{competitor.displayName}</p>
            {competitor.rating !== undefined && (
              <p className="text-[11px] text-slate-700 tabular-nums">
                Puan: {competitor.rating.toFixed(1)} ({competitor.userRatingCount ?? 0} yorum)
              </p>
            )}
            {competitor.formattedAddress && (
              <p className="text-[11px] text-slate-500">{competitor.formattedAddress}</p>
            )}
            {competitor.googleMapsURI && (
              <a
                href={competitor.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-[11px] font-semibold text-teal-700 underline pt-0.5"
              >
                Google Maps&apos;te İncele
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface BusinessPinMarkerProps {
  place: SelectedPlaceData;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const BusinessPinMarker: React.FC<BusinessPinMarkerProps> = ({
  place,
  isOpen,
  onOpen,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        onClick={onOpen}
        zIndex={100}
      >
        <Pin background="#0f766e" borderColor="#134e4a" glyphColor="#ffffff" scale={1.15} />
      </AdvancedMarker>
      {isOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="p-1 max-w-[230px] space-y-1">
            <p className="text-xs font-bold text-teal-900">{place.displayName} (Sizin İşletmeniz)</p>
            {place.rating !== undefined && (
              <p className="text-[11px] text-slate-700 tabular-nums">
                Puan: {place.rating.toFixed(1)} ({place.userRatingCount ?? 0} yorum)
              </p>
            )}
            <p className="text-[11px] text-slate-500">{place.formattedAddress}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const CompetitorMapPanel: React.FC<CompetitorMapPanelProps> = ({
  profile,
  businessMarkdown,
  selectedPlace,
  onPlaceSelected,
  onClearPlace,
  competitors,
  onCompetitorsLoaded,
  analysisResult,
  onAnalysisComplete,
  onQueueGoogleTask,
}) => {
  const { searchNearbyCompetitors } = usePlaceAutocomplete('');
  const [manualBusinessName, setManualBusinessName] = useState(profile.businessName || '');
  const [manualService, setManualService] = useState(profile.serviceSubject || '');
  const [manualArea, setManualArea] = useState(profile.serviceArea || profile.address || '');

  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [isSearchingCompetitors, setIsSearchingCompetitors] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mapCenter = selectedPlace?.location ?? DEFAULT_CENTER;

  const handleDiscoverNearby = async () => {
    if (!selectedPlace) {
      setErrorMsg('Yakındaki rakipleri haritada bulmak için önce Google Maps üzerinden işletmenizi seçin.');
      return;
    }
    setIsSearchingCompetitors(true);
    setErrorMsg(null);
    try {
      const found = await searchNearbyCompetitors(
        selectedPlace.location,
        selectedPlace.id,
        selectedPlace.primaryType,
        profile.serviceSubject || selectedPlace.primaryTypeDisplayName || selectedPlace.displayName
      );
      onCompetitorsLoaded(found);
      if (found.length === 0) {
        setErrorMsg('2.5 km çevrede aynı birincil kategoride başka işletme bulunamadı; doğrudan Rakip Analizi Raporu oluşturabilirsiniz.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Yakındaki rakipler alınamadı.');
    } finally {
      setIsSearchingCompetitors(false);
    }
  };

  const handleRunCompetitorAnalysis = async () => {
    const targetName = selectedPlace?.displayName || manualBusinessName.trim() || profile.businessName.trim();
    if (!targetName) {
      setErrorMsg('Lütfen yukarıdan Google Maps işletmenizi seçin veya işletme adını girin.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/analyze/competitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: targetName,
          address: selectedPlace?.formattedAddress || profile.address || undefined,
          serviceSubject:
            manualService.trim() ||
            profile.serviceSubject ||
            selectedPlace?.primaryTypeDisplayName ||
            undefined,
          serviceArea: manualArea.trim() || profile.serviceArea || undefined,
          rating: selectedPlace?.rating,
          userRatingCount: selectedPlace?.userRatingCount,
          latitude: selectedPlace?.location.lat,
          longitude: selectedPlace?.location.lng,
          businessMarkdown: businessMarkdown.trim() || undefined,
          nearbyCompetitors: competitors.map((c) => ({
            displayName: c.displayName,
            formattedAddress: c.formattedAddress,
            rating: c.rating,
            userRatingCount: c.userRatingCount,
            primaryTypeDisplayName: c.primaryTypeDisplayName,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Rakip analizi raporu oluşturulamadı.');
      }
      onAnalysisComplete(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rakip analizi sırasında hata oluştu.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Google Maps Rakip Analizi ve Konum Stratejisi
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            İşletmenizin Google Maps konumunu ve çevredeki gerçek rakiplerinizi harita üzerinde inceleyin; canlı harita verilerine dayalı rakip analizi ve öne geçme stratejisi raporu oluşturun.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunCompetitorAnalysis()}
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Rakip Raporu Hazırlanıyor...
            </>
          ) : (
            <>
              <Compass className="w-4 h-4" aria-hidden="true" />
              Rakip Analizi Raporu Oluştur
            </>
          )}
        </button>
      </div>

      {/* İşletme Seçimi + Çevre Rakipler */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Google Maps Üzerinde İşletmenizi Seçin
            </p>
            <PlaceSearchBar
              selectedPlace={selectedPlace}
              onPlaceSelected={(place) => {
                onPlaceSelected(place);
                setManualBusinessName(place.displayName);
                setActiveMarkerId('business');
              }}
              onClearPlace={() => {
                onClearPlace();
                onCompetitorsLoaded([]);
              }}
            />
          </div>

          <div className="lg:pt-6 shrink-0">
            <button
              type="button"
              onClick={() => void handleDiscoverNearby()}
              disabled={!selectedPlace || isSearchingCompetitors}
              className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isSearchingCompetitors ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Rakipler Taranıyor...
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  Çevredeki Rakipleri Bul
                </>
              )}
            </button>
          </div>
        </div>

        {!selectedPlace && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label htmlFor="comp-name" className="block text-xs font-semibold text-slate-700 mb-1">
                İşletme Adı (Harita seçmeden analiz için)
              </label>
              <input
                id="comp-name"
                type="text"
                value={manualBusinessName}
                onChange={(e) => setManualBusinessName(e.target.value)}
                placeholder={profile.businessName || 'İşletme adınız'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>
            <div>
              <label htmlFor="comp-subject" className="block text-xs font-semibold text-slate-700 mb-1">
                Sektör / Hizmet Konusu
              </label>
              <input
                id="comp-subject"
                type="text"
                value={manualService}
                onChange={(e) => setManualService(e.target.value)}
                placeholder={profile.serviceSubject || 'Örn. Diş Kliniği, Kafe'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>
            <div>
              <label htmlFor="comp-area" className="block text-xs font-semibold text-slate-700 mb-1">
                İlçe / Şehir
              </label>
              <input
                id="comp-area"
                type="text"
                value={manualArea}
                onChange={(e) => setManualArea(e.target.value)}
                placeholder={profile.serviceArea || 'Örn. Kadıköy, İstanbul'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="px-4 py-3 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg">
            {errorMsg}
          </div>
        )}

        {/* Harita + Rakip Listesi */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 h-[380px]">
            {mapsApiKey ? (
              <GoogleMap
                defaultCenter={DEFAULT_CENTER}
                defaultZoom={12}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                {selectedPlace && <MapViewportUpdater center={mapCenter} />}
                {selectedPlace && (
                  <BusinessPinMarker
                    place={selectedPlace}
                    isOpen={activeMarkerId === 'business'}
                    onOpen={() => setActiveMarkerId('business')}
                    onClose={() => setActiveMarkerId(null)}
                  />
                )}
                {competitors.map((comp) => (
                  <CompetitorPinMarker
                    key={comp.id}
                    competitor={comp}
                    isSelected={activeMarkerId === comp.id}
                    onSelect={() => setActiveMarkerId(comp.id)}
                    onClose={() => setActiveMarkerId(null)}
                  />
                ))}
              </GoogleMap>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-600">
                <MapPin className="w-6 h-6 text-slate-400 mb-2" aria-hidden="true" />
                Harita görünümü için Google Maps API anahtarı bekleniyor.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                Çevredeki Rakipler ({competitors.length})
              </h3>
              <span className="text-[11px] text-slate-500">Google Places (New)</span>
            </div>

            {competitors.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 leading-relaxed my-auto text-center">
                İşletmenizi seçtikten sonra &quot;Çevredeki Rakipleri Bul&quot; butonuna tıklayın; aynı kategorideki gerçek rakipler puan ve yorum sayılarıyla burada listelenir.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-y-auto max-h-[330px]">
                {competitors.map((comp) => (
                  <li key={comp.id}>
                    <button
                      type="button"
                      onClick={() => setActiveMarkerId(comp.id)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                        activeMarkerId === comp.id ? 'bg-teal-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {comp.displayName}
                        </span>
                        {comp.rating !== undefined && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                            {comp.rating.toFixed(1)}
                            <span className="text-slate-400 font-normal">
                              ({comp.userRatingCount ?? 0})
                            </span>
                          </span>
                        )}
                      </div>
                      {comp.formattedAddress && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {comp.formattedAddress}
                        </p>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Gemini Google Maps Grounding Raporu */}
      {isAnalyzing && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3" aria-busy="true">
          <p className="text-sm font-semibold text-slate-800">
            Google Maps verileri analiz ediliyor ve rekabet stratejisi hazırlanıyor...
          </p>
          <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
        </section>
      )}

      {analysisResult && !isAnalyzing && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Rakip Analizi ve Öne Geçme Raporu
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {new Date(analysisResult.generatedAt).toLocaleString('tr-TR')}
              </span>
            </div>

            <div className="report-prose">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {analysisResult.reportMarkdown}
              </ReactMarkdown>
            </div>

            {analysisResult.places.length > 0 && (
              <div className="pt-5 border-t border-slate-200 space-y-3">
                <h3 className="text-xs font-bold text-slate-900">
                  Google Maps Kaynak ve İşletme Bağlantıları
                </h3>
                <ul className="space-y-2">
                  {analysisResult.places.map((p) => (
                    <li key={p.url} className="text-xs">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2"
                      >
                        {p.name || p.url}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      {p.reviewSnippets && p.reviewSnippets.length > 0 && (
                        <p className="text-[11px] text-slate-500 mt-0.5 pl-2">
                          {p.reviewSnippets[0]?.text}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Öncelikli Aksiyonlar ({analysisResult.actionItems.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rakiplerin önüne geçmek için önerilen maddeleri doğrudan Google Tasks&apos;a aktarın.
              </p>
            </div>

            {analysisResult.actionItems.length === 0 ? (
              <p className="text-xs text-slate-500">
                Rapordaki önerileri manuel olarak görev listenize ekleyebilirsiniz.
              </p>
            ) : (
              <ul className="space-y-3">
                {analysisResult.actionItems.map((item, index) => (
                  <li
                    key={`${index}-${item.slice(0, 24)}`}
                    className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-2"
                  >
                    <p className="text-xs text-slate-800 leading-relaxed">{item}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onQueueGoogleTask(
                          item,
                          `HaritaYanıt Rakip Analizi Raporu (${selectedPlace?.displayName || profile.businessName || 'İşletme'})`
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Google Tasks&apos;a Ekle
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
