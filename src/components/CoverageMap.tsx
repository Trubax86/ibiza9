import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Circle, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix per icona marker di default
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface CoverageMapProps {
  city?: string;
  province?: string;
  zoneName?: string;
  radiusKm: number;
  restaurantName?: string;
  isZoneManager?: boolean; // Per zone più grandi (regioni/province)
  isSuperUser?: boolean; // Per copertura internazionale/nazionale
  isServiceProvider?: boolean; // Per service provider (colore blu)
  country?: string; // Paese (es. "Spagna", "Italia")
}

// Geocoding gratuito con Nominatim (OpenStreetMap)
async function geocodeAddress(address: string, isRegion: boolean = false): Promise<{ lat: number; lng: number } | null> {
  try {
    // Usa parametri specifici per migliorare la precisione
    let url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&addressdetails=1`;
    
    // Per le regioni, aggiungi featuretype per cercare aree amministrative
    if (isRegion) {
      url += '&featuretype=state';
    }
    
    const response = await fetch(url, {
      headers: {
        'Accept-Language': 'it',
      }
    });
    const data = await response.json();
    if (data && data.length > 0) {
      console.log('Geocoding result for', address, ':', data[0].display_name, 'lat:', data[0].lat, 'lon:', data[0].lon);
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
      };
    }
    console.log('Geocoding: no results for', address);
    return null;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

// Coordinate della PROVINCIA PIÙ CENTRALE di ogni regione italiana
const ITALIAN_REGION_CENTERS: Record<string, { lat: number; lng: number }> = {
  'lazio': { lat: 41.4672, lng: 12.9037 }, // Latina - provincia centrale del Lazio
  'lombardia': { lat: 45.4643, lng: 9.8767 }, // Lodi - provincia centrale della Lombardia
  'piemonte': { lat: 44.9003, lng: 8.2067 }, // Asti - provincia centrale del Piemonte
  'veneto': { lat: 45.4064, lng: 11.8768 }, // Padova - provincia centrale del Veneto
  'emilia-romagna': { lat: 44.6989, lng: 10.6297 }, // Reggio Emilia - provincia centrale
  'toscana': { lat: 43.4623, lng: 11.0467 }, // Siena - provincia centrale della Toscana
  'sicilia': { lat: 37.5674, lng: 14.2795 }, // Enna - provincia centrale della Sicilia
  'campania': { lat: 40.9147, lng: 14.7906 }, // Avellino - provincia centrale della Campania
  'puglia': { lat: 40.7922, lng: 17.1269 }, // Taranto - provincia centrale della Puglia
  'sardegna': { lat: 40.3211, lng: 9.3289 }, // Nuoro - provincia centrale della Sardegna
  'calabria': { lat: 38.9098, lng: 16.5879 }, // Catanzaro - provincia centrale della Calabria
  'liguria': { lat: 44.3168, lng: 8.3965 }, // Savona - provincia centrale della Liguria
  'marche': { lat: 43.1403, lng: 13.0689 }, // Macerata - provincia centrale delle Marche
  'abruzzo': { lat: 42.4618, lng: 14.2161 }, // Pescara/Chieti area - centro Abruzzo
  'friuli-venezia giulia': { lat: 46.0711, lng: 13.2346 }, // Udine - provincia centrale del Friuli
  'friuli': { lat: 46.0711, lng: 13.2346 }, // Udine
  'trentino-alto adige': { lat: 46.0679, lng: 11.1211 }, // Trento - provincia centrale
  'trentino': { lat: 46.0679, lng: 11.1211 }, // Trento
  'umbria': { lat: 42.7262, lng: 12.3563 }, // Terni - provincia centrale dell'Umbria
  'basilicata': { lat: 40.4582, lng: 16.2508 }, // Matera - provincia centrale della Basilicata
  'molise': { lat: 41.6739, lng: 14.7520 }, // Isernia - provincia centrale del Molise
  'valle d\'aosta': { lat: 45.7370, lng: 7.3185 }, // Aosta - unica provincia
  'aosta': { lat: 45.7370, lng: 7.3185 }, // Aosta
};

export default function CoverageMap({ city, province, zoneName, radiusKm, restaurantName, isZoneManager, isSuperUser, isServiceProvider, country }: CoverageMapProps) {
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actualRadius, setActualRadius] = useState(radiusKm);

  useEffect(() => {
    const loadCoordinates = async () => {
      setLoading(true);
      
      // Per Zone Manager, usa coordinate predefinite per le regioni italiane
      if (isZoneManager && zoneName) {
        const zoneNameLower = zoneName.toLowerCase();
        const matchedRegion = Object.entries(ITALIAN_REGION_CENTERS).find(([key]) => 
          zoneNameLower.includes(key)
        );
        
        if (matchedRegion) {
          console.log('Using predefined coordinates for region:', matchedRegion[0], matchedRegion[1]);
          setCenter(matchedRegion[1]);
          
          // Imposta raggio appropriato per la regione
          const regionRadii: Record<string, number> = {
            'lazio': 80, 'lombardia': 100, 'piemonte': 90, 'veneto': 80,
            'emilia-romagna': 100, 'toscana': 90, 'sicilia': 100, 'campania': 70,
            'puglia': 90, 'sardegna': 100, 'calabria': 80, 'liguria': 60,
            'marche': 60, 'abruzzo': 50, 'friuli-venezia giulia': 60, 'friuli': 60,
            'trentino-alto adige': 70, 'trentino': 70, 'umbria': 45, 'basilicata': 50,
            'molise': 35, 'valle d\'aosta': 30, 'aosta': 30,
          };
          const matchedRadius = Object.entries(regionRadii).find(([key]) => 
            zoneNameLower.includes(key)
          );
          if (matchedRadius) {
            setActualRadius(matchedRadius[1]);
          } else {
            setActualRadius(50);
          }
          
          setLoading(false);
          return;
        }
      }
      
      // Costruisci indirizzo per geocoding (fallback)
      let address = '';
      const countryName = country || 'Italia';
      
      if (isSuperUser && zoneName) {
        // Per SuperUser, cerca città/isola/paese
        address = `${zoneName}, ${countryName}`;
      } else if (city && province) {
        address = `${city}, ${province}, ${countryName}`;
      } else if (zoneName) {
        // Fallback per altri casi
        address = `${zoneName}, ${countryName}`;
      }

      if (address) {
        const coords = await geocodeAddress(address);
        if (coords) {
          setCenter(coords);
          
          // Per SuperUser, raggi per isole/città/paesi
          if (isSuperUser) {
            const superUserRadii: Record<string, number> = {
              // Isole Baleari
              'ibiza': 25,
              'mallorca': 50,
              'menorca': 30,
              'formentera': 15,
              // Isole Canarie
              'tenerife': 40,
              'gran canaria': 35,
              'lanzarote': 30,
              'fuerteventura': 45,
              // Città spagnole
              'barcelona': 40,
              'madrid': 50,
              'valencia': 35,
              'sevilla': 30,
              'malaga': 25,
              // Paesi/Regioni
              'spagna': 300,
              'italia': 400,
              'francia': 350,
              'germania': 350,
              'portogallo': 200,
              // Città italiane (per SuperUser)
              'roma': 50,
              'milano': 45,
              'napoli': 35,
            };
            
            const zoneNameLower = (zoneName || '').toLowerCase();
            const matchedRadius = Object.entries(superUserRadii).find(([key]) => 
              zoneNameLower.includes(key)
            );
            
            if (matchedRadius) {
              setActualRadius(matchedRadius[1]);
            } else {
              // Default per SuperUser
              setActualRadius(100);
            }
          }
        }
      }
      
      setLoading(false);
    };

    loadCoordinates();
  }, [city, province, zoneName, isZoneManager, isSuperUser, country]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-100 rounded-lg">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-600 mx-auto mb-3"></div>
          <p className="text-gray-500">Caricamento mappa...</p>
        </div>
      </div>
    );
  }

  if (!center) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-100 rounded-lg">
        <div className="text-center">
          <p className="text-gray-500">Impossibile trovare la posizione</p>
          <p className="text-sm text-gray-400 mt-1">Verifica l'indirizzo nelle impostazioni</p>
        </div>
      </div>
    );
  }

  // Usa actualRadius per Zone Manager/SuperUser, altrimenti radiusKm
  const finalRadius = (isZoneManager || isSuperUser) ? actualRadius : radiusKm;
  const radiusMeters = finalRadius * 1000;
  
  // Calcola zoom appropriato in base al raggio
  const getZoomLevel = (radius: number) => {
    if (radius >= 300) return 5; // Paese intero
    if (radius >= 150) return 6; // Grande regione
    if (radius >= 80) return 7;  // Regione grande
    if (radius >= 50) return 8;  // Regione media
    if (radius >= 30) return 9;  // Provincia
    if (radius >= 15) return 10; // Città grande
    if (radius >= 5) return 11;  // Città
    return 12; // Quartiere
  };

  const zoomLevel = getZoomLevel(finalRadius);
  
  // Colore diverso per ruolo
  const circleColor = isSuperUser ? '#7C3AED' : isZoneManager ? '#2563EB' : isServiceProvider ? '#3B82F6' : '#EA580C';

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoomLevel}
      style={{ height: '100%', width: '100%', borderRadius: '0.5rem', zIndex: 0 }}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {/* Cerchio di copertura */}
      <Circle
        center={[center.lat, center.lng]}
        radius={radiusMeters}
        pathOptions={{
          color: circleColor,
          fillColor: circleColor,
          fillOpacity: 0.15,
          weight: 2,
        }}
      />
      
      {/* Marker centrale */}
      <Marker position={[center.lat, center.lng]}>
        <Popup>
          <div className="text-center">
            <strong>{restaurantName || (isSuperUser ? 'Piattaforma Ibiza' : isZoneManager ? 'Area di Competenza' : 'La tua attività')}</strong>
            <br />
            <span className="text-sm text-gray-600">
              {isSuperUser ? 'Copertura piattaforma' : isZoneManager ? 'Copertura zona' : 'Raggio copertura'}: {finalRadius} km
            </span>
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
}
