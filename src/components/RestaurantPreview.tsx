/**
 * RestaurantPreview - Anteprima dell'attività come la vedono gli utenti
 * Con possibilità di modifica immagini (hero e card)
 */

import { useState, useRef } from 'react';
import { Star, Clock, MapPin, Edit2, Camera, Check, Info } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useLanguage } from '../i18n/LanguageContext';

interface RestaurantData {
  id: string;
  name: string;
  description?: string;
  cuisine: string[];
  rating: number;
  totalReviews: number;
  deliveryTime: string;
  deliveryFee: number;
  minimumOrder: number;
  heroImage?: string;
  cardImage?: string;
  logo?: string;
  address?: string;
  zoneName?: string;
}

interface RestaurantPreviewProps {
  restaurant: RestaurantData;
  onUpdate?: (updatedData: Partial<RestaurantData>) => void;
}

// Dimensioni consigliate per le immagini
const IMAGE_GUIDELINES = {
  hero: {
    width: 1200,
    height: 400,
    ratio: '3:1',
    description: 'Immagine banner in alto nella pagina del ristorante',
  },
  card: {
    width: 400,
    height: 300,
    ratio: '4:3',
    description: 'Immagine che appare nelle card della home',
  },
  logo: {
    width: 200,
    height: 200,
    ratio: '1:1',
    description: 'Logo circolare del ristorante',
  },
};

export default function RestaurantPreview({ restaurant, onUpdate }: RestaurantPreviewProps) {
  const { t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [previewImages, setPreviewImages] = useState({
    heroImage: restaurant.heroImage || '',
    cardImage: restaurant.cardImage || '',
    logo: restaurant.logo || '',
  });
  
  const heroInputRef = useRef<HTMLInputElement>(null);
  const cardInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Immagini placeholder
  const defaultHeroImage = 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&h=400&fit=crop';
  const defaultCardImage = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=400&h=300&fit=crop';
  const defaultLogo = 'https://images.unsplash.com/photo-1567521464027-f127ff144326?w=200&h=200&fit=crop';

  const handleImageUpload = async (file: File, type: 'heroImage' | 'cardImage' | 'logo') => {
    if (!file) return;
    
    try {
      setUploading(type);
      
      const app = getApp();
      const storage = getStorage(app);
      const db = getFirestore(app);
      
      // Upload immagine
      const storageRef = ref(storage, `restaurants/${restaurant.id}/${type}_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      
      // Aggiorna Firestore
      await updateDoc(doc(db, 'restaurants', restaurant.id), {
        [type]: downloadURL,
      });
      
      // Aggiorna stato locale
      setPreviewImages(prev => ({ ...prev, [type]: downloadURL }));
      
      if (onUpdate) {
        onUpdate({ [type]: downloadURL });
      }
      
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Errore durante il caricamento dell\'immagine');
    } finally {
      setUploading(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'heroImage' | 'cardImage' | 'logo') => {
    const file = e.target.files?.[0];
    if (file) {
      // Verifica dimensione (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('L\'immagine deve essere inferiore a 5MB');
        return;
      }
      handleImageUpload(file, type);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header con toggle modifica */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">🏪 {t.restaurant.myStore2}</h2>
          <p className="text-gray-600">{t.restaurant.previewDescription}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Info className="w-5 h-5" />
            <span className="hidden sm:inline">{t.restaurant.imageGuide}</span>
          </button>
          <button
            onClick={() => setIsEditing(!isEditing)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              isEditing
                ? 'bg-green-600 text-white hover:bg-green-700'
                : 'bg-orange-600 text-white hover:bg-orange-700'
            }`}
          >
            {isEditing ? (
              <>
                <Check className="w-5 h-5" />
                <span>{t.restaurant.done}</span>
              </>
            ) : (
              <>
                <Edit2 className="w-5 h-5" />
                <span>{t.restaurant.edit}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Guida dimensioni immagini */}
      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <h3 className="font-bold text-blue-800 mb-3 flex items-center gap-2">
            <Camera className="w-5 h-5" />
            {t.restaurant.imageGuideTitle}
          </h3>
          <p className="text-sm text-blue-700 mb-4">
            {t.restaurant.imageGuideDesc}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(IMAGE_GUIDELINES).map(([key, guide]) => (
              <div key={key} className="bg-white rounded-lg p-3 border border-blue-100">
                <h4 className="font-semibold text-blue-900 capitalize mb-1">
                  {key === 'heroImage' ? '🖼️ Hero Banner' : key === 'cardImage' ? '🃏 Card Home' : '⭕ Logo'}
                </h4>
                <p className="text-xs text-blue-600 mb-2">{guide.description}</p>
                <div className="flex items-center gap-2 text-sm">
                  <span className="bg-blue-100 px-2 py-1 rounded text-blue-800 font-mono">
                    {guide.width} x {guide.height}px
                  </span>
                  <span className="text-blue-500">({guide.ratio})</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-blue-600 mt-3">
            💡 {t.restaurant.imageTip}
          </p>
        </div>
      )}

      {/* Anteprima Card (come appare nella home) */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-semibold text-gray-700">📱 {t.restaurant.homePreview}</h3>
        </div>
        <div className="p-6">
          <div className="max-w-sm mx-auto">
            <div className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow relative">
              {/* Card Image */}
              <div className="relative h-40">
                <img
                  src={previewImages.cardImage || defaultCardImage}
                  alt={restaurant.name}
                  className="w-full h-full object-cover"
                />
                {isEditing && (
                  <button
                    onClick={() => cardInputRef.current?.click()}
                    disabled={uploading === 'cardImage'}
                    className="absolute inset-0 bg-black/50 flex items-center justify-center text-white hover:bg-black/60 transition-colors"
                  >
                    {uploading === 'cardImage' ? (
                      <div className="animate-spin w-8 h-8 border-4 border-white border-t-transparent rounded-full" />
                    ) : (
                      <div className="flex flex-col items-center">
                        <Camera className="w-8 h-8 mb-2" />
                        <span className="text-sm">{t.restaurant.changeCardImage}</span>
                        <span className="text-xs opacity-75">400 x 300px {t.restaurant.recommended}</span>
                      </div>
                    )}
                  </button>
                )}
                <input
                  ref={cardInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e, 'cardImage')}
                />
              </div>
              
              {/* Card Content */}
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-bold text-lg">{restaurant.name}</h3>
                  <div className="flex items-center gap-1 bg-green-100 px-2 py-1 rounded-full">
                    <Star className="w-4 h-4 text-green-600 fill-current" />
                    <span className="text-sm font-medium text-green-700">{restaurant.rating.toFixed(1)}</span>
                  </div>
                </div>
                <p className="text-sm text-gray-500 mb-2">
                  {restaurant.cuisine.join(' • ')}
                </p>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {restaurant.deliveryTime}
                  </span>
                  <span>€{restaurant.deliveryFee.toFixed(2)} {t.restaurant.deliveryFee2}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Anteprima Pagina Ristorante (Hero) */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-semibold text-gray-700">🖥️ {t.restaurant.restaurantPagePreview}</h3>
        </div>
        <div className="p-6">
          {/* Hero Section Preview */}
          <div className="rounded-xl overflow-hidden shadow-lg">
            {/* Hero Image */}
            <div className="relative h-48 md:h-64">
              <img
                src={previewImages.heroImage || defaultHeroImage}
                alt={restaurant.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              
              {/* Logo overlay */}
              <div className="absolute bottom-4 left-4 flex items-end gap-4">
                <div className="relative">
                  <img
                    src={previewImages.logo || defaultLogo}
                    alt="Logo"
                    className="w-20 h-20 rounded-full border-4 border-white object-cover shadow-lg"
                  />
                  {isEditing && (
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploading === 'logo'}
                      className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors"
                    >
                      {uploading === 'logo' ? (
                        <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full" />
                      ) : (
                        <Camera className="w-6 h-6" />
                      )}
                    </button>
                  )}
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'logo')}
                  />
                </div>
                <div className="text-white pb-1">
                  <h2 className="text-2xl font-bold">{restaurant.name}</h2>
                  <p className="text-white/80">{restaurant.cuisine.join(' • ')}</p>
                </div>
              </div>
              
              {/* Edit Hero Button */}
              {isEditing && (
                <button
                  onClick={() => heroInputRef.current?.click()}
                  disabled={uploading === 'heroImage'}
                  className="absolute top-4 right-4 bg-white/90 hover:bg-white text-gray-800 px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition-colors"
                >
                  {uploading === 'heroImage' ? (
                    <div className="animate-spin w-5 h-5 border-2 border-gray-800 border-t-transparent rounded-full" />
                  ) : (
                    <>
                      <Camera className="w-5 h-5" />
                      <span>{t.restaurant.changeHeroImage}</span>
                    </>
                  )}
                </button>
              )}
              <input
                ref={heroInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e, 'heroImage')}
              />
            </div>

            {/* Info Bar Preview */}
            <div className="bg-white p-4 flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Star className="w-4 h-4 text-yellow-500 fill-current" />
                <span className="font-medium">{restaurant.rating.toFixed(1)}</span>
                <span className="text-gray-500">({restaurant.totalReviews} {t.restaurant.reviews})</span>
              </div>
              <div className="flex items-center gap-1 text-gray-600">
                <Clock className="w-4 h-4" />
                <span>{restaurant.deliveryTime}</span>
              </div>
              <div className="flex items-center gap-1 text-gray-600">
                <MapPin className="w-4 h-4" />
                <span>{restaurant.zoneName || restaurant.address || 'Zona non specificata'}</span>
              </div>
              <div className="text-gray-600">
                {t.restaurant.deliveryFee2}: €{restaurant.deliveryFee.toFixed(2)} • {t.restaurant.minOrder} €{restaurant.minimumOrder}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Suggerimenti */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-6 border border-orange-100">
        <h3 className="font-bold text-orange-800 mb-3">💡 {t.restaurant.tipsTitle}</h3>
        <ul className="space-y-2 text-sm text-orange-700">
          <li className="flex items-start gap-2">
            <span>📸</span>
            <span>{t.restaurant.tipPhoto}</span>
          </li>
          <li className="flex items-start gap-2">
            <span>🎨</span>
            <span>{t.restaurant.tipHero}</span>
          </li>
          <li className="flex items-start gap-2">
            <span>⭐</span>
            <span>{t.restaurant.tipReviews}</span>
          </li>
          <li className="flex items-start gap-2">
            <span>🕐</span>
            <span>{t.restaurant.tipHours}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
