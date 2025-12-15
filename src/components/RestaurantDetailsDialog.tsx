import { useState } from 'react';
import { X, Copy, Check, Store, MapPin, Phone, Mail, Clock, Star, Key, Edit } from 'lucide-react';
import CoverageMap from './CoverageMap';
import EditRestaurantDialog from './EditRestaurantDialog';
import { useLanguage } from '../i18n/LanguageContext';

interface RestaurantDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdate?: () => void;
  restaurant: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: {
      street?: string;
      streetNumber?: string;
      city?: string;
      postalCode?: string;
    };
    cuisineTypes?: string[];
    cuisineType?: string[];
    openTime?: string;
    closeTime?: string;
    rating?: number;
    totalReviews?: number;
    totalOrders?: number;
    isActive?: boolean;
    isApproved?: boolean;
    inviteCode?: string;
    image?: string;
    createdAt?: any;
    zoneId?: string;
    zoneName?: string;
    customCity?: string;
    customProvince?: string;
    coverageRadius?: number;
  } | null;
}

export default function RestaurantDetailsDialog({ isOpen, onClose, onUpdate, restaurant }: RestaurantDetailsDialogProps) {
  const { t } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);
  const [showEditZones, setShowEditZones] = useState(false);

  if (!isOpen || !restaurant) return null;

  const handleCopyCode = async () => {
    if (restaurant.inviteCode) {
      try {
        await navigator.clipboard.writeText(restaurant.inviteCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } catch (error) {
        console.error('Failed to copy:', error);
      }
    }
  };

  const formatAddress = () => {
    if (!restaurant.address) return t.profileFields.notSpecified;
    const { street, streetNumber, city, postalCode } = restaurant.address;
    const parts = [street, streetNumber, postalCode, city].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : t.profileFields.notSpecified;
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-orange-500 to-orange-600 p-6 text-white rounded-t-2xl">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
          
          <div className="flex items-center gap-4">
            {restaurant.image ? (
              <img 
                src={restaurant.image} 
                alt={restaurant.name} 
                className="w-16 h-16 rounded-xl object-cover border-2 border-white/30"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-white/20 flex items-center justify-center">
                <Store size={32} className="text-white" />
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold">{restaurant.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  restaurant.isActive 
                    ? 'bg-green-400/30 text-green-100' 
                    : 'bg-red-400/30 text-red-100'
                }`}>
                  {restaurant.isActive ? `🟢 ${t.common.active}` : `🔴 ${t.common.inactive}`}
                </span>
                {restaurant.isApproved && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-400/30 text-blue-100">
                    ✓ {t.dialogs.approved}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-orange-50 rounded-xl p-4 text-center">
              <Star className="w-6 h-6 text-orange-500 mx-auto mb-1" />
              <p className="text-2xl font-bold text-gray-900">{restaurant.rating?.toFixed(1) || '0.0'}</p>
              <p className="text-xs text-gray-500">Rating</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">{restaurant.totalReviews || 0}</p>
              <p className="text-xs text-gray-500">{t.common.reviews}</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">{restaurant.totalOrders || 0}</p>
              <p className="text-xs text-gray-500">{t.common.orders}</p>
            </div>
          </div>

          {/* Info */}
          <div className="space-y-3">
            {restaurant.email && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Mail className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <p className="font-medium text-gray-800">{restaurant.email}</p>
                </div>
              </div>
            )}

            {restaurant.phone && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Phone className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">{t.settings.phone}</p>
                  <p className="font-medium text-gray-800">{restaurant.phone}</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <MapPin className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-xs text-gray-500">{t.common.address}</p>
                <p className="font-medium text-gray-800">{formatAddress()}</p>
              </div>
            </div>

            {/* Zona */}
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-gray-500">{t.common.zone}</p>
                <button
                  onClick={() => setShowEditZones(true)}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                >
                  <Edit size={14} />
                  Modifica Zone
                </button>
              </div>
              
              <div className="space-y-2">
                {/* Zona di Appartenenza */}
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-blue-500" />
                  <div>
                    <p className="text-xs text-gray-500">Zona di Appartenenza:</p>
                    {restaurant.zoneName ? (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        📍 {restaurant.zoneName}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Non assegnata</span>
                    )}
                  </div>
                </div>
                
                {/* Area Operativa */}
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-purple-500" />
                  <div className="flex-1">
                    <p className="text-xs text-gray-500">Area Operativa:</p>
                    {restaurant.customCity ? (
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                        🏙️ {restaurant.customCity}{restaurant.customProvince ? ` (${restaurant.customProvince})` : ''}
                      </span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-red-600 font-medium">⚠️ Non specificata</span>
                        <span className="text-xs text-gray-500">(Ristorante non visibile agli utenti)</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {(restaurant.openTime || restaurant.closeTime) && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Clock className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">{t.dialogs.businessHours}</p>
                  <p className="font-medium text-gray-800">
                    {restaurant.openTime || '--:--'} - {restaurant.closeTime || '--:--'}
                  </p>
                </div>
              </div>
            )}

            {(restaurant.cuisineTypes || restaurant.cuisineType) && (restaurant.cuisineTypes || restaurant.cuisineType)!.length > 0 && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 mb-2">{t.dialogs.cuisineType}</p>
                <div className="flex flex-wrap gap-2">
                  {(restaurant.cuisineTypes || restaurant.cuisineType)!.map((type, i) => (
                    <span key={i} className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Mini Mappa Zona di Copertura */}
          {(restaurant.customCity || restaurant.zoneName || restaurant.address?.city) && (
            <div className="border-t pt-4 mt-4">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="w-5 h-5 text-orange-500" />
                <p className="font-semibold text-gray-800">{t.dialogs.coverageArea}</p>
              </div>
              <div className="h-48 rounded-xl overflow-hidden border border-gray-200">
                <CoverageMap
                  city={restaurant.customCity || restaurant.address?.city}
                  province={restaurant.customProvince}
                  zoneName={restaurant.zoneName}
                  radiusKm={restaurant.coverageRadius || 5}
                  restaurantName={restaurant.name}
                />
              </div>
            </div>
          )}

          {/* Invite Code */}
          {restaurant.inviteCode && (
            <div className="border-t pt-4 mt-4">
              <div className="flex items-center gap-2 mb-2">
                <Key className="w-5 h-5 text-orange-500" />
                <p className="font-semibold text-gray-800">{t.profileFields.collaborationCode}</p>
              </div>
              <div className="bg-orange-50 rounded-xl p-4 flex items-center justify-between">
                <code className="text-xl font-mono font-bold text-orange-600 tracking-wider">
                  {restaurant.inviteCode}
                </code>
                <button
                  onClick={handleCopyCode}
                  className="p-2 rounded-lg hover:bg-orange-100 transition-colors"
                  title="Copia codice"
                >
                  {copiedCode ? (
                    <Check size={20} className="text-green-500" />
                  ) : (
                    <Copy size={20} className="text-orange-500" />
                  )}
                </button>
              </div>
              {copiedCode && (
                <p className="text-center text-sm text-green-500 mt-2">
                  ✓ {t.common.copied}!
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className="w-full py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
          >
            {t.common.close}
          </button>
        </div>
      </div>
      
      {/* Edit Zones Dialog */}
      <EditRestaurantDialog
        isOpen={showEditZones}
        onClose={() => setShowEditZones(false)}
        restaurant={restaurant}
        onSave={() => {
          setShowEditZones(false);
          if (onUpdate) onUpdate();
        }}
      />
    </div>
  );
}
