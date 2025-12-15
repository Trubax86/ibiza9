import { useState, useEffect } from 'react';
import { X, MapPin, Save } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, updateDoc } from 'firebase/firestore';

interface Zone {
  id: string;
  name: string;
  city?: string;
  region?: string;
}

interface EditRestaurantDialogProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: {
    id: string;
    name: string;
    zoneId?: string;
    zoneName?: string;
    customCity?: string;
    customProvince?: string;
  } | null;
  onSave: () => void;
}

export default function EditRestaurantDialog({ isOpen, onClose, restaurant, onSave }: EditRestaurantDialogProps) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Zona di appartenenza (per ZoneManager)
  const [selectedZoneId, setSelectedZoneId] = useState('');
  
  // Zona operativa (obbligatoria)
  const [manualCity, setManualCity] = useState('');
  const [manualProvince, setManualProvince] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadZones();
      if (restaurant) {
        setSelectedZoneId(restaurant.zoneId || '');
        setManualCity(restaurant.customCity || '');
        setManualProvince(restaurant.customProvince || '');
      }
    }
  }, [isOpen, restaurant]);

  const loadZones = async () => {
    setLoading(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      const zonesSnapshot = await getDocs(collection(db, 'zones'));
      const zonesData = zonesSnapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name,
        city: doc.data().city,
        region: doc.data().region,
      }));
      setZones(zonesData.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error('Error loading zones:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!restaurant) return;
    
    // Validazione: Area Operativa obbligatoria
    if (!manualCity || manualCity.trim() === '') {
      alert('⚠️ Area Operativa obbligatoria!\n\nDevi specificare almeno la Città per rendere il ristorante visibile agli utenti.');
      return;
    }
    
    setSaving(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const selectedZone = zones.find(z => z.id === selectedZoneId);
      
      const updateData: any = {
        updatedAt: new Date(),
      };
      
      // Zona di appartenenza
      if (selectedZoneId && selectedZone) {
        updateData.zoneId = selectedZoneId;
        updateData.zoneName = selectedZone.name;
      } else {
        updateData.zoneId = null;
        updateData.zoneName = null;
      }
      
      // Zona operativa (obbligatoria)
      updateData.customCity = manualCity.trim();
      updateData.customProvince = manualProvince.trim() || null;
      
      await updateDoc(doc(db, 'restaurants', restaurant.id), updateData);
      
      onSave();
      onClose();
    } catch (error) {
      console.error('Error updating restaurant:', error);
      alert('Errore durante il salvataggio');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !restaurant) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-orange-500 to-orange-600 p-6 text-white rounded-t-2xl">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
          
          <h2 className="text-xl font-bold">Modifica Zone - {restaurant.name}</h2>
          <p className="text-sm text-white/80 mt-1">Configura zona di appartenenza e area operativa</p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
              <p className="text-gray-500 mt-4">Caricamento zone...</p>
            </div>
          ) : (
            <>
              {/* Zona di Appartenenza */}
              <div className="border-2 border-blue-200 rounded-xl p-4 bg-blue-50/30">
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="w-5 h-5 text-blue-600" />
                  <h3 className="font-semibold text-gray-900">Zona di Appartenenza</h3>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  Seleziona la zona dove si trova fisicamente il ristorante. Questa zona determina quale <strong>Zone Manager</strong> riceverà gli ordini.
                </p>
                
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Seleziona Zona *
                </label>
                <select
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Nessuna zona assegnata</option>
                  {zones.map(zone => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} {zone.city && `(${zone.city})`} {zone.region && `- ${zone.region}`}
                    </option>
                  ))}
                </select>
                
                {selectedZoneId && (
                  <div className="mt-3 p-3 bg-blue-100 rounded-lg">
                    <p className="text-sm text-blue-800">
                      ✓ Gli ordini di questo ristorante saranno visibili al Zone Manager di <strong>{zones.find(z => z.id === selectedZoneId)?.name}</strong>
                    </p>
                  </div>
                )}
              </div>

              {/* Zona Operativa Manuale */}
              <div className="border-2 border-purple-200 rounded-xl p-4 bg-purple-50/30">
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="w-5 h-5 text-purple-600" />
                  <h3 className="font-semibold text-gray-900">Area Operativa *</h3>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  <strong>⚠️ Obbligatorio:</strong> Specifica l'area geografica del ristorante. Gli utenti vedranno questo ristorante quando cercano attività vicine alla loro posizione.
                </p>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Città *
                    </label>
                    <input
                      type="text"
                      value={manualCity}
                      onChange={(e) => setManualCity(e.target.value)}
                      placeholder="Es: Itri"
                      className="w-full px-4 py-3 border-2 border-purple-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Provincia (Opzionale)
                    </label>
                    <input
                      type="text"
                      value={manualProvince}
                      onChange={(e) => setManualProvince(e.target.value)}
                      placeholder="Es: Latina"
                      className="w-full px-4 py-3 border-2 border-purple-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  
                  {manualCity && (
                    <div className="mt-3 p-3 bg-purple-100 rounded-lg">
                      <p className="text-sm text-purple-800">
                        🏙️ Area operativa: <strong>{manualCity}{manualProvince && ` (${manualProvince})`}</strong>
                      </p>
                      <p className="text-xs text-purple-600 mt-1">
                        ✓ Gli utenti in questa zona vedranno questo ristorante
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Info Box */}
              <div className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-xl p-4 border-2 border-orange-200">
                <h4 className="font-semibold text-gray-900 mb-2">ℹ️ Differenza tra le due zone</h4>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 font-bold">•</span>
                    <span><strong>Zona di Appartenenza:</strong> Determina quale Zone Manager gestisce questo ristorante e riceve gli ordini</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-600 font-bold">•</span>
                    <span><strong>Area Operativa:</strong> Determina la visibilità del ristorante agli utenti. Gli utenti vedranno solo i ristoranti nella loro zona geografica</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-orange-600 font-bold">⚠️</span>
                    <span><strong>Importante:</strong> Senza Area Operativa, il ristorante NON sarà visibile agli utenti!</span>
                  </li>
                </ul>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
          >
            Annulla
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="flex-1 py-3 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                Salvataggio...
              </>
            ) : (
              <>
                <Save size={20} />
                Salva Modifiche
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
