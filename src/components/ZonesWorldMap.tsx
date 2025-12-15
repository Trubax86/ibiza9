import { useEffect, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Circle, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Fix per icona marker di default
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface Zone {
  id: string;
  name: string;
  city: string;
  country?: string;
  type: 'superuser' | 'zone_manager';
  ownerName?: string;
  managerName?: string;
  isActive: boolean;
}

interface ZonesWorldMapProps {
  zones: Zone[];
  onZoneSelect?: (zoneId: string) => void;
  externalSelectedZoneId?: string | null; // Per selezionare zona dall'esterno (es. dalla tabella)
}

// Raggi predefiniti per regioni/zone (in km)
const zoneRadii: Record<string, number> = {
  // Regioni italiane
  'lazio': 80,
  'lombardia': 100,
  'piemonte': 90,
  'veneto': 80,
  'emilia-romagna': 100,
  'toscana': 90,
  'sicilia': 100,
  'campania': 70,
  'puglia': 90,
  'sardegna': 100,
  'calabria': 80,
  'liguria': 60,
  'marche': 60,
  'abruzzo': 50,
  'friuli': 60,
  'trentino': 70,
  'umbria': 45,
  'basilicata': 50,
  'molise': 35,
  'valle d\'aosta': 30,
  // Isole Baleari
  'ibiza': 25,
  'mallorca': 50,
  'menorca': 30,
  'formentera': 15,
  // Isole Canarie
  'tenerife': 40,
  'gran canaria': 35,
  // Città principali
  'roma': 40,
  'milano': 35,
  'napoli': 30,
  'torino': 35,
  'palermo': 30,
  'genova': 25,
  'bologna': 30,
  'firenze': 30,
  'bari': 30,
  'barcelona': 40,
  'madrid': 50,
  'valencia': 35,
};

// Geocoding gratuito con Nominatim (OpenStreetMap)
async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
    );
    const data = await response.json();
    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
      };
    }
    return null;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

// Funzione per ottenere il raggio appropriato per una zona
function getZoneRadius(zoneName: string, type: 'superuser' | 'zone_manager'): number {
  const nameLower = zoneName.toLowerCase();
  
  for (const [key, radius] of Object.entries(zoneRadii)) {
    if (nameLower.includes(key)) {
      return radius * 1000; // Converti in metri
    }
  }
  
  // Default basato sul tipo
  return type === 'superuser' ? 50000 : 80000;
}

// Icone personalizzate per i marker
const createCustomIcon = (color: string, isSelected: boolean = false) => {
  const size = isSelected ? 32 : 24;
  const border = isSelected ? 4 : 3;
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      border: ${border}px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,${isSelected ? 0.5 : 0.3});
      transition: all 0.3s ease;
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

// Componente per controllare la mappa programmaticamente
function MapController({ center, zoom }: { center: [number, number] | null; zoom: number }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom, {
        duration: 1.5,
        easeLinearity: 0.25,
      });
    }
  }, [center, zoom, map]);
  
  return null;
}

interface ZoneWithCoords extends Zone {
  coords: { lat: number; lng: number };
  radius: number;
}

const ZONES_PER_PAGE = 10;

export default function ZonesWorldMap({ zones, onZoneSelect, externalSelectedZoneId }: ZonesWorldMapProps) {
  const [zonesWithCoords, setZonesWithCoords] = useState<ZoneWithCoords[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapCenter, setMapCenter] = useState<[number, number]>([41.9028, 12.4964]);
  const [mapZoom, setMapZoom] = useState(5);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [flyToCenter, setFlyToCenter] = useState<[number, number] | null>(null);
  const [flyToZoom, setFlyToZoom] = useState(8);
  const [currentPage, setCurrentPage] = useState(0);

  // Effetto per gestire selezione esterna (dalla tabella)
  useEffect(() => {
    if (externalSelectedZoneId && zonesWithCoords.length > 0) {
      const zone = zonesWithCoords.find(z => z.id === externalSelectedZoneId);
      if (zone) {
        setSelectedZoneId(zone.id);
        setFlyToCenter([zone.coords.lat, zone.coords.lng]);
        
        // Zoom appropriato basato sul raggio della zona
        const radiusKm = zone.radius / 1000;
        let zoom = 8;
        if (radiusKm > 80) zoom = 6;
        else if (radiusKm > 50) zoom = 7;
        else if (radiusKm > 30) zoom = 8;
        else zoom = 9;
        
        setFlyToZoom(zoom);
      }
    }
  }, [externalSelectedZoneId, zonesWithCoords]);

  useEffect(() => {
    const loadCoordinates = async () => {
      setLoading(true);
      const results: ZoneWithCoords[] = [];
      
      for (const zone of zones) {
        if (!zone.isActive) continue;
        
        // Costruisci indirizzo più specifico per regioni
        let address = '';
        const countryName = zone.country || 'Italia';
        const zoneName = zone.name;
        
        // Per regioni italiane, aggiungi "regione" per migliorare il geocoding
        const italianRegions = ['lazio', 'lombardia', 'piemonte', 'veneto', 'emilia', 'toscana', 
          'sicilia', 'campania', 'puglia', 'sardegna', 'calabria', 'liguria', 'marche', 
          'abruzzo', 'friuli', 'trentino', 'umbria', 'basilicata', 'molise', 'valle'];
        
        const isItalianRegion = italianRegions.some(r => zoneName.toLowerCase().includes(r));
        
        if (isItalianRegion) {
          address = `${zoneName} region, Italy`;
        } else {
          address = `${zoneName}, ${countryName}`;
        }
        
        const coords = await geocodeAddress(address);
        if (coords) {
          const radius = getZoneRadius(zoneName, zone.type);
          results.push({ ...zone, coords, radius });
        }
        
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      
      setZonesWithCoords(results);
      
      if (results.length > 0) {
        const avgLat = results.reduce((sum, z) => sum + z.coords.lat, 0) / results.length;
        const avgLng = results.reduce((sum, z) => sum + z.coords.lng, 0) / results.length;
        setMapCenter([avgLat, avgLng]);
        
        if (results.length === 1) {
          setMapZoom(8);
        } else {
          const latSpread = Math.max(...results.map(z => z.coords.lat)) - Math.min(...results.map(z => z.coords.lat));
          const lngSpread = Math.max(...results.map(z => z.coords.lng)) - Math.min(...results.map(z => z.coords.lng));
          const maxSpread = Math.max(latSpread, lngSpread);
          
          if (maxSpread > 30) setMapZoom(3);
          else if (maxSpread > 15) setMapZoom(4);
          else if (maxSpread > 5) setMapZoom(5);
          else setMapZoom(6);
        }
      }
      
      setLoading(false);
    };

    if (zones.length > 0) {
      loadCoordinates();
    } else {
      setLoading(false);
    }
  }, [zones]);

  // Gestione click su zona nella lista
  const handleZoneClick = useCallback((zone: ZoneWithCoords) => {
    setSelectedZoneId(zone.id);
    setFlyToCenter([zone.coords.lat, zone.coords.lng]);
    
    // Zoom appropriato basato sul raggio della zona
    const radiusKm = zone.radius / 1000;
    let zoom = 8;
    if (radiusKm > 80) zoom = 6;
    else if (radiusKm > 50) zoom = 7;
    else if (radiusKm > 30) zoom = 8;
    else zoom = 9;
    
    setFlyToZoom(zoom);
    onZoneSelect?.(zone.id);
  }, [onZoneSelect]);

  // Paginazione
  const totalPages = Math.ceil(zonesWithCoords.length / ZONES_PER_PAGE);
  const paginatedZones = zonesWithCoords.slice(
    currentPage * ZONES_PER_PAGE,
    (currentPage + 1) * ZONES_PER_PAGE
  );

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-gray-500 text-sm">Caricamento mappa...</p>
        </div>
      </div>
    );
  }

  if (zonesWithCoords.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-100">
        <p className="text-gray-500">Nessuna zona da visualizzare</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative z-0">
      {/* Mappa */}
      <div className="flex-1 relative z-0">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          style={{ height: '100%', width: '100%', zIndex: 0 }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <MapController center={flyToCenter} zoom={flyToZoom} />
          
          {zonesWithCoords.map((zone) => {
            const isSuperUser = zone.type === 'superuser';
            const isSelected = zone.id === selectedZoneId;
            const color = isSuperUser ? '#9333ea' : '#3b82f6';
            
            return (
              <div key={zone.id}>
                <Circle
                  center={[zone.coords.lat, zone.coords.lng]}
                  radius={zone.radius}
                  pathOptions={{
                    color: color,
                    fillColor: color,
                    fillOpacity: isSelected ? 0.35 : 0.2,
                    weight: isSelected ? 3 : 2,
                  }}
                />
                
                <Marker
                  position={[zone.coords.lat, zone.coords.lng]}
                  icon={createCustomIcon(color, isSelected)}
                  eventHandlers={{
                    click: () => handleZoneClick(zone),
                  }}
                >
                  <Popup>
                    <div className="text-center min-w-[150px]">
                      <p className="font-bold text-lg">{zone.name}</p>
                      {zone.country && (
                        <p className="text-gray-500 text-sm">{zone.country}</p>
                      )}
                      <div className={`mt-2 px-2 py-1 rounded-full text-xs font-medium inline-block ${
                        isSuperUser 
                          ? 'bg-purple-100 text-purple-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {isSuperUser ? '🛡️ Platform' : '📍 Zone Manager'}
                  </div>
                  {(zone.ownerName || zone.managerName) && (
                    <p className="mt-2 text-sm text-gray-600">
                      {zone.ownerName || zone.managerName}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          </div>
        );
      })}
        </MapContainer>
      </div>

      {/* Lista Zone con Paginazione */}
      <div className="bg-white border-t border-gray-200 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">
            {zonesWithCoords.length} zone totali
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                disabled={currentPage === 0}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm text-gray-600">
                {currentPage + 1} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={currentPage === totalPages - 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
        
        <div className="flex flex-wrap gap-2">
          {paginatedZones.map((zone) => {
            const isSuperUser = zone.type === 'superuser';
            const isSelected = zone.id === selectedZoneId;
            
            return (
              <button
                key={zone.id}
                onClick={() => handleZoneClick(zone)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  isSelected
                    ? isSuperUser
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-blue-600 text-white shadow-md'
                    : isSuperUser
                      ? 'bg-purple-100 text-purple-800 hover:bg-purple-200'
                      : 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                }`}
              >
                {isSuperUser ? '🛡️' : '📍'} {zone.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
