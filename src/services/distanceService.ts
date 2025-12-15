// Distance Service - Calcolo distanza e bonus rider
// Usa Google Maps API per geocoding e routing precisi

interface Coordinates {
  lat: number;
  lng: number;
}

// Geocoding con Nominatim (OpenStreetMap) - funziona senza CORS
// Google Maps Geocoding API richiede backend per evitare CORS
export async function geocodeAddress(address: string): Promise<Coordinates | null> {
  try {
    if (!address || address.trim().length === 0) {
      console.warn('⚠️ [Distance] Empty address provided');
      return null;
    }
    
    console.log('🗺️ [Distance] Geocoding address:', address);
    
    // Usa Nominatim (OpenStreetMap) - gratuito e senza CORS
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&countrycodes=es,it`,
      {
        headers: {
          'User-Agent': 'IbizaDeliveryApp/1.0',
          'Accept-Language': 'it,es,en'
        }
      }
    );
    
    if (!response.ok) {
      console.warn('⚠️ [Distance] Nominatim request failed:', response.status);
      return null;
    }
    
    const data = await response.json();
    if (data && data.length > 0) {
      const coords = {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
      };
      console.log('✅ [Distance] Geocoded with Nominatim:', coords, 'Display:', data[0].display_name);
      return coords;
    }
    
    // Prova con indirizzo semplificato (rimuovi numeri civici problematici)
    const simplifiedAddress = address.replace(/\d+[A-Za-z]?\s*,?\s*/g, '').trim();
    if (simplifiedAddress !== address && simplifiedAddress.length > 5) {
      console.log('🔄 [Distance] Trying simplified address:', simplifiedAddress);
      const retryResponse = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(simplifiedAddress)}&limit=1&countrycodes=es,it`,
        {
          headers: {
            'User-Agent': 'IbizaDeliveryApp/1.0',
            'Accept-Language': 'it,es,en'
          }
        }
      );
      const retryData = await retryResponse.json();
      if (retryData && retryData.length > 0) {
        const coords = {
          lat: parseFloat(retryData[0].lat),
          lng: parseFloat(retryData[0].lon),
        };
        console.log('✅ [Distance] Geocoded simplified address:', coords);
        return coords;
      }
    }
    
    console.warn('⚠️ [Distance] No results for address:', address);
    return null;
  } catch (error) {
    console.error('❌ [Distance] Geocoding error:', error);
    return null;
  }
}

// Calcola distanza in km usando formula Haversine
export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const R = 6371; // Raggio Terra in km
  const dLat = toRad(to.lat - from.lat);
  const dLon = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);

  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return Math.round(distance * 100) / 100; // Arrotonda a 2 decimali
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

// Calcola bonus distanza per rider
// Bonus: €0.50 per ogni km oltre i primi 2km
export function calculateDistanceBonus(distanceKm: number): number {
  const FREE_KM = 2; // Primi 2km senza bonus
  const BONUS_PER_KM = 0.50; // €0.50 per km extra
  
  if (distanceKm <= FREE_KM) {
    return 0;
  }
  
  const extraKm = distanceKm - FREE_KM;
  const bonus = extraKm * BONUS_PER_KM;
  
  return Math.round(bonus * 100) / 100; // Arrotonda a 2 decimali
}

// Calcola distanza stradale usando OSRM (Open Source Routing Machine) - gratuito e senza CORS
async function calculateRoadDistance(
  from: Coordinates,
  to: Coordinates
): Promise<{ distanceKm: number; durationMin: number } | null> {
  try {
    // OSRM pubblico - modalità bici
    const url = `https://router.project-osrm.org/route/v1/bike/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const response = await fetch(url);
    
    if (!response.ok) {
      console.warn('⚠️ [Distance] OSRM request failed:', response.status);
      return null;
    }
    
    const data = await response.json();
    
    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const distanceKm = route.distance / 1000; // OSRM restituisce metri
      const durationMin = Math.ceil(route.duration / 60); // OSRM restituisce secondi
      console.log('✅ [Distance] Road distance from OSRM (bike):', { distanceKm: distanceKm.toFixed(2), durationMin });
      return { distanceKm, durationMin };
    }
    
    console.warn('⚠️ [Distance] OSRM no route found');
    return null;
  } catch (error) {
    console.error('❌ [Distance] OSRM error:', error);
    return null;
  }
}

// Calcola distanza e bonus tra ristorante e indirizzo di consegna
export async function calculateDeliveryDistance(
  restaurantAddress: string,
  deliveryAddress: string
): Promise<{ distanceKm: number; bonus: number; durationMin?: number } | null> {
  try {
    console.log('🚴 [Distance] Calculating delivery distance...');
    console.log('📍 From:', restaurantAddress);
    console.log('📍 To:', deliveryAddress);
    
    // Geocodifica entrambi gli indirizzi
    const [fromCoords, toCoords] = await Promise.all([
      geocodeAddress(restaurantAddress),
      geocodeAddress(deliveryAddress)
    ]);
    
    if (!fromCoords || !toCoords) {
      console.warn('⚠️ [Distance] Could not geocode one or both addresses');
      return null;
    }
    
    // Prova prima con Google Directions API (distanza stradale reale)
    const roadResult = await calculateRoadDistance(fromCoords, toCoords);
    
    if (roadResult) {
      const bonus = calculateDistanceBonus(roadResult.distanceKm);
      console.log('✅ [Distance] Result (road):', { 
        distanceKm: roadResult.distanceKm, 
        durationMin: roadResult.durationMin,
        bonus 
      });
      return { 
        distanceKm: Math.round(roadResult.distanceKm * 100) / 100, 
        bonus,
        durationMin: roadResult.durationMin
      };
    }
    
    // Fallback: calcola distanza in linea d'aria
    console.log('🔄 [Distance] Falling back to straight-line distance...');
    const distanceKm = calculateDistanceKm(fromCoords, toCoords);
    const bonus = calculateDistanceBonus(distanceKm);
    
    console.log('✅ [Distance] Result (straight-line):', { distanceKm, bonus });
    
    return { distanceKm, bonus };
  } catch (error) {
    console.error('❌ [Distance] Error calculating distance:', error);
    return null;
  }
}

// Genera URL per navigazione Google Maps
export function getGoogleMapsNavigationUrl(
  fromAddress: string,
  toAddress: string
): string {
  const origin = encodeURIComponent(fromAddress);
  const destination = encodeURIComponent(toAddress);
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
}

// Genera URL per navigazione con coordinate
export function getGoogleMapsNavigationUrlFromCoords(
  from: Coordinates,
  to: Coordinates
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=driving`;
}

// Apri navigazione nel browser/app
export function openNavigation(
  fromAddress: string,
  toAddress: string
): void {
  const url = getGoogleMapsNavigationUrl(fromAddress, toAddress);
  window.open(url, '_blank');
}

// Ottieni indirizzo completo del ristorante da Firestore
export async function getRestaurantAddress(restaurantId: string): Promise<string | null> {
  try {
    console.log('🔍 [Distance] Looking for restaurant:', restaurantId);
    
    if (!restaurantId) {
      console.warn('⚠️ [Distance] No restaurantId provided');
      return null;
    }
    
    const { getApp } = await import('firebase/app');
    const { getFirestore, doc, getDoc } = await import('firebase/firestore');
    
    const app = getApp();
    const db = getFirestore(app);
    
    const restaurantDoc = await getDoc(doc(db, 'restaurants', restaurantId));
    if (!restaurantDoc.exists()) {
      console.warn('⚠️ [Distance] Restaurant not found:', restaurantId);
      return null;
    }
    
    const data = restaurantDoc.data();
    console.log('📍 [Distance] Restaurant data:', {
      name: data.name,
      address: data.address,
      customCity: data.customCity,
      zoneName: data.zoneName
    });
    
    // Costruisci indirizzo completo - prova vari campi
    const addressParts = [];
    
    // Prima prova l'indirizzo strutturato
    if (data.address?.street) addressParts.push(data.address.street);
    if (data.address?.number) addressParts.push(data.address.number);
    if (data.address?.city) addressParts.push(data.address.city);
    if (data.address?.province) addressParts.push(data.address.province);
    if (data.address?.country) addressParts.push(data.address.country);
    
    // Se non c'è indirizzo strutturato, prova altri campi
    if (addressParts.length === 0) {
      if (data.fullAddress) addressParts.push(data.fullAddress);
      else if (data.streetAddress) addressParts.push(data.streetAddress);
    }
    
    // Aggiungi città/provincia custom
    if (addressParts.length === 0 || !data.address?.city) {
      if (data.customCity) addressParts.push(data.customCity);
      if (data.customProvince) addressParts.push(data.customProvince);
    }
    
    // Fallback alla zona
    if (addressParts.length === 0) {
      if (data.zoneName) addressParts.push(data.zoneName);
      // Ultimo fallback: nome ristorante + "Italia"
      if (data.name) addressParts.push(data.name + ', Italia');
    }
    
    const fullAddress = addressParts.join(', ');
    console.log('📍 [Distance] Restaurant full address:', fullAddress);
    
    return fullAddress || null;
  } catch (error) {
    console.error('❌ [Distance] Error getting restaurant address:', error);
    return null;
  }
}
