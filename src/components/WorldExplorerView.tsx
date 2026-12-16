import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bus,
  Calendar,
  CheckSquare,
  Clock,
  Compass,
  ExternalLink,
  Hotel,
  Landmark,
  MapPin,
  Plane,
  Shirt,
  Square,
  Star,
  Sun,
  Train,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions.ts';
import {
  createTravelMate,
  deleteTravelMate,
  fetchDestinationInfo,
  fetchTravelMates,
} from '../lib/api.ts';
import {
  buildOutfitRecommendation,
  type OutfitOccasion,
  type OutfitStyleFit,
} from '../lib/outfitPlanner.ts';
import { buildTravelTimingGuide } from '../lib/travelTiming.ts';
import type {
  CurrencyCode,
  DestinationInfo,
  SearchQuery,
  TravelMatePost,
  UserPublic,
} from '../types/travel.ts';

interface WorldExplorerViewProps {
  user: UserPublic | null;
  currency: CurrencyCode;
  onRequireAuth: () => void;
  onSearchDestination: (query: SearchQuery) => void;
}

interface FamousPlaceItem {
  id: string;
  name: string;
  address: string;
  category: string;
  rating: number | null;
  ratingCount: number | null;
  lat: number;
  lng: number;
  googleMapsUri: string;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '') as string;

const TRAVEL_STYLES = [
  'City & Food Explorer',
  'Solo Backpacker',
  'Photography & Heritage',
  'Resort & Relaxation',
  'Remote Work & Cafes',
  'Adventure & Nature',
];

function isSafeHttpsUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

const MapViewportController: React.FC<{
  targetCenter: { lat: number; lng: number } | null;
  targetViewport: google.maps.LatLngBounds | null;
}> = ({ targetCenter, targetViewport }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (targetViewport) {
      map.fitBounds(targetViewport);
    } else if (targetCenter) {
      map.panTo(targetCenter);
      if ((map.getZoom() || 3) < 10) {
        map.setZoom(11);
      }
    }
  }, [map, targetCenter, targetViewport]);

  return null;
};

const MateMapMarker: React.FC<{
  mate: TravelMatePost;
  isSelected: boolean;
  onSelect: (mate: TravelMatePost) => void;
}> = ({ mate, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: mate.lat, lng: mate.lng }}
        onClick={() => onSelect(mate)}
        title={`${mate.hostName} in ${mate.destination}`}
      >
        <Pin
          background="#FCE7F1"
          borderColor="#BE185D"
          glyphColor="#9D174D"
          scale={isSelected ? 1.2 : 0.95}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => onSelect(mate)}
        >
          <div className="p-1 text-xs text-[#3D0824] space-y-1">
            <p className="font-semibold text-[#9D174D]">{mate.destination}</p>
            <p className="font-medium">
              Host: {mate.hostName} · {mate.spotsOpen} spot(s) open
            </p>
            <p className="text-[#7A3B5B]">
              {mate.startDate} to {mate.endDate}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const FamousPlaceMapMarker: React.FC<{
  place: FamousPlaceItem;
  isSelected: boolean;
  onSelect: (place: FamousPlaceItem) => void;
}> = ({ place, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        onClick={() => onSelect(place)}
        title={place.name}
      >
        <Pin
          background="#9D174D"
          borderColor="#3D0824"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.2 : 0.9}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => onSelect(place)}
        >
          <div className="p-1 text-xs text-[#3D0824] space-y-1">
            <p className="font-semibold text-[#9D174D]">{place.name}</p>
            {place.category && (
              <p className="text-[#7A3B5B]">{place.category}</p>
            )}
            {place.rating !== null && (
              <p className="font-medium tabular-nums">
                ★ {place.rating.toFixed(1)}
                {place.ratingCount ? ` (${place.ratingCount.toLocaleString()} reviews)` : ''}
              </p>
            )}
            {place.address && <p className="text-[#7A3B5B]">{place.address}</p>}
            {place.googleMapsUri && (
              <a
                href={place.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-[#BE185D] underline pt-0.5"
              >
                Open in Google Maps
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const DestinationSearchBar: React.FC<{
  onPlaceChosen: (place: google.maps.places.Place) => void;
}> = ({ onPlaceChosen }) => {
  const [inputValue, setInputValue] = useState('');
  const [openDropdown, setOpenDropdown] = useState(false);
  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(inputValue, 'en', 'US');

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      try {
        await place.fetchFields({
          fields: [
            'displayName',
            'formattedAddress',
            'location',
            'viewport',
            'utcOffsetMinutes',
          ],
        });
        setInputValue(place.displayName || place.formattedAddress || '');
        setOpenDropdown(false);
        resetSession();
        onPlaceChosen(place);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place detail fetch failed:', err);
      }
    },
    [onPlaceChosen, resetSession]
  );

  return (
    <div className="relative w-full">
      <div className="relative">
        <Compass className="w-4 h-4 text-[#BE185D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={inputValue}
          onFocus={() => setOpenDropdown(true)}
          onChange={(e) => {
            setInputValue(e.target.value);
            setOpenDropdown(true);
          }}
          placeholder="Search any city, island, or landmark worldwide..."
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between bg-[#FCE7F1] border border-[#DB2777] rounded-lg px-3 py-2 text-xs text-[#831843]"
        >
          <span>Unable to fetch place suggestions right now.</span>
          <button
            type="button"
            onClick={retry}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {openDropdown && (suggestions.length > 0 || isLoading) && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#F5C6DB] rounded-xl shadow-lg z-30 max-h-64 overflow-y-auto">
          {isLoading && suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#7A3B5B]">
              Searching worldwide destinations...
            </div>
          ) : (
            <ul className="divide-y divide-[#FCE7F1]">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(suggestion)}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#3D0824] hover:bg-[#FCE7F1]/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[#DB2777] shrink-0 mt-0.5" />
                      <span>{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

function formatLiveClock(info: DestinationInfo, nowMs: number): {
  timeString: string;
  dateString: string;
  offsetLabel: string;
} {
  const totalOffsetSeconds = info.rawOffsetSeconds + info.dstOffsetSeconds;
  const sign = totalOffsetSeconds >= 0 ? '+' : '-';
  const absSec = Math.abs(totalOffsetSeconds);
  const hrs = Math.floor(absSec / 3600);
  const mins = Math.floor((absSec % 3600) / 60);
  const offsetLabel = `UTC${sign}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  if (info.timeSource === 'google-timezone' && info.timeZoneId) {
    try {
      const now = new Date(nowMs);
      const timeString = new Intl.DateTimeFormat('en-US', {
        timeZone: info.timeZoneId,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(now);
      const dateString = new Intl.DateTimeFormat('en-US', {
        timeZone: info.timeZoneId,
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(now);
      return { timeString, dateString, offsetLabel };
    } catch {
      // Fall through to offset math
    }
  }

  const shifted = new Date(nowMs + totalOffsetSeconds * 1000);
  const hh = shifted.getUTCHours();
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const timeString = `${String(h12).padStart(2, '0')}:${mm}:${ss} ${ampm}`;
  const dateString = shifted.toUTCString().slice(0, 11);
  return { timeString, dateString, offsetLabel };
}

const WorldExplorerWorkspace: React.FC<WorldExplorerViewProps> = ({
  user,
  currency,
  onRequireAuth,
  onSearchDestination,
}) => {
  const placesLib = useMapsLibrary('places');
  const lastPlacesKeyRef = useRef<string | null>(null);

  const [selectedInfo, setSelectedInfo] = useState<DestinationInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [infoError, setInfoError] = useState('');

  const [famousPlaces, setFamousPlaces] = useState<FamousPlaceItem[]>([]);
  const [famousLoading, setFamousLoading] = useState(false);
  const [famousError, setFamousError] = useState('');
  const [selectedFamousPlace, setSelectedFamousPlace] =
    useState<FamousPlaceItem | null>(null);

  const [panTarget, setPanTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [panViewport, setPanViewport] = useState<google.maps.LatLngBounds | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeToolTab, setActiveToolTab] = useState<
    'places' | 'budget' | 'outfits' | 'mates'
  >('places');

  // Travel Mate state
  const [travelMates, setTravelMates] = useState<TravelMatePost[]>([]);
  const [matesLoading, setMatesLoading] = useState(true);
  const [selectedMate, setSelectedMate] = useState<TravelMatePost | null>(null);
  const [mateFormOpen, setMateFormOpen] = useState(false);
  const [mateDestination, setMateDestination] = useState('');
  const [mateStartDate, setMateStartDate] = useState('2027-02-14');
  const [mateEndDate, setMateEndDate] = useState('2027-02-19');
  const [mateStyle, setMateStyle] = useState(TRAVEL_STYLES[0]);
  const [mateSpots, setMateSpots] = useState(2);
  const [mateBio, setMateBio] = useState('');
  const [mateContact, setMateContact] = useState('');
  const [mateError, setMateError] = useState('');
  const [mateSubmitting, setMateSubmitting] = useState(false);

  // Outfit Selector state
  const [occasion, setOccasion] = useState<OutfitOccasion>('sightseeing');
  const [styleFit, setStyleFit] = useState<OutfitStyleFit>('unisex');
  const [tempOverrideC, setTempOverrideC] = useState<number | null>(null);
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');
  const [packedMap, setPackedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('travelgo_rose_packed_items');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadTravelMates = useCallback(async (lat?: number, lng?: number) => {
    setMatesLoading(true);
    try {
      const data = await fetchTravelMates(
        typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : undefined
      );
      setTravelMates(data.travelMates);
    } catch {
      setTravelMates([]);
    } finally {
      setMatesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTravelMates();
  }, [loadTravelMates]);

  // Fetch famous places via modern Places API (New) whenever destination lat/lng updates
  const selectedLat = selectedInfo?.lat;
  const selectedLng = selectedInfo?.lng;
  const selectedName = selectedInfo?.name;

  useEffect(() => {
    if (
      !placesLib ||
      typeof selectedLat !== 'number' ||
      typeof selectedLng !== 'number'
    ) {
      return;
    }

    const reqKey = `${selectedLat},${selectedLng}`;
    if (lastPlacesKeyRef.current === reqKey) return;
    lastPlacesKeyRef.current = reqKey;

    let cancelled = false;
    setFamousLoading(true);
    setFamousError('');
    setSelectedFamousPlace(null);

    const fields = [
      'id',
      'displayName',
      'location',
      'formattedAddress',
      'rating',
      'userRatingCount',
      'primaryTypeDisplayName',
      'googleMapsURI',
    ];

    const mapPlaces = (places: google.maps.places.Place[]): FamousPlaceItem[] =>
      places
        .filter((p) => p.location && p.displayName)
        .map((p, idx) => {
          const loc = p.location!;
          const pLat =
            typeof loc.lat === 'function'
              ? loc.lat()
              : (loc as unknown as { lat: number }).lat;
          const pLng =
            typeof loc.lng === 'function'
              ? loc.lng()
              : (loc as unknown as { lng: number }).lng;
          return {
            id: p.id || `fp_${idx}`,
            name: p.displayName || 'Attraction',
            address: p.formattedAddress || '',
            category: p.primaryTypeDisplayName || 'Landmark',
            rating: typeof p.rating === 'number' ? p.rating : null,
            ratingCount:
              typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            lat: pLat,
            lng: pLng,
            googleMapsUri: isSafeHttpsUrl(p.googleMapsURI),
          };
        });

    const loadPlaces = async () => {
      try {
        const nearbyRes = await placesLib.Place.searchNearby({
          fields,
          locationRestriction: {
            center: { lat: selectedLat, lng: selectedLng },
            radius: 25000,
          },
          includedPrimaryTypes: [
            'tourist_attraction',
            'museum',
            'historical_landmark',
            'park',
          ],
          maxResultCount: 6,
          rankPreference: placesLib.SearchNearbyRankPreference.POPULARITY,
        });

        if (cancelled) return;
        let items = mapPlaces(nearbyRes.places || []);

        if (items.length === 0 && selectedName) {
          const textRes = await placesLib.Place.searchByText({
            textQuery: `famous tourist attractions in ${selectedName}`,
            fields,
            locationBias: {
              center: { lat: selectedLat, lng: selectedLng },
              radius: 40000,
            },
            maxResultCount: 6,
          });
          if (cancelled) return;
          items = mapPlaces(textRes.places || []);
        }

        setFamousPlaces(items);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setFamousPlaces([]);
        setFamousError('Unable to load nearby famous attractions for this area.');
      } finally {
        if (!cancelled) {
          setFamousLoading(false);
        }
      }
    };

    void loadPlaces();

    return () => {
      cancelled = true;
    };
  }, [placesLib, selectedLat, selectedLng, selectedName]);

  const inspectLocation = useCallback(
    async (params: {
      lat: number;
      lng: number;
      name?: string;
      address?: string;
      utcOffsetMinutes?: number;
      viewport?: google.maps.LatLngBounds | null;
    }) => {
      setLoadingInfo(true);
      setInfoError('');
      setPanTarget({ lat: params.lat, lng: params.lng });
      setPanViewport(params.viewport || null);
      setTempOverrideC(null);

      try {
        const info = await fetchDestinationInfo({
          lat: params.lat,
          lng: params.lng,
          name: params.name,
          address: params.address,
          utcOffsetMinutes: params.utcOffsetMinutes,
        });
        setSelectedInfo(info);
        setMateDestination(info.name);
        void loadTravelMates(info.lat, info.lng);
      } catch (err) {
        setInfoError(
          err instanceof Error
            ? err.message
            : 'Unable to load destination time and weather details.'
        );
      } finally {
        setLoadingInfo(false);
      }
    },
    [loadTravelMates]
  );

  const handlePlaceChosen = useCallback(
    (place: google.maps.places.Place) => {
      const loc = place.location;
      if (!loc) return;
      const lat =
        typeof loc.lat === 'function'
          ? loc.lat()
          : (loc as unknown as { lat: number }).lat;
      const lng =
        typeof loc.lng === 'function'
          ? loc.lng()
          : (loc as unknown as { lng: number }).lng;
      void inspectLocation({
        lat,
        lng,
        name: place.displayName || undefined,
        address: place.formattedAddress || undefined,
        utcOffsetMinutes:
          typeof place.utcOffsetMinutes === 'number'
            ? place.utcOffsetMinutes
            : undefined,
        viewport: place.viewport || null,
      });
    },
    [inspectLocation]
  );

  const handleMapClick = useCallback(
    (ev: { detail: { latLng?: google.maps.LatLngLiteral | null } }) => {
      const latLng = ev.detail?.latLng;
      if (!latLng) return;
      void inspectLocation({ lat: latLng.lat, lng: latLng.lng });
    },
    [inspectLocation]
  );

  const handleTogglePacked = (itemId: string) => {
    const scope = selectedInfo?.name || 'world';
    const key = `${scope}::${occasion}::${itemId}`;
    setPackedMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('travelgo_rose_packed_items', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleCreateMate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!selectedInfo) {
      setMateError('Click on the map or search a city first to pin your destination.');
      return;
    }

    setMateSubmitting(true);
    setMateError('');
    try {
      const { travelMate } = await createTravelMate({
        destination: mateDestination.trim() || selectedInfo.name,
        country: selectedInfo.country,
        lat: selectedInfo.lat,
        lng: selectedInfo.lng,
        startDate: mateStartDate,
        endDate: mateEndDate,
        travelStyle: mateStyle,
        spotsOpen: mateSpots,
        bio: mateBio,
        contactNote: mateContact,
      });
      setTravelMates((prev) => [travelMate, ...prev]);
      setMateBio('');
      setMateContact('');
      setMateFormOpen(false);
    } catch (err) {
      setMateError(
        err instanceof Error ? err.message : 'Unable to post Travel Mate listing.'
      );
    } finally {
      setMateSubmitting(false);
    }
  };

  const handleDeleteMate = async (mateId: string) => {
    try {
      await deleteTravelMate(mateId);
      setTravelMates((prev) => prev.filter((m) => m.mateId !== mateId));
      if (selectedMate?.mateId === mateId) setSelectedMate(null);
    } catch {
      // Ignore transient delete errors
    }
  };

  const effectiveTempC =
    tempOverrideC !== null ? tempOverrideC : (selectedInfo?.temperatureC ?? 22);

  const displayTemp =
    tempUnit === 'F'
      ? `${Math.round((effectiveTempC * 9) / 5 + 32)}°F`
      : `${effectiveTempC}°C`;

  const outfitPlan = useMemo(
    () =>
      buildOutfitRecommendation({
        destinationName: selectedInfo?.name || 'Your Destination',
        temperatureC: effectiveTempC,
        weatherType: selectedInfo?.weatherType || 'CLEAR',
        occasion,
        styleFit,
      }),
    [selectedInfo?.name, selectedInfo?.weatherType, effectiveTempC, occasion, styleFit]
  );

  const liveClock = useMemo(() => {
    if (!selectedInfo) return null;
    return formatLiveClock(selectedInfo, nowMs);
  }, [selectedInfo, nowMs]);

  const timingGuide = useMemo(
    () =>
      buildTravelTimingGuide({
        destinationName: selectedInfo?.name || 'Your Destination',
        lat: selectedInfo?.lat ?? 26.9124,
        currency,
      }),
    [selectedInfo?.name, selectedInfo?.lat, currency]
  );

  const cleanCityParam = selectedInfo
    ? selectedInfo.name.split(',')[0].trim()
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Columns: Search Bar + Interactive Google Map + Live Destination Time + Quick Book */}
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-4 space-y-4">
          <DestinationSearchBar onPlaceChosen={handlePlaceChosen} />

          {/* Explicit CSS height to prevent CF2 collapse */}
          <div className="w-full h-[420px] sm:h-[480px] rounded-xl overflow-hidden border border-[#F5C6DB] relative bg-[#FCE7F1]">
            <GoogleMap
              defaultCenter={{ lat: 20.5937, lng: 78.9629 }}
              defaultZoom={3}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={handleMapClick}
            >
              <MapViewportController
                targetCenter={panTarget}
                targetViewport={panViewport}
              />

              {selectedInfo && (
                <AdvancedMarker
                  position={{ lat: selectedInfo.lat, lng: selectedInfo.lng }}
                  title={selectedInfo.name}
                >
                  <Pin
                    background="#DB2777"
                    borderColor="#831843"
                    glyphColor="#FFFFFF"
                    scale={1.25}
                  />
                </AdvancedMarker>
              )}

              {famousPlaces.map((fp) => (
                <FamousPlaceMapMarker
                  key={fp.id}
                  place={fp}
                  isSelected={selectedFamousPlace?.id === fp.id}
                  onSelect={(item) =>
                    setSelectedFamousPlace((prev) =>
                      prev?.id === item.id ? null : item
                    )
                  }
                />
              ))}

              {travelMates.map((mate) => (
                <MateMapMarker
                  key={mate.mateId}
                  mate={mate}
                  isSelected={selectedMate?.mateId === mate.mateId}
                  onSelect={(m) => {
                    setSelectedMate((prev) =>
                      prev?.mateId === m.mateId ? null : m
                    );
                    void inspectLocation({
                      lat: m.lat,
                      lng: m.lng,
                      name: m.destination,
                    });
                  }}
                />
              ))}
            </GoogleMap>
          </div>

          <p className="text-xs text-[#7A3B5B]">
            Click anywhere on the map or search any city above to drop a pin, sync its live
            local time, highlight famous places to visit, find Travel Mates, and pick outfits.
          </p>
        </div>

        {/* Destination Clock, Weather & Direct Mode Booking Shortcuts */}
        {infoError && (
          <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-4 text-xs text-[#831843]">
            {infoError}
          </div>
        )}

        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-5">
          {loadingInfo ? (
            <div className="h-28 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
          ) : selectedInfo && liveClock ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
                <div className="sm:col-span-2 space-y-1.5">
                  <p className="text-xs font-medium text-[#9D174D]">
                    {selectedInfo.country || 'Selected Location'} ·{' '}
                    {selectedInfo.lat.toFixed(3)}°, {selectedInfo.lng.toFixed(3)}°
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
                    {selectedInfo.name}
                  </h2>
                  <p className="text-xs text-[#7A3B5B]">
                    {selectedInfo.formattedAddress}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-[#7A3B5B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-[#BE185D]" />
                      {selectedInfo.weatherLabel} · {displayTemp} (Feels{' '}
                      {tempUnit === 'F'
                        ? `${Math.round((selectedInfo.feelsLikeC * 9) / 5 + 32)}°F`
                        : `${selectedInfo.feelsLikeC}°C`}
                      )
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Humidity {selectedInfo.humidityPercent}%</span>
                    <span aria-hidden="true">·</span>
                    <span>Wind {selectedInfo.windKmh} km/h</span>
                  </div>
                </div>

                <div className="bg-[#FCE7F1]/80 border border-[#F5C6DB] rounded-xl p-4 text-left sm:text-right space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9D174D]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Destination Time</span>
                  </div>
                  <p className="font-mono text-2xl font-semibold text-[#3D0824] tabular-nums">
                    {liveClock.timeString}
                  </p>
                  <p className="text-xs text-[#7A3B5B]">
                    {liveClock.dateString} · {liveClock.offsetLabel}
                  </p>
                  <p className="text-[11px] text-[#9D174D]">
                    {selectedInfo.timeZoneName}
                  </p>
                </div>
              </div>

              {/* 1-Click Travel Mode Shortcuts (Buses, Trains, Flights, Hotels) */}
              <div className="pt-4 border-t border-[#FCE7F1] flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#7A3B5B] mr-1">
                  Book travel to {cleanCityParam}:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSearchDestination({
                      category: 'bus',
                      destination: cleanCityParam,
                      date: mateStartDate,
                      guests: 1,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer"
                >
                  <Bus className="w-3.5 h-3.5" />
                  <span>Buses</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSearchDestination({
                      category: 'train',
                      destination: cleanCityParam,
                      date: mateStartDate,
                      guests: 1,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-[#3D0824] text-xs font-semibold cursor-pointer"
                >
                  <Train className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>Trains</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSearchDestination({
                      category: 'flight',
                      destination: cleanCityParam,
                      date: mateStartDate,
                      guests: 1,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-[#3D0824] text-xs font-semibold cursor-pointer"
                >
                  <Plane className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>Flights</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSearchDestination({
                      category: 'hotel',
                      location: cleanCityParam,
                      checkIn: mateStartDate,
                      checkOut: mateEndDate,
                      guests: 1,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-[#3D0824] text-xs font-semibold cursor-pointer"
                >
                  <Hotel className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>Hotels</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSearchDestination({
                      category: 'bus',
                      destination: cleanCityParam,
                      date: mateStartDate,
                      guests: 1,
                      budgetOnly: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7FA] hover:bg-[#FCE7F1] border border-[#DB2777] text-[#9D174D] text-xs font-semibold cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>Low-Budget Deals</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#3D0824]">
                No Destination Pinned Yet
              </h2>
              <p className="text-sm text-[#7A3B5B]">
                Search a city in the bar above or click anywhere on the Google Map to view live
                local time, famous places to visit, best travel times &amp; low-budget plans,
                Travel Mates, and outfit recommendations.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right 5 Columns: Famous Places + Budget & Best Time + Outfit Selector + Travel Mates */}
      <div className="lg:col-span-5 bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#FCE7F1] rounded-xl">
          <button
            type="button"
            onClick={() => setActiveToolTab('places')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeToolTab === 'places'
                ? 'bg-[#DB2777] text-white'
                : 'text-[#7A3B5B] hover:text-[#3D0824]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span>Famous ({famousPlaces.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveToolTab('budget')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeToolTab === 'budget'
                ? 'bg-[#DB2777] text-white'
                : 'text-[#7A3B5B] hover:text-[#3D0824]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span>Budget &amp; Time</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveToolTab('outfits')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeToolTab === 'outfits'
                ? 'bg-[#DB2777] text-white'
                : 'text-[#7A3B5B] hover:text-[#3D0824]'
            }`}
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span>Outfits</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveToolTab('mates')}
            className={`py-2 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeToolTab === 'mates'
                ? 'bg-[#DB2777] text-white'
                : 'text-[#7A3B5B] hover:text-[#3D0824]'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Mates ({travelMates.length})</span>
          </button>
        </div>

        {activeToolTab === 'places' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                Famous Places to Visit
              </h3>
              <p className="text-xs text-[#7A3B5B]">
                {selectedInfo
                  ? `Top landmarks, museums, and attractions near ${selectedInfo.name}. Click any card to inspect it on the map.`
                  : 'Search or click any destination on the map to reveal top attractions nearby.'}
              </p>
            </div>

            {famousError && (
              <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs text-[#831843]">
                {famousError}
              </div>
            )}

            {famousLoading ? (
              <div className="space-y-3">
                <div className="h-20 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
                <div className="h-20 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
                <div className="h-20 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
              </div>
            ) : famousPlaces.length === 0 ? (
              <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-6 text-center space-y-2">
                <Landmark className="w-6 h-6 text-[#BE185D] mx-auto" />
                <p className="text-sm font-semibold text-[#3D0824]">
                  {selectedInfo
                    ? 'No major tourist landmarks returned in this radius'
                    : 'Pick a city to discover famous sights'}
                </p>
                <p className="text-xs text-[#7A3B5B]">
                  Try searching any city or landmark (like Jaipur, Paris, Tokyo, or New York)
                  in the search box above.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {famousPlaces.map((fp) => {
                  const active = selectedFamousPlace?.id === fp.id;
                  return (
                    <div
                      key={fp.id}
                      className={`rounded-xl border p-4 space-y-2 transition-colors ${
                        active
                          ? 'bg-[#FCE7F1]/80 border-[#DB2777]'
                          : 'bg-[#FFF7FA] border-[#F5C6DB] hover:border-[#DB2777]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFamousPlace(fp);
                            setPanTarget({ lat: fp.lat, lng: fp.lng });
                            setPanViewport(null);
                          }}
                          className="text-left cursor-pointer space-y-0.5 flex-1"
                        >
                          <p className="text-[11px] font-semibold text-[#9D174D]">
                            {fp.category}
                          </p>
                          <h4 className="text-sm font-semibold text-[#3D0824]">
                            {fp.name}
                          </h4>
                        </button>
                        {fp.rating !== null && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3D0824] tabular-nums shrink-0">
                            <Star className="w-3.5 h-3.5 text-[#DB2777] fill-[#DB2777]" />
                            {fp.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      {fp.address && (
                        <p className="text-xs text-[#7A3B5B]">{fp.address}</p>
                      )}
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFamousPlace(fp);
                            setPanTarget({ lat: fp.lat, lng: fp.lng });
                            setPanViewport(null);
                          }}
                          className="font-semibold text-[#BE185D] hover:underline cursor-pointer"
                        >
                          Focus on Map
                        </button>
                        {fp.googleMapsUri && (
                          <a
                            href={fp.googleMapsUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#7A3B5B] hover:text-[#3D0824]"
                          >
                            <span>Google Maps</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeToolTab === 'budget' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#9D174D]">
                {timingGuide.climateZone} · Low-Budget &amp; Timing Planner
              </p>
              <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                Best Time &amp; Low-Budget Guide for {timingGuide.destinationLabel}
              </h3>
            </div>

            <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#3D0824]">Best Months to Visit</p>
                  <p className="text-[#7A3B5B]">{timingGuide.bestMonths}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Wallet className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#3D0824]">Cheapest Months (Low-Budget Window)</p>
                  <p className="text-[#7A3B5B]">{timingGuide.cheapestMonths}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#3D0824]">Best Time of Day to Travel &amp; Sightsee</p>
                  <p className="text-[#7A3B5B]">
                    <span className="font-medium text-[#9D174D]">Landmarks:</span>{' '}
                    {timingGuide.bestTimeOfDaySightseeing}
                  </p>
                  <p className="text-[#7A3B5B]">
                    <span className="font-medium text-[#9D174D]">Transit:</span>{' '}
                    {timingGuide.bestTimeOfDayTransit}
                  </p>
                  <p className="text-[#7A3B5B]">
                    <span className="font-medium text-[#9D174D]">Days:</span>{' '}
                    {timingGuide.bestDayWindow}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#9D174D] pt-2 border-t border-[#F5C6DB]">
                Season note: {timingGuide.avoidNote}
              </p>
            </div>

            <div className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#3D0824]">
                  Estimated Low-Budget Daily Cost ({currency})
                </p>
                <span className="text-sm font-semibold text-[#BE185D] tabular-nums">
                  {timingGuide.dailyBudgetFormatted.total} / day
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-white border border-[#F5C6DB] rounded-lg p-2">
                  <p className="text-[11px] text-[#7A3B5B]">Budget Stay</p>
                  <p className="font-semibold text-[#3D0824] tabular-nums">
                    {timingGuide.dailyBudgetFormatted.stay}
                  </p>
                </div>
                <div className="bg-white border border-[#F5C6DB] rounded-lg p-2">
                  <p className="text-[11px] text-[#7A3B5B]">Food &amp; Bus</p>
                  <p className="font-semibold text-[#3D0824] tabular-nums">
                    {timingGuide.dailyBudgetFormatted.foodAndLocalTransit}
                  </p>
                </div>
                <div className="bg-white border border-[#F5C6DB] rounded-lg p-2">
                  <p className="text-[11px] text-[#7A3B5B]">Sights</p>
                  <p className="font-semibold text-[#3D0824] tabular-nums">
                    {timingGuide.dailyBudgetFormatted.activities}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#7A3B5B] leading-relaxed">
                {timingGuide.savingTip}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onSearchDestination({
                    category: 'bus',
                    destination: cleanCityParam || 'Jaipur',
                    date: mateStartDate,
                    guests: 1,
                    budgetOnly: true,
                  })
                }
                className="flex-1 py-2 px-3 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bus className="w-3.5 h-3.5" />
                <span>Budget Buses</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSearchDestination({
                    category: 'train',
                    destination: cleanCityParam || 'Jaipur',
                    date: mateStartDate,
                    guests: 1,
                    budgetOnly: true,
                  })
                }
                className="flex-1 py-2 px-3 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-[#3D0824] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Train className="w-3.5 h-3.5 text-[#BE185D]" />
                <span>Budget Trains</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSearchDestination({
                    category: 'hotel',
                    location: cleanCityParam || 'Jaipur',
                    checkIn: mateStartDate,
                    checkOut: mateEndDate,
                    guests: 1,
                    budgetOnly: true,
                  })
                }
                className="flex-1 py-2 px-3 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-[#3D0824] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Hotel className="w-3.5 h-3.5 text-[#BE185D]" />
                <span>Budget Stays</span>
              </button>
            </div>
          </div>
        )}

        {activeToolTab === 'outfits' && (
          <div className="space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                  {outfitPlan.paletteTitle}
                </h3>
                <div className="inline-flex rounded-lg border border-[#F5C6DB] overflow-hidden text-xs">
                  {(['C', 'F'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setTempUnit(unit)}
                      className={`px-2.5 py-1 font-semibold cursor-pointer ${
                        tempUnit === unit
                          ? 'bg-[#DB2777] text-white'
                          : 'bg-[#FFF7FA] text-[#7A3B5B]'
                      }`}
                    >
                      °{unit}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[#9D174D] font-medium">
                {outfitPlan.climateBand} · {displayTemp}
              </p>
              <p className="text-xs text-[#7A3B5B] leading-relaxed">
                {outfitPlan.stylingNote}
              </p>
            </div>

            <div className="space-y-3 bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4">
              <div>
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Itinerary Vibe
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'sightseeing', label: 'Sightseeing' },
                      { id: 'beach', label: 'Beach' },
                      { id: 'mountain', label: 'Mountain' },
                      { id: 'business', label: 'Business' },
                      { id: 'nightlife', label: 'Nightlife' },
                    ] as { id: OutfitOccasion; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOccasion(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        occasion === opt.id
                          ? 'bg-[#DB2777] text-white'
                          : 'bg-white border border-[#F5C6DB] text-[#7A3B5B] hover:text-[#3D0824]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Silhouette Preference
                  </label>
                  <select
                    value={styleFit}
                    onChange={(e) => setStyleFit(e.target.value as OutfitStyleFit)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs font-medium text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  >
                    <option value="unisex">Unisex / Minimalist</option>
                    <option value="feminine">Feminine</option>
                    <option value="masculine">Masculine</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Forecast Temp Adjust ({displayTemp})
                  </label>
                  <input
                    type="range"
                    min={-10}
                    max={40}
                    value={effectiveTempC}
                    onChange={(e) => setTempOverrideC(Number(e.target.value))}
                    className="w-full accent-[#DB2777] mt-2 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {outfitPlan.items.map((item) => {
                const scope = selectedInfo?.name || 'world';
                const checked = Boolean(
                  packedMap[`${scope}::${occasion}::${item.id}`]
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTogglePacked(item.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                      checked
                        ? 'bg-[#FCE7F1]/70 border-[#DB2777]'
                        : 'bg-white border-[#F5C6DB] hover:bg-[#FFF7FA]'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[#B87A98] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#9D174D]">
                          {item.slot}
                        </span>
                        <span className="text-[#7A3B5B]">{item.fabricNote}</span>
                      </div>
                      <p
                        className={`text-sm font-medium ${
                          checked ? 'line-through text-[#7A3B5B]' : 'text-[#3D0824]'
                        }`}
                      >
                        {item.item}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeToolTab === 'mates' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                  Travel Mate Board
                </h3>
                <p className="text-xs text-[#7A3B5B]">
                  Connect with companions heading to the same destination.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onRequireAuth();
                    return;
                  }
                  setMateFormOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{mateFormOpen ? 'Close' : 'Post Trip'}</span>
              </button>
            </div>

            {mateFormOpen && (
              <form
                onSubmit={handleCreateMate}
                className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Pinned Destination
                  </label>
                  <input
                    type="text"
                    required
                    value={mateDestination}
                    onChange={(e) => setMateDestination(e.target.value)}
                    placeholder="Click map or search destination first"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      From
                    </label>
                    <input
                      type="date"
                      required
                      value={mateStartDate}
                      onChange={(e) => setMateStartDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      To
                    </label>
                    <input
                      type="date"
                      required
                      value={mateEndDate}
                      onChange={(e) => setMateEndDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      Travel Style
                    </label>
                    <select
                      value={mateStyle}
                      onChange={(e) => setMateStyle(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                    >
                      {TRAVEL_STYLES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      Spots
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={mateSpots}
                      onChange={(e) =>
                        setMateSpots(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824] tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Itinerary &amp; Companion Note
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={mateBio}
                    onChange={(e) => setMateBio(e.target.value)}
                    placeholder="Looking to split transfers and visit famous spots together."
                    className="w-full p-2.5 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Contact Handle / Preference
                  </label>
                  <input
                    type="text"
                    required
                    value={mateContact}
                    onChange={(e) => setMateContact(e.target.value)}
                    placeholder="Instagram @handle or Telegram"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>

                {mateError && (
                  <p className="text-xs text-[#9D174D] font-medium">{mateError}</p>
                )}

                <button
                  type="submit"
                  disabled={mateSubmitting}
                  className="w-full py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {mateSubmitting ? 'Publishing...' : 'Publish Travel Mate Pin'}
                </button>
              </form>
            )}

            {matesLoading ? (
              <div className="space-y-3">
                <div className="h-24 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
                <div className="h-24 rounded-xl bg-[#FCE7F1]/50 animate-pulse" />
              </div>
            ) : travelMates.length === 0 ? (
              <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-[#3D0824]">
                  No Travel Mates posted yet
                </p>
                <p className="text-xs text-[#7A3B5B]">
                  Pin any destination on the map and click “Post Trip” to be the first traveler
                  looking for companions there.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {travelMates.map((mate) => {
                  const canDelete =
                    user && (user.userId === mate.userId || user.role === 'admin');
                  return (
                    <div
                      key={mate.mateId}
                      className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMate(mate);
                            void inspectLocation({
                              lat: mate.lat,
                              lng: mate.lng,
                              name: mate.destination,
                            });
                          }}
                          className="text-left cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-[#9D174D]">
                            {mate.destination}
                            {mate.country ? `, ${mate.country}` : ''} · {mate.spotsOpen}{' '}
                            spot(s)
                          </p>
                          <p className="text-sm font-semibold text-[#3D0824]">
                            {mate.hostName}
                          </p>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMate(mate.mateId)}
                            className="p-1.5 rounded-lg text-[#9D174D] hover:bg-[#FCE7F1] cursor-pointer"
                            aria-label="Remove Travel Mate listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-[#7A3B5B] tabular-nums">
                        {mate.startDate} to {mate.endDate} · {mate.travelStyle}
                      </p>
                      <p className="text-xs text-[#3D0824] leading-relaxed">
                        {mate.bio}
                      </p>
                      <p className="text-xs font-medium text-[#BE185D] pt-1 border-t border-[#F5C6DB]">
                        Connect: {mate.contactNote}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const WorldExplorerView: React.FC<WorldExplorerViewProps> = ({
  user,
  currency,
  onRequireAuth,
  onSearchDestination,
}) => {
  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#9D174D]">
            Interactive World Map · Famous Places · Budget &amp; Best Time · Travel Mates · Outfits
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
            Explore Any Destination Worldwide
          </h1>
          <p className="text-sm text-[#7A3B5B] max-w-2xl">
            Search any place or click anywhere on the map to view live local time, top famous
            attractions, low-budget daily costs &amp; best travel seasons, direct bus/rail/flight
            bookings, Travel Mates, and outfit plans.
          </p>
        </div>
      </div>

      {!MAPS_API_KEY ? (
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 text-sm text-[#7A3B5B]">
          Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) is not currently loaded in this
          environment. Refresh or restart the preview after setup to enable interactive map
          tiles and Places search.
        </div>
      ) : (
        <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
          <WorldExplorerWorkspace
            user={user}
            currency={currency}
            onRequireAuth={onRequireAuth}
            onSearchDestination={onSearchDestination}
          />
        </APIProvider>
      )}
    </div>
  );
};
