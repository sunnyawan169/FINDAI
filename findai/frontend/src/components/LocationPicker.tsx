import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { MapPin } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

// Fix Leaflet's default marker icon (bundlers break its relative asset paths)
const pinIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Default view: centre of Pakistan
const DEFAULT_CENTER: [number, number] = [30.3753, 69.3451];

type LatLng = { lat: number; lng: number };

/** Captures map clicks and reports them upwards. */
function ClickCatcher({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

/** Keeps the map centred when a position is set from outside (e.g. typed coords). */
function Recenter({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 12));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position?.[0], position?.[1]]);
  return null;
}

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lng: number) => void;
  label?: string;
  height?: string;
  /**
   * Renders the chrome (and the map tiles) in the dark command-center palette.
   * Defaults to true now that the whole platform — ops tool and citizen
   * portal — uses the Direction 1 theme; pass `dark={false}` for a light host.
   */
  dark?: boolean;
  /** Pull the caption / coordinate read-out from the EN ⇄ UR dictionaries. */
  translate?: boolean;
}

const DEFAULT_LABEL_EN = 'Click on the map to set the location (or drag the marker)';

/**
 * Interactive map for choosing a location.
 * Click anywhere to drop the marker, or drag the marker to fine-tune.
 */
export default function LocationPicker({
  latitude,
  longitude,
  onChange,
  label,
  height = 'h-72',
  dark = true,
  translate = false,
}: LocationPickerProps) {
  const { t } = useLanguage();
  const hasPosition = latitude !== null && longitude !== null && !Number.isNaN(latitude) && !Number.isNaN(longitude);
  const position: [number, number] | null = hasPosition ? [latitude as number, longitude as number] : null;
  const caption = label ?? (translate ? t('map.defaultLabel') : DEFAULT_LABEL_EN);

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        <MapPin className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-amber-400' : 'text-primary-600'}`} />
        <span className={`text-sm font-medium ${dark ? 'text-slate-300' : 'text-gray-700'}`}>{caption}</span>
      </div>
      <div className={`${height} w-full rounded-lg overflow-hidden relative z-0 ${dark ? 'ops-map-dark border border-ops-600 ring-1 ring-ops-700' : 'border border-gray-300'}`}>
        <MapContainer
          center={position ?? DEFAULT_CENTER}
          zoom={position ? 13 : 5}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickCatcher onPick={(p) => onChange(p.lat, p.lng)} />
          <Recenter position={position} />
          {position && (
            <Marker
              position={position}
              icon={pinIcon}
              draggable
              eventHandlers={{
                moveend: (e) => {
                  const ll = (e.target as L.Marker).getLatLng();
                  onChange(ll.lat, ll.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <p className={`text-xs mt-1 ${dark ? 'font-mono tracking-wider text-teal-300' : 'text-gray-400'}`}>
        {position
          ? translate
            ? t('map.selected', { lat: position[0].toFixed(6), lng: position[1].toFixed(6) })
            : `Selected: ${position[0].toFixed(6)}, ${position[1].toFixed(6)}`
          : translate
            ? t('map.none')
            : 'No location selected yet.'}
      </p>
    </div>
  );
}
