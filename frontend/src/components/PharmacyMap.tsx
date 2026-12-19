import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, RotateCcw } from 'lucide-react';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import { TRANSLATIONS } from '../i18n/translations';
import type { LangCode } from '../i18n/translations';
import type {
  Coordinates,
  FulfillmentMode,
  PinStatus,
  SelectedRoute,
  ShopMatchResult,
  TimeMode,
} from '../types/dawaSetu';
import { getRadiusForMode, haversineKm } from '../utils/matchingEngine';

interface PharmacyMapProps {
  lang: LangCode;
  userLocation: Coordinates;
  gpsAccuracyMeters?: number | null;
  riderLocation: Coordinates;
  onUserLocationChange: (coords: Coordinates, accuracyMeters?: number | null) => void;
  onResetLocation?: () => void;
  rankedShops: ShopMatchResult[];
  timeMode: TimeMode;
  fulfillmentMode: FulfillmentMode;
  selectedRoute: SelectedRoute;
  onSelectRoute: (route: SelectedRoute) => void;
  onLockQR: (shop: ShopMatchResult) => void;
}

const PIN_COLORS: Record<PinStatus, { bg: string; border: string; label: string }> = {
  full: { bg: '#059669', border: '#ECFDF5', label: 'Full Stock' },
  partial: { bg: '#D97706', border: '#FFFBEB', label: 'Partial Stock' },
  overnight: { bg: '#4338CA', border: '#EEF2FF', label: '24×7 Overnight' },
  closed: { bg: '#64748B', border: '#F1F5F9', label: 'Closed / Out' },
};

function createPharmacyIcon(status: PinStatus, isSelected: boolean): L.DivIcon {
  const { bg, border } = PIN_COLORS[status];
  const scale = isSelected ? 'transform: scale(1.18);' : '';
  const ring = isSelected ? 'box-shadow: 0 0 0 4px rgba(15,118,110,0.35), 0 4px 10px rgba(0,0,0,0.28);' : 'box-shadow: 0 3px 8px rgba(0,0,0,0.25);';

  const innerSvg =
    status === 'overnight'
      ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`
      : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`;

  return L.divIcon({
    className: 'custom-pharmacy-pin',
    html: `<div style="${scale} ${ring} width:32px;height:32px;border-radius:9999px;background:${bg};border:2.5px solid ${border};display:flex;align-items:center;justify-content:center;transition:transform 0.15s ease;">${innerSvg}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

const userLocationIcon = L.divIcon({
  className: 'custom-user-pin',
  html: `
    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <div class="user-pulse-ring" style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(37,99,235,0.35);"></div>
      <div style="position:relative;width:15px;height:15px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
    </div>
  `,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const riderIcon = L.divIcon({
  className: 'custom-rider-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0F172A;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.3);color:white;font-size:11px;font-weight:700;">R</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const MapViewportController: React.FC<{
  userLocation: Coordinates;
  timeMode: TimeMode;
}> = ({ userLocation, timeMode }) => {
  const map = useMap();

  useEffect(() => {
    const targetZoom = timeMode === 'night' ? 11 : 13;
    map.setView([userLocation.lat, userLocation.lng], targetZoom, { animate: true });
  }, [map, userLocation.lat, userLocation.lng, timeMode]);

  return null;
};

export const PharmacyMap: React.FC<PharmacyMapProps> = ({
  lang,
  userLocation,
  gpsAccuracyMeters,
  riderLocation,
  onUserLocationChange,
  onResetLocation,
  rankedShops,
  timeMode,
  fulfillmentMode,
  selectedRoute,
  onSelectRoute,
  onLockQR,
}) => {
  const t = TRANSLATIONS[lang];
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleUseLiveGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser GPS is not supported.');
      return;
    }
    setIsLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        onUserLocationChange(
          {
            lat: Math.round(pos.coords.latitude * 100000) / 100000,
            lng: Math.round(pos.coords.longitude * 100000) / 100000,
          },
          pos.coords.accuracy
        );
      },
      (err) => {
        setIsLocating(false);
        setGpsError(err.message || 'Unable to fetch GPS location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };
  const radiusKm = getRadiusForMode(timeMode);
  const radiusMeters = radiusKm * 1000;

  const shopById = useMemo(() => {
    const map = new Map<string, ShopMatchResult>();
    for (const s of rankedShops) map.set(s.pharmacy.id, s);
    return map;
  }, [rankedShops]);

  // Compute polyline segments & midpoint distance labels
  const routeSegments = useMemo(() => {
    if (!selectedRoute) return [];

    if (selectedRoute.type === 'single') {
      const shop = shopById.get(selectedRoute.shopId);
      if (!shop) return [];
      const shopPos: [number, number] = [shop.pharmacy.lat, shop.pharmacy.lng];
      const userPos: [number, number] = [userLocation.lat, userLocation.lng];
      const riderPos: [number, number] = [riderLocation.lat, riderLocation.lng];

      if (fulfillmentMode === 'pickup') {
        return [
          {
            id: 'pickup-leg',
            positions: [userPos, shopPos],
            color: '#0F766E',
            dashArray: '8 6',
            label: `${shop.distanceKm} km`,
            midpoint: [
              (userPos[0] + shopPos[0]) / 2,
              (userPos[1] + shopPos[1]) / 2,
            ] as [number, number],
          },
        ];
      }

      const riderToShop = haversineKm(riderLocation, {
        lat: shop.pharmacy.lat,
        lng: shop.pharmacy.lng,
      });
      return [
        {
          id: 'rider-to-shop',
          positions: [riderPos, shopPos],
          color: '#0F766E',
          dashArray: '6 6',
          label: `Rider → Shop (${riderToShop} km)`,
          midpoint: [
            (riderPos[0] + shopPos[0]) / 2,
            (riderPos[1] + shopPos[1]) / 2,
          ] as [number, number],
        },
        {
          id: 'shop-to-user',
          positions: [shopPos, userPos],
          color: '#0F766E',
          dashArray: undefined,
          label: `Shop → You (${shop.distanceKm} km)`,
          midpoint: [
            (shopPos[0] + userPos[0]) / 2,
            (shopPos[1] + userPos[1]) / 2,
          ] as [number, number],
        },
      ];
    }

    // Split route (Shop A -> Shop B -> User or parallel)
    const shopA = shopById.get(selectedRoute.shopAId);
    const shopB = shopById.get(selectedRoute.shopBId);
    if (!shopA || !shopB) return [];

    const posA: [number, number] = [shopA.pharmacy.lat, shopA.pharmacy.lng];
    const posB: [number, number] = [shopB.pharmacy.lat, shopB.pharmacy.lng];
    const posU: [number, number] = [userLocation.lat, userLocation.lng];
    const posR: [number, number] = [riderLocation.lat, riderLocation.lng];

    const distRtoA = haversineKm(riderLocation, { lat: shopA.pharmacy.lat, lng: shopA.pharmacy.lng });
    const distAtoB = haversineKm(
      { lat: shopA.pharmacy.lat, lng: shopA.pharmacy.lng },
      { lat: shopB.pharmacy.lat, lng: shopB.pharmacy.lng }
    );

    if (selectedRoute.riderMode === 'single_rider') {
      return [
        {
          id: 'r-to-a',
          positions: [posR, posA],
          color: '#0F766E',
          dashArray: '6 6',
          label: `1. Rider → A (${distRtoA} km)`,
          midpoint: [(posR[0] + posA[0]) / 2, (posR[1] + posA[1]) / 2] as [number, number],
        },
        {
          id: 'a-to-b',
          positions: [posA, posB],
          color: '#0F766E',
          dashArray: undefined,
          label: `2. A → B (${distAtoB} km)`,
          midpoint: [(posA[0] + posB[0]) / 2, (posA[1] + posB[1]) / 2] as [number, number],
        },
        {
          id: 'b-to-u',
          positions: [posB, posU],
          color: '#0F766E',
          dashArray: undefined,
          label: `3. B → You (${shopB.distanceKm} km)`,
          midpoint: [(posB[0] + posU[0]) / 2, (posB[1] + posU[1]) / 2] as [number, number],
        },
      ];
    }

    // Two Riders parallel
    return [
      {
        id: 'parallel-a',
        positions: [posA, posU],
        color: '#0F766E',
        dashArray: '7 5',
        label: `Rider 1: A → You (${shopA.distanceKm} km)`,
        midpoint: [(posA[0] + posU[0]) / 2, (posA[1] + posU[1]) / 2] as [number, number],
      },
      {
        id: 'parallel-b',
        positions: [posB, posU],
        color: '#D97706',
        dashArray: '7 5',
        label: `Rider 2: B → You (${shopB.distanceKm} km)`,
        midpoint: [(posB[0] + posU[0]) / 2, (posB[1] + posU[1]) / 2] as [number, number],
      },
    ];
  }, [selectedRoute, shopById, userLocation, riderLocation, fulfillmentMode]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
      <MapContainer
        center={[userLocation.lat, userLocation.lng]}
        zoom={13}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <MapViewportController userLocation={userLocation} timeMode={timeMode} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Dynamic Search Radius Circle (4 km Day / 14 km Night) */}
        <Circle
          center={[userLocation.lat, userLocation.lng]}
          radius={radiusMeters}
          pathOptions={{
            color: timeMode === 'night' ? '#4338CA' : '#0F766E',
            fillColor: timeMode === 'night' ? '#6366F1' : '#14B8A6',
            fillOpacity: 0.08,
            weight: 1.5,
            dashArray: '6 4',
          }}
        />

        {/* GPS Accuracy Circle */}
        {gpsAccuracyMeters && (
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={Math.min(gpsAccuracyMeters, 500)}
            pathOptions={{
              color: '#2563EB',
              fillColor: '#3B82F6',
              fillOpacity: 0.16,
              weight: 1,
            }}
          />
        )}

        {/* Draggable User Location Pin */}
        <Marker
          position={[userLocation.lat, userLocation.lng]}
          icon={userLocationIcon}
          draggable={true}
          eventHandlers={{
            dragend: (e) => {
              const marker = e.target as L.Marker;
              const pos = marker.getLatLng();
              onUserLocationChange({
                lat: Math.round(pos.lat * 10000) / 10000,
                lng: Math.round(pos.lng * 10000) / 10000,
              });
            },
          }}
        >
          <Popup>
            <div className="p-3 text-xs">
              <p className="font-bold text-slate-900">Your Location (Draggable)</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Drag this blue pin anywhere in Hooghly / Chinsurah to test live distance &amp;
                radius filtering.
              </p>
              <p className="mt-1 font-mono text-[10px] text-slate-400">
                {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
              </p>
            </div>
          </Popup>
        </Marker>

        {/* Simulated Rider Marker when Delivery or Split Route is active */}
        {(fulfillmentMode === 'delivery' || selectedRoute?.type === 'split') && (
          <Marker position={[riderLocation.lat, riderLocation.lng]} icon={riderIcon}>
            <Tooltip direction="top" offset={[0, -14]}>
              <span className="text-[11px] font-semibold">DawaSetu Rider Hub</span>
            </Tooltip>
          </Marker>
        )}

        {/* Route Polylines + Distance Labels */}
        {routeSegments.map((seg) => (
          <React.Fragment key={seg.id}>
            <Polyline
              positions={seg.positions}
              pathOptions={{
                color: seg.color,
                weight: 4,
                opacity: 0.9,
                dashArray: seg.dashArray,
              }}
            >
              <Tooltip permanent direction="center" className="route-distance-tooltip">
                <span className="text-[10px] font-bold text-slate-800">{seg.label}</span>
              </Tooltip>
            </Polyline>
          </React.Fragment>
        ))}

        {/* Pharmacy Markers */}
        {rankedShops.map((shop) => {
          const isSelected =
            (selectedRoute?.type === 'single' && selectedRoute.shopId === shop.pharmacy.id) ||
            (selectedRoute?.type === 'split' &&
              (selectedRoute.shopAId === shop.pharmacy.id ||
                selectedRoute.shopBId === shop.pharmacy.id));

          return (
            <Marker
              key={shop.pharmacy.id}
              position={[shop.pharmacy.lat, shop.pharmacy.lng]}
              icon={createPharmacyIcon(shop.pinStatus, Boolean(isSelected))}
              eventHandlers={{
                click: () => {
                  if (!shop.isClosedForMode) {
                    onSelectRoute({ type: 'single', shopId: shop.pharmacy.id });
                  }
                },
              }}
            >
              <Popup>
                <div className="p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-slate-900">{shop.pharmacy.name}</h4>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        shop.isClosedForMode
                          ? 'bg-slate-200 text-slate-600'
                          : shop.pharmacy.isOpen24x7
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {shop.isClosedForMode
                        ? 'Closed / Out'
                        : shop.pharmacy.isOpen24x7
                          ? '24×7 Open'
                          : 'Open Now'}
                    </span>
                  </div>

                  <p className="mt-0.5 text-[11px] text-slate-500">{shop.pharmacy.locality}</p>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-50 p-2 text-center text-[11px]">
                    <div>
                      <p className="text-[10px] text-slate-400">Distance</p>
                      <p className="font-bold text-slate-800">{shop.distanceKm} km</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Rating</p>
                      <p className="font-bold text-amber-600">{shop.pharmacy.rating}★</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Discount</p>
                      <p className="font-bold text-[#0F766E]">
                        {timeMode === 'night' ? 'MRP Only' : `${shop.pharmacy.discountPct}% Off`}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Cart Coverage:{' '}
                      <strong className="text-[#0F766E]">
                        {shop.coverageCount}/{shop.totalCartCount}
                      </strong>
                    </span>
                    {!shop.isClosedForMode && shop.coverageCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onLockQR(shop)}
                        className="rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                      >
                        Lock 30m QR
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2 text-[11px] shadow-md backdrop-blur">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-blue-200" />
          You (Drag)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          Full Stock
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
          Partial
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-700" />
          24×7 Night
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
          Closed / Out
        </span>
      </div>

      {/* GPS Controls Overlay */}
      <div className="pointer-events-auto absolute top-3 left-13 z-[400] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleUseLiveGps}
          disabled={isLocating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white shadow-md transition hover:bg-teal-800 disabled:opacity-60"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>{isLocating ? t.locatingGps : t.useLiveGps}</span>
        </button>

        {gpsAccuracyMeters && (
          <span className="rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] shadow-sm">
            GPS ±{Math.round(gpsAccuracyMeters)}m ({userLocation.lat.toFixed(4)},{' '}
            {userLocation.lng.toFixed(4)})
          </span>
        )}

        {gpsAccuracyMeters && onResetLocation && (
          <button
            type="button"
            onClick={onResetLocation}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t.resetGps}</span>
          </button>
        )}

        {gpsError && (
          <span className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 shadow-sm">
            {gpsError}
          </span>
        )}
      </div>

      {/* Radius Pill Overlay */}
      <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur">
        Radius:{' '}
        <span className={timeMode === 'night' ? 'text-indigo-700' : 'text-[#0F766E]'}>
          {radiusKm} km ({timeMode === 'night' ? 'Night Mode' : 'Day Mode'})
        </span>
      </div>
    </div>
  );
};
