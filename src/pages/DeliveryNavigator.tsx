import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Navigation, MapPin, Clock, Bike, Phone, Play } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseFirestore } from '../config/firebase';
import { geocodeAddress } from '../services/distanceService';

// Fix per icona marker di default
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Icone personalizzate
const restaurantIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const customerIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const riderIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface Coordinates {
  lat: number;
  lng: number;
}

interface Order {
  id: string;
  restaurantName: string;
  restaurantAddress?: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  status: string;
  total: number;
  items: any[];
  distanceKm?: number;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export default function DeliveryNavigator() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [restaurantCoords, setRestaurantCoords] = useState<Coordinates | null>(null);
  const [customerCoords, setCustomerCoords] = useState<Coordinates | null>(null);
  const [riderCoords, setRiderCoords] = useState<Coordinates | null>(null);
  const [routeCoords, setRouteCoords] = useState<Coordinates[]>([]);
  const [distance, setDistance] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [mapCenter, setMapCenter] = useState<Coordinates>({ lat: 38.9067, lng: 1.4206 }); // Ibiza default

  // Carica ordine in tempo reale
  useEffect(() => {
    if (!orderId) return;

    const db = getFirebaseFirestore();

    const unsubscribe = onSnapshot(doc(db, 'orders', orderId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setOrder({
          id: docSnap.id,
          restaurantName: data.restaurantName || 'Ristorante',
          restaurantAddress: data.restaurantAddress || data.zoneName || '',
          customerName: data.userName || data.customerName || 'Cliente',
          customerPhone: data.userPhone || '',
          deliveryAddress: data.deliveryAddress || '',
          status: data.status || 'pending',
          total: data.total || 0,
          items: data.items || [],
          distanceKm: data.distanceKm,
        });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [orderId]);

  // Geocodifica indirizzi e calcola percorso
  useEffect(() => {
    if (!order) return;

    const loadRoute = async () => {
      try {
        // Geocodifica indirizzo cliente
        const customerResult = await geocodeAddress(order.deliveryAddress);
        if (customerResult) {
          setCustomerCoords(customerResult);
          setMapCenter(customerResult);
        }

        // Geocodifica ristorante se disponibile
        if (order.restaurantAddress) {
          const restaurantResult = await geocodeAddress(order.restaurantAddress);
          if (restaurantResult) {
            setRestaurantCoords(restaurantResult);
          }
        }

        // Ottieni posizione corrente del rider
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const coords = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              };
              setRiderCoords(coords);
              
              // Calcola percorso da rider a cliente
              if (customerResult) {
                calculateRoute(coords, customerResult);
              }
            },
            (error) => {
              console.warn('Geolocation error:', error);
              // Fallback: usa ristorante come origine
              if (restaurantCoords && customerResult) {
                calculateRoute(restaurantCoords, customerResult);
              }
            }
          );
        }
      } catch (error) {
        console.error('Error loading route:', error);
      }
    };

    loadRoute();
  }, [order]);

  // Calcola percorso con Google Directions API
  const calculateRoute = async (origin: Coordinates, destination: Coordinates) => {
    if (!GOOGLE_MAPS_API_KEY) {
      // Fallback: linea retta
      setRouteCoords([origin, destination]);
      const dist = calculateHaversineDistance(origin, destination);
      setDistance(dist);
      setDuration(Math.ceil(dist * 4)); // ~4 min/km in bici
      return;
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&mode=bicycling&key=${GOOGLE_MAPS_API_KEY}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.status === 'OK' && data.routes.length > 0) {
        const route = data.routes[0];
        const points = decodePolyline(route.overview_polyline.points);
        setRouteCoords(points);
        setDistance(route.legs[0].distance.value / 1000);
        setDuration(Math.ceil(route.legs[0].duration.value / 60));
      }
    } catch (error) {
      console.error('Error calculating route:', error);
      // Fallback: linea retta
      setRouteCoords([origin, destination]);
    }
  };

  // Decodifica polyline Google
  const decodePolyline = (encoded: string): Coordinates[] => {
    const points: Coordinates[] = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
      let b;
      let shift = 0;
      let result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
      lng += dlng;

      points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }

    return points;
  };

  // Calcola distanza Haversine
  const calculateHaversineDistance = (from: Coordinates, to: Coordinates): number => {
    const R = 6371;
    const dLat = toRad(to.lat - from.lat);
    const dLon = toRad(to.lng - from.lng);
    const lat1 = toRad(from.lat);
    const lat2 = toRad(to.lat);

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 100) / 100;
  };

  const toRad = (deg: number): number => deg * (Math.PI / 180);

  // Avvia navigazione esterna
  const startExternalNavigation = () => {
    if (!order) return;
    const destination = encodeURIComponent(order.deliveryAddress);
    const url = `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=bicycling`;
    window.open(url, '_blank');
  };

  // Chiama cliente
  const callCustomer = () => {
    if (order?.customerPhone) {
      window.location.href = `tel:${order.customerPhone}`;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Ordine non trovato</p>
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 bg-orange-500 text-white rounded-lg"
          >
            Torna Indietro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-4 shadow-lg">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-white/20 rounded-full transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Navigation className="w-5 h-5" />
              Navigatore
            </h1>
            <p className="text-green-100 text-sm">
              Ordine #{order.id.slice(-6).toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Info Bar */}
      <div className="bg-white shadow-sm p-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-gray-700">
            <Bike className="w-5 h-5 text-green-600" />
            <span className="font-semibold">{distance.toFixed(1)} km</span>
          </div>
          <div className="flex items-center gap-2 text-gray-700">
            <Clock className="w-5 h-5 text-blue-600" />
            <span className="font-semibold">{duration} min</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {order.customerPhone && (
            <button
              onClick={callCustomer}
              className="p-2 bg-blue-100 text-blue-600 rounded-full hover:bg-blue-200 transition-colors"
            >
              <Phone className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Mappa */}
      <div className="flex-1 relative">
        <MapContainer
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={14}
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Percorso */}
          {routeCoords.length > 1 && (
            <Polyline
              positions={routeCoords.map(c => [c.lat, c.lng])}
              color="#4CAF50"
              weight={5}
              opacity={0.8}
            />
          )}

          {/* Marker Ristorante */}
          {restaurantCoords && (
            <Marker position={[restaurantCoords.lat, restaurantCoords.lng]} icon={restaurantIcon}>
              <Popup>
                <div className="text-center">
                  <p className="font-bold">🏪 {order.restaurantName}</p>
                  <p className="text-sm text-gray-600">Punto di Ritiro</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Marker Cliente */}
          {customerCoords && (
            <Marker position={[customerCoords.lat, customerCoords.lng]} icon={customerIcon}>
              <Popup>
                <div className="text-center">
                  <p className="font-bold">📍 {order.customerName}</p>
                  <p className="text-sm text-gray-600">{order.deliveryAddress}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Marker Rider (posizione attuale) */}
          {riderCoords && (
            <Marker position={[riderCoords.lat, riderCoords.lng]} icon={riderIcon}>
              <Popup>
                <div className="text-center">
                  <p className="font-bold">🚴 Tu sei qui</p>
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {/* Destinazione Info */}
      <div className="bg-white p-4 border-t">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
            <MapPin className="w-5 h-5 text-green-600" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-gray-900">{order.customerName}</p>
            <p className="text-sm text-gray-600">{order.deliveryAddress}</p>
          </div>
          <div className="text-right">
            <p className="font-bold text-lg text-gray-900">€{order.total.toFixed(2)}</p>
          </div>
        </div>

        {/* Pulsante Avvia Navigazione */}
        <button
          onClick={startExternalNavigation}
          className="w-full py-4 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl font-bold text-lg flex items-center justify-center gap-3 shadow-lg hover:from-green-600 hover:to-green-700 transition-all active:scale-[0.98]"
        >
          <Play className="w-6 h-6" />
          Avvia Navigazione
        </button>
      </div>
    </div>
  );
}
