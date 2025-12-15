import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, MapPin, Phone, Mail, Wrench, MessageCircle, Instagram, Facebook, ShoppingCart, Send, Play, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getFirestore, doc, getDoc, collection, getDocs, query, where, onSnapshot } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { useLanguage } from '../i18n/LanguageContext';
import { useCart } from '../context/CartContext';
import ServiceCartPanel from '../components/ServiceCartPanel';
import { useTheme } from '../context/ThemeContext';

// Placeholder images for services without images
const placeholderImages = [
  'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800',
  'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800',
  'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800',
  'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800',
];

const getPlaceholderImage = (id: string): string => {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return placeholderImages[hash % placeholderImages.length];
};

interface ServiceProvider {
  id: string;
  serviceName: string;
  firstName: string;
  lastName: string;
  serviceType: string;
  customServiceType?: string;
  serviceDescription?: string;
  hourlyRate?: number;
  rating: number;
  totalJobs: number;
  zoneName?: string;
  phone?: string;
  email?: string;
  profilePhoto?: string;
  heroImage?: string;
  cardImage?: string;
  isActive: boolean;
  acceptsCash: boolean;
  // Privacy settings
  showPhone?: boolean;
  showWhatsApp?: boolean;
  showEmail?: boolean;
  instagramUrl?: string;
  facebookUrl?: string;
  showInstagram?: boolean;
  showFacebook?: boolean;
}

interface ServiceListing {
  id: string;
  title: string;
  description: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  images: string[];
  videos: string[];
  isActive: boolean;
}

export default function ServiceDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const { addServiceItem, getServiceItemCount } = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [listings, setListings] = useState<ServiceListing[]>([]);
  const [addedToCart, setAddedToCart] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<ServiceListing | null>(null);
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [showInactiveDialog, setShowInactiveDialog] = useState(false);

  const handleAddToCart = (item: Parameters<typeof addServiceItem>[0]) => {
    addServiceItem(item);
    setAddedToCart(item.serviceId);
    setTimeout(() => setAddedToCart(null), 2000);
  };

  useEffect(() => {
    loadServiceProvider();
  }, [id]);

  // Real-time listener for isActive changes
  useEffect(() => {
    if (!id) return;

    let unsubscribe: (() => void) | null = null;

    const setupListener = async () => {
      try {
        let app;
        try {
          app = getApp();
        } catch {
          return;
        }
        const db = getFirestore(app);

        // Listen to service provider document for isActive changes
        unsubscribe = onSnapshot(doc(db, 'serviceProviders', id), (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            const newIsActive = data.isActive !== false;
            
            setProvider(prev => {
              // Show dialog if provider becomes inactive while user is viewing
              if (prev && prev.isActive && !newIsActive) {
                setShowInactiveDialog(true);
              }
              return prev ? { ...prev, isActive: newIsActive } : null;
            });
          }
        });
      } catch (error) {
        console.error('Error setting up real-time listener:', error);
      }
    };

    setupListener();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [id]);

  const loadServiceProvider = async () => {
    if (!id) return;
    
    try {
      let app;
      try {
        app = getApp();
      } catch (error) {
        const { initializeFirebase } = await import('../services/firebaseAuth');
        await initializeFirebase();
        app = getApp();
      }

      const db = getFirestore(app);
      
      // Carica dati service provider dalla collection pubblica
      const providerDoc = await getDoc(doc(db, 'serviceProviders', id));
      
      if (providerDoc.exists()) {
        const data = providerDoc.data();
        setProvider({
          id: providerDoc.id,
          serviceName: data.serviceName || `${data.firstName} ${data.lastName}`,
          firstName: data.firstName || '',
          lastName: data.lastName || '',
          serviceType: data.serviceType || 'other',
          customServiceType: data.customServiceType,
          serviceDescription: data.serviceDescription,
          hourlyRate: data.hourlyRate,
          rating: data.rating || 0,
          totalJobs: data.totalJobs || 0,
          zoneName: data.zoneName,
          phone: data.phone || data.phoneNumber,
          email: data.email,
          profilePhoto: data.profilePhoto,
          heroImage: data.heroImage,
          cardImage: data.cardImage,
          isActive: data.isActive !== false,
          acceptsCash: data.acceptsCash !== false,
          // Privacy settings (default to true if not set)
          showPhone: data.showPhone !== false,
          showWhatsApp: data.showWhatsApp !== false,
          showEmail: data.showEmail !== false,
          instagramUrl: data.instagramUrl,
          facebookUrl: data.facebookUrl,
          showInstagram: data.showInstagram === true,
          showFacebook: data.showFacebook === true,
        });
        
        // Carica annunci/servizi del provider
        try {
          const listingsQuery = query(
            collection(db, 'serviceListings'),
            where('providerId', '==', id),
            where('isActive', '==', true)
          );
          const listingsSnapshot = await getDocs(listingsQuery);
          const listingsData: ServiceListing[] = [];
          listingsSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            listingsData.push({
              id: docSnap.id,
              title: data.title,
              description: data.description,
              price: data.price,
              priceType: data.priceType,
              images: data.images || [],
              videos: data.videos || [],
              isActive: data.isActive,
            });
          });
          setListings(listingsData);
        } catch (e) {
          console.log('No listings found:', e);
        }
      }
    } catch (error) {
      console.error('Error loading service provider:', error);
    } finally {
      setLoading(false);
    }
  };

  const getServiceTypeLabel = (type: string) => {
    const serviceTypes: Record<string, string> = {
      plumber: 'Idraulico',
      electrician: 'Elettricista',
      mason: 'Muratore',
      painter: 'Imbianchino',
      gardener: 'Giardiniere',
      mechanic: 'Meccanico',
      carpenter: 'Falegname',
      chef: 'Chef a Domicilio',
      personal_trainer: 'Personal Trainer',
      beautician: 'Estetista',
      hairdresser: 'Parrucchiere',
      dj: 'DJ',
      musician: 'Musicista',
      dancer: 'Ballerino',
      photographer: 'Fotografo',
      videomaker: 'Videomaker',
      babysitter: 'Babysitter',
      caregiver: 'Badante',
      pet_sitter: 'Dog Sitter',
      roadside_assistance: 'Soccorso Stradale',
      other: provider?.customServiceType || 'Servizio',
    };
    return serviceTypes[type] || type;
  };

  const handleContact = (method: 'phone' | 'whatsapp' | 'email') => {
    if (!provider) return;
    
    switch (method) {
      case 'phone':
        if (provider.phone) window.location.href = `tel:${provider.phone}`;
        break;
      case 'whatsapp':
        if (provider.phone) {
          const cleanPhone = provider.phone.replace(/\D/g, '');
          const whatsappMsg = encodeURIComponent((t.serviceProviderDashboard as any)?.whatsappMessage || 'Hi, I saw your profile on Ibiza and would like information about your services.');
          window.open(`https://wa.me/${cleanPhone}?text=${whatsappMsg}`, '_blank');
        }
        break;
      case 'email':
        if (provider.email) window.location.href = `mailto:${provider.email}?subject=${encodeURIComponent((t.serviceProviderDashboard as any)?.emailSubject || 'Service information request')}`;
        break;
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center h-screen ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="text-center">
          <div className={`animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4 ${isDark ? 'border-amber-500' : 'border-blue-500'}`}></div>
          <div className={`text-xl ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{t.common.loading}</div>
        </div>
      </div>
    );
  }

  if (!provider) {
    return (
      <div className={`flex items-center justify-center h-screen ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="text-center">
          <Wrench className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
          <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>{(t.serviceProviderDashboard as any)?.serviceNotFound || 'Service not found'}</h2>
          <p className={`mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{(t.serviceProviderDashboard as any)?.serviceNotAvailable || 'The requested service does not exist or is no longer available.'}</p>
          <button
            onClick={() => navigate('/app')}
            className={`px-6 py-2 rounded-lg ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
          >
            {(t.serviceProviderDashboard as any)?.backToHome || 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Hero Header - Same structure as Restaurant */}
      <div className={`relative h-64 ${isDark ? 'bg-gray-800' : 'bg-gray-300'}`}>
        {provider.heroImage ? (
          <img src={provider.heroImage} alt={provider.serviceName} className="w-full h-full object-cover" />
        ) : provider.cardImage ? (
          <img src={provider.cardImage} alt={provider.serviceName} className="w-full h-full object-cover" />
        ) : (
          <img src={getPlaceholderImage(provider.id)} alt={provider.serviceName} className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        
        {/* Back button */}
        <button
          onClick={() => navigate('/app')}
          className={`absolute top-4 left-4 p-2 rounded-full shadow-lg transition-colors ${isDark ? 'bg-gray-800/90 hover:bg-gray-800 text-white' : 'bg-white/90 hover:bg-white'}`}
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        
        {/* Service info overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
          <div className="flex items-start gap-4">
            {/* Profile Photo */}
            {provider.profilePhoto ? (
              <img src={provider.profilePhoto} alt={provider.serviceName} className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow-lg flex-shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-blue-100 border-2 border-white shadow-lg flex items-center justify-center flex-shrink-0">
                <Wrench className="w-8 h-8 text-blue-500" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold mb-1">{provider.serviceName}</h1>
              <p className="text-white/80 mb-2">{getServiceTypeLabel(provider.serviceType)}</p>
              <div className="flex items-center space-x-4 text-sm">
                <div className="flex items-center space-x-1">
                  <Star className="w-4 h-4 text-yellow-400 fill-current" />
                  <span>{provider.rating.toFixed(1)}</span>
                  <span className="text-white/60">({provider.totalJobs})</span>
                </div>
                {provider.zoneName && (
                  <div className="flex items-center space-x-1">
                    <MapPin className="w-4 h-4" />
                    <span>{provider.zoneName}</span>
                  </div>
                )}
                {provider.hourlyRate && (
                  <div className="flex items-center space-x-1">
                    <span className="font-bold">€{provider.hourlyRate}/h</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Info bar */}
      <div className={`border-b px-6 py-3 flex items-center justify-between ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white'}`}>
        <div className={`text-sm flex items-center gap-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
          {provider.isActive ? (
            <span className="flex items-center gap-1 text-green-500">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              {(t.serviceProviderDashboard as any)?.available || 'Available'}
            </span>
          ) : (
            <span className="flex items-center gap-1 text-red-500 font-medium">
              <span className="w-2 h-2 bg-red-500 rounded-full"></span>
              {(t.serviceProviderDashboard as any)?.unavailable || 'Unavailable'}
            </span>
          )}
          {provider.acceptsCash && (
            <span>💵 {(t.serviceProviderDashboard as any)?.acceptsCashPayment || 'Accepts cash'}</span>
          )}
          <span>💳 {(t.serviceProviderDashboard as any)?.cardPayment || 'Card payment'}</span>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
        {/* Service Description */}
        {provider.serviceDescription && (
          <div className={`rounded-xl shadow-sm p-6 mb-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
            <h3 className={`font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>{(t.serviceProviderDashboard as any)?.description || 'Description'}</h3>
            <p className={`whitespace-pre-wrap ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{provider.serviceDescription}</p>
          </div>
        )}

        {/* Contact Buttons */}
        <div data-contact-section className={`rounded-xl shadow-sm p-6 mb-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>{(t.serviceProviderDashboard as any)?.contact || 'Contact'} {provider.firstName || provider.serviceName}</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {provider.phone && provider.showPhone && (
              <button
                onClick={() => handleContact('phone')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Phone className="w-5 h-5" />
                {(t.serviceProviderDashboard as any)?.call || 'Call'}
              </button>
            )}
            {provider.phone && provider.showWhatsApp && (
              <button
                onClick={() => handleContact('whatsapp')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                WhatsApp
              </button>
            )}
            {provider.email && provider.showEmail && (
              <button
                onClick={() => handleContact('email')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                <Mail className="w-5 h-5" />
                Email
              </button>
            )}
            {provider.instagramUrl && provider.showInstagram && (
              <button
                onClick={() => window.open(provider.instagramUrl, '_blank')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 transition-colors"
              >
                <Instagram className="w-5 h-5" />
                Instagram
              </button>
            )}
            {provider.facebookUrl && provider.showFacebook && (
              <button
                onClick={() => window.open(provider.facebookUrl, '_blank')}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors"
              >
                <Facebook className="w-5 h-5" />
                Facebook
              </button>
            )}
          </div>
        </div>

        {/* Service Listings - Like Restaurant Menu */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="font-semibold text-gray-900 mb-4">🛠️ {(t.serviceProviderDashboard as any)?.availableServices || 'Available Services'}</h3>
          
          {listings.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {listings.map((listing) => (
                <div 
                  key={listing.id} 
                  className={`border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow bg-white cursor-pointer ${!provider.isActive ? 'opacity-60' : ''}`}
                  onClick={() => {
                    if (!provider.isActive) {
                      setShowInactiveDialog(true);
                      return;
                    }
                    setSelectedListing(listing);
                    setCurrentMediaIndex(0);
                    setIsVideoPlaying(false);
                  }}
                >
                  <div className="relative">
                    {listing.images[0] ? (
                      <img src={listing.images[0]} alt={listing.title} className={`w-full h-40 object-cover ${!provider.isActive ? 'grayscale' : ''}`} />
                    ) : (
                      <div className="w-full h-40 bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center">
                        <Wrench className="w-12 h-12 text-blue-400" />
                      </div>
                    )}
                    {/* Media count badges */}
                    <div className="absolute top-2 left-2 flex gap-1">
                      {listing.images.length > 1 && (
                        <span className="px-2 py-1 bg-black/60 backdrop-blur-sm text-white text-xs rounded-full flex items-center gap-1">
                          📷 {listing.images.length}
                        </span>
                      )}
                      {listing.videos && listing.videos.length > 0 && (
                        <span className="px-2 py-1 bg-red-500/80 backdrop-blur-sm text-white text-xs rounded-full flex items-center gap-1">
                          🎬 {listing.videos.length}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4">
                    <h4 className="font-semibold text-gray-900 text-lg">{listing.title}</h4>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{listing.description}</p>
                    <div className="mt-4 flex items-center justify-between">
                      <div>
                        <span className="text-xl font-bold text-blue-600">
                          €{listing.price}
                        </span>
                        <span className="text-sm text-gray-500 ml-1">
                          {listing.priceType === 'hourly' && ((t.serviceProviderDashboard as any)?.perHour || '/hour')}
                          {listing.priceType === 'starting_from' && ` ${(t.serviceProviderDashboard as any)?.startingFrom || '(from)'}`}
                          {listing.priceType === 'fixed' && ` ${(t.serviceProviderDashboard as any)?.fixedPrice || '(fixed)'}`}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!provider.isActive) {
                            setShowInactiveDialog(true);
                            return;
                          }
                          handleAddToCart({
                            serviceId: listing.id,
                            serviceName: provider.serviceName,
                            providerId: provider.id,
                            providerName: provider.serviceName,
                            title: listing.title,
                            description: listing.description,
                            price: listing.price,
                            priceType: listing.priceType,
                            hours: 1,
                            image: listing.images[0],
                          });
                        }}
                        disabled={!provider.isActive}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors font-medium ${
                          !provider.isActive
                            ? 'bg-gray-400 text-white cursor-not-allowed'
                            : addedToCart === listing.id 
                              ? 'bg-green-600 text-white' 
                              : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <ShoppingCart className="w-4 h-4" />
                        {addedToCart === listing.id ? ((t.serviceProviderDashboard as any)?.added || 'Added!') : ((t.serviceProviderDashboard as any)?.add || 'Add')}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Default service card when no listings exist */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow bg-white ${!provider.isActive ? 'opacity-60' : ''}`}>
                <div className={`w-full h-40 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center ${!provider.isActive ? 'grayscale' : ''}`}>
                  <Wrench className="w-16 h-16 text-white" />
                </div>
                <div className="p-4">
                  <h4 className="font-semibold text-gray-900 text-lg">{getServiceTypeLabel(provider.serviceType)}</h4>
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                    {provider.serviceDescription || `${(t.serviceProviderDashboard as any)?.professionalService || 'Professional service of'} ${getServiceTypeLabel(provider.serviceType).toLowerCase()}`}
                  </p>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      {provider.hourlyRate ? (
                        <>
                          <span className="text-xl font-bold text-blue-600">€{provider.hourlyRate}</span>
                          <span className="text-sm text-gray-500 ml-1">{(t.serviceProviderDashboard as any)?.perHour || '/hour'}</span>
                        </>
                      ) : (
                        <span className="text-sm text-gray-500">{(t.serviceProviderDashboard as any)?.priceToAgree || 'Price to be agreed'}</span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        if (!provider.isActive) {
                          setShowInactiveDialog(true);
                          return;
                        }
                        handleAddToCart({
                          serviceId: `default_${provider.id}`,
                          serviceName: provider.serviceName,
                          providerId: provider.id,
                          providerName: provider.serviceName,
                          title: getServiceTypeLabel(provider.serviceType),
                          description: provider.serviceDescription || `Servizio di ${getServiceTypeLabel(provider.serviceType).toLowerCase()}`,
                          price: provider.hourlyRate || 0,
                          priceType: 'hourly',
                          hours: 1,
                        });
                      }}
                      disabled={!provider.isActive}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors font-medium ${
                        !provider.isActive
                          ? 'bg-gray-400 text-white cursor-not-allowed'
                          : addedToCart === `default_${provider.id}` 
                            ? 'bg-green-600 text-white' 
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      <ShoppingCart className="w-4 h-4" />
                      {addedToCart === `default_${provider.id}` ? ((t.serviceProviderDashboard as any)?.added || 'Added!') : ((t.serviceProviderDashboard as any)?.add || 'Add')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Contact via Ibiza Button - Fixed at bottom */}
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-lg z-40">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-gray-600">{(t.serviceProviderDashboard as any)?.contactVia || 'Contact via'}</p>
              <p className="font-bold text-gray-900">Ibiza at Your Service</p>
            </div>
            <button
              onClick={() => {
                if (!provider.isActive) {
                  setShowInactiveDialog(true);
                } else {
                  setIsCartOpen(true);
                }
              }}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl transition-all font-medium shadow-lg ${
                provider.isActive 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700'
                  : 'bg-gray-400 text-white cursor-not-allowed'
              }`}
            >
              <Send className="w-5 h-5" />
              {(t.serviceProviderDashboard as any)?.requestService || 'Request Service'}
              {getServiceItemCount() > 0 && (
                <span className="ml-1 px-2 py-0.5 bg-white/20 rounded-full text-sm">
                  {getServiceItemCount()}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Service Cart Panel */}
      {isCartOpen && (
        <ServiceCartPanel onClose={() => setIsCartOpen(false)} />
      )}

      {/* Listing Detail Dialog with Media Gallery */}
      {selectedListing && (
        <div 
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
          onClick={() => {
            setSelectedListing(null);
            setCurrentMediaIndex(0);
            setIsVideoPlaying(false);
          }}
        >
          <div 
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Media Gallery */}
            {(() => {
              const allMedia = [
                ...(selectedListing.images || []).map(url => ({ type: 'image' as const, url })),
                ...(selectedListing.videos || []).map(url => ({ type: 'video' as const, url })),
              ];
              const currentMedia = allMedia[currentMediaIndex];
              const hasMultipleMedia = allMedia.length > 1;

              return (
                <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700">
                  {/* Close Button */}
                  <button
                    onClick={() => {
                      setSelectedListing(null);
                      setCurrentMediaIndex(0);
                      setIsVideoPlaying(false);
                    }}
                    className="absolute top-4 right-4 z-20 w-10 h-10 bg-black/30 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/50 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  {/* Media Display */}
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {allMedia.length > 0 ? (
                      <>
                        {currentMedia?.type === 'image' ? (
                          <img
                            src={currentMedia.url}
                            alt={selectedListing.title}
                            className="w-full h-full object-cover"
                          />
                        ) : currentMedia?.type === 'video' ? (
                          <div className="relative w-full h-full bg-black">
                            <video
                              src={currentMedia.url}
                              className="w-full h-full object-contain"
                              controls={isVideoPlaying}
                              onClick={(e) => {
                                const video = e.currentTarget;
                                if (video.paused) {
                                  video.play();
                                  setIsVideoPlaying(true);
                                } else {
                                  video.pause();
                                  setIsVideoPlaying(false);
                                }
                              }}
                              onEnded={() => setIsVideoPlaying(false)}
                            />
                            {!isVideoPlaying && (
                              <div 
                                className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                                onClick={(e) => {
                                  const video = e.currentTarget.previousElementSibling as HTMLVideoElement;
                                  if (video) {
                                    video.play();
                                    setIsVideoPlaying(true);
                                  }
                                }}
                              >
                                <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center shadow-lg">
                                  <Play className="w-8 h-8 text-blue-600 ml-1" />
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Wrench className="w-16 h-16 text-white/50" />
                          </div>
                        )}

                        {/* Navigation Arrows */}
                        {hasMultipleMedia && (
                          <>
                            <button
                              onClick={() => {
                                setCurrentMediaIndex((prev) => (prev === 0 ? allMedia.length - 1 : prev - 1));
                                setIsVideoPlaying(false);
                              }}
                              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/30 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/50 transition-colors"
                            >
                              <ChevronLeft className="w-6 h-6" />
                            </button>
                            <button
                              onClick={() => {
                                setCurrentMediaIndex((prev) => (prev === allMedia.length - 1 ? 0 : prev + 1));
                                setIsVideoPlaying(false);
                              }}
                              className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/30 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/50 transition-colors"
                            >
                              <ChevronRight className="w-6 h-6" />
                            </button>
                          </>
                        )}

                        {/* Media Counter */}
                        {hasMultipleMedia && (
                          <div className="absolute top-4 left-4 px-3 py-1.5 bg-black/50 backdrop-blur-sm rounded-full text-white text-sm font-medium">
                            {currentMediaIndex + 1} / {allMedia.length}
                          </div>
                        )}

                        {/* Video Badge */}
                        {currentMedia?.type === 'video' && (
                          <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-red-500/80 backdrop-blur-sm rounded-full text-white text-sm font-medium flex items-center gap-1">
                            🎬 Video
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Wrench className="w-16 h-16 text-white/50" />
                      </div>
                    )}
                  </div>

                  {/* Thumbnails */}
                  {allMedia.length > 1 && (
                    <div className="flex gap-2 p-3 overflow-x-auto bg-black/20">
                      {allMedia.map((media, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setCurrentMediaIndex(idx);
                            setIsVideoPlaying(false);
                          }}
                          className={`flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                            idx === currentMediaIndex 
                              ? 'border-white scale-105' 
                              : 'border-transparent opacity-60 hover:opacity-100'
                          }`}
                        >
                          {media.type === 'image' ? (
                            <img src={media.url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-black/60 flex items-center justify-center">
                              <Play className="w-4 h-4 text-white" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Content */}
            <div className="p-6 overflow-y-auto max-h-[40vh]">
              {/* Title and Price */}
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">{selectedListing.title}</h2>
                  {provider && (
                    <p className="text-gray-600 flex items-center gap-1 mt-1">
                      <span className="text-sm">di</span>
                      <span className="font-medium text-blue-600">{provider.serviceName}</span>
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-emerald-600">
                    €{selectedListing.price}
                    {selectedListing.priceType === 'hourly' && <span className="text-base font-normal">/h</span>}
                  </div>
                  <div className="text-xs text-gray-500">
                    {selectedListing.priceType === 'hourly' && 'all\'ora'}
                    {selectedListing.priceType === 'fixed' && 'prezzo fisso'}
                    {selectedListing.priceType === 'starting_from' && 'prezzo base'}
                  </div>
                </div>
              </div>

              {/* Description */}
              {selectedListing.description && (
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-900 mb-2">📝 Descrizione</h3>
                  <p className="text-gray-700 whitespace-pre-wrap">{selectedListing.description}</p>
                </div>
              )}

              {/* Add to Cart Button */}
              <button
                onClick={() => {
                  if (provider) {
                    handleAddToCart({
                      serviceId: selectedListing.id,
                      serviceName: provider.serviceName,
                      providerId: provider.id,
                      providerName: provider.serviceName,
                      title: selectedListing.title,
                      description: selectedListing.description,
                      price: selectedListing.price,
                      priceType: selectedListing.priceType,
                      hours: 1,
                      image: selectedListing.images[0],
                    });
                    setSelectedListing(null);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg"
              >
                <ShoppingCart className="w-5 h-5" />
                {(t.serviceProviderDashboard as any)?.addToCart || 'Aggiungi al carrello'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inactive Service Dialog */}
      {showInactiveDialog && (
        <div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowInactiveDialog(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <X className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {(t.serviceProviderDashboard as any)?.serviceUnavailable || 'Service Unavailable'}
            </h3>
            <p className="text-gray-600 mb-6">
              {(t.serviceProviderDashboard as any)?.serviceUnavailableMessage || 'This service is not currently available'}
            </p>
            <button
              onClick={() => setShowInactiveDialog(false)}
              className="w-full px-4 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
            >
              {(t.serviceProviderDashboard as any)?.ok || 'OK'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
