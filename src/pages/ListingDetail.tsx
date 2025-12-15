import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Play, MapPin, Phone, Mail, MessageCircle } from 'lucide-react';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { useLanguage } from '../i18n/LanguageContext';

interface ListingData {
  id: string;
  title: string;
  description: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  category: string;
  images: string[];
  videos: string[];
  providerId: string;
  providerName: string;
  providerEmail?: string;
  providerPhone?: string;
  zoneName?: string;
  isActive: boolean;
  createdAt: any;
}

export default function ListingDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [listing, setListing] = useState<ListingData | null>(null);
  const [providerData, setProviderData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    loadListing();
  }, [id]);

  const loadListing = async () => {
    if (!id) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const listingDoc = await getDoc(doc(db, 'serviceListings', id));
      
      if (listingDoc.exists()) {
        const data = listingDoc.data();
        setListing({
          id: listingDoc.id,
          title: data.title || '',
          description: data.description || '',
          price: data.price || 0,
          priceType: data.priceType || 'fixed',
          category: data.category || '',
          images: data.images || [],
          videos: data.videos || [],
          providerId: data.providerId || '',
          providerName: data.providerName || '',
          providerEmail: data.providerEmail,
          providerPhone: data.providerPhone,
          zoneName: data.zoneName,
          isActive: data.isActive !== false,
          createdAt: data.createdAt,
        });

        // Load provider data for contact info
        if (data.providerId) {
          const providerDoc = await getDoc(doc(db, 'users', data.providerId));
          if (providerDoc.exists()) {
            setProviderData(providerDoc.data());
          }
        }
      }
    } catch (error) {
      console.error('Error loading listing:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Annuncio non trovato</p>
          <button
            onClick={() => navigate(-1)}
            className="text-blue-600 hover:underline"
          >
            Torna indietro
          </button>
        </div>
      </div>
    );
  }

  // Combine images and videos
  const allMedia = [
    ...(listing.images || []).map(url => ({ type: 'image' as const, url })),
    ...(listing.videos || []).map(url => ({ type: 'video' as const, url })),
  ];

  const currentMedia = allMedia[currentMediaIndex];
  const hasMultipleMedia = allMedia.length > 1;

  const goToPrevious = () => {
    setCurrentMediaIndex((prev) => (prev === 0 ? allMedia.length - 1 : prev - 1));
    setIsPlaying(false);
  };

  const goToNext = () => {
    setCurrentMediaIndex((prev) => (prev === allMedia.length - 1 ? 0 : prev + 1));
    setIsPlaying(false);
  };

  const getPriceLabel = () => {
    switch (listing.priceType) {
      case 'hourly':
        return `€${listing.price}/h`;
      case 'fixed':
        return `€${listing.price}`;
      case 'starting_from':
        return `Da €${listing.price}`;
      default:
        return `€${listing.price}`;
    }
  };

  const handleVideoClick = (videoElement: HTMLVideoElement) => {
    if (videoElement.paused) {
      videoElement.play();
      setIsPlaying(true);
    } else {
      videoElement.pause();
      setIsPlaying(false);
    }
  };

  const phone = providerData?.phone || providerData?.phoneNumber || listing.providerPhone;
  const email = providerData?.email || listing.providerEmail;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 text-white">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Indietro</span>
          </button>
        </div>
      </div>

      {/* Media Gallery */}
      <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700">
        <div className="max-w-4xl mx-auto">
          <div className="relative aspect-[16/9] md:aspect-[2/1] overflow-hidden">
            {allMedia.length > 0 ? (
              <>
                {currentMedia?.type === 'image' ? (
                  <img
                    src={currentMedia.url}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                ) : currentMedia?.type === 'video' ? (
                  <div className="relative w-full h-full bg-black">
                    <video
                      src={currentMedia.url}
                      className="w-full h-full object-contain"
                      controls={isPlaying}
                      onClick={(e) => handleVideoClick(e.currentTarget)}
                      onEnded={() => setIsPlaying(false)}
                    />
                    {!isPlaying && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                           onClick={(e) => {
                             const video = e.currentTarget.previousElementSibling as HTMLVideoElement;
                             if (video) handleVideoClick(video);
                           }}>
                        <div className="w-20 h-20 bg-white/90 rounded-full flex items-center justify-center shadow-xl">
                          <Play className="w-10 h-10 text-blue-600 ml-1" />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
                    <span className="text-8xl">🔧</span>
                  </div>
                )}

                {/* Navigation Arrows */}
                {hasMultipleMedia && (
                  <>
                    <button
                      onClick={goToPrevious}
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/40 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors"
                    >
                      <ChevronLeft className="w-7 h-7" />
                    </button>
                    <button
                      onClick={goToNext}
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/40 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors"
                    >
                      <ChevronRight className="w-7 h-7" />
                    </button>
                  </>
                )}

                {/* Media Counter */}
                {hasMultipleMedia && (
                  <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/50 backdrop-blur-sm rounded-full text-white text-sm font-medium">
                    {currentMediaIndex + 1} / {allMedia.length}
                  </div>
                )}

                {/* Video Badge */}
                {currentMedia?.type === 'video' && (
                  <div className="absolute top-4 left-4 px-3 py-1.5 bg-red-500/80 backdrop-blur-sm rounded-full text-white text-sm font-medium flex items-center gap-1">
                    🎬 Video
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
                <span className="text-8xl">🔧</span>
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {allMedia.length > 1 && (
            <div className="flex gap-2 p-4 overflow-x-auto">
              {allMedia.map((media, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setCurrentMediaIndex(idx);
                    setIsPlaying(false);
                  }}
                  className={`flex-shrink-0 w-16 h-16 md:w-20 md:h-20 rounded-xl overflow-hidden border-3 transition-all ${
                    idx === currentMediaIndex 
                      ? 'border-white scale-105 shadow-lg' 
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  {media.type === 'image' ? (
                    <img src={media.url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-black/60 flex items-center justify-center">
                      <Play className="w-6 h-6 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl shadow-lg p-6 -mt-8 relative z-10">
          {/* Title and Price */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">{listing.title}</h1>
              <div className="flex items-center gap-2 text-gray-600">
                <span>di</span>
                <span className="font-semibold text-blue-600">{listing.providerName}</span>
              </div>
            </div>
            <div className="text-left md:text-right">
              <div className="text-3xl font-bold text-emerald-600">{getPriceLabel()}</div>
              <div className="text-sm text-gray-500">
                {listing.priceType === 'hourly' && 'all\'ora'}
                {listing.priceType === 'fixed' && 'prezzo fisso'}
                {listing.priceType === 'starting_from' && 'prezzo base'}
              </div>
            </div>
          </div>

          {/* Zone */}
          {listing.zoneName && (
            <div className="flex items-center gap-2 text-gray-600 mb-6 pb-6 border-b">
              <MapPin className="w-5 h-5 text-blue-500" />
              <span className="font-medium">{listing.zoneName}</span>
            </div>
          )}

          {/* Description */}
          {listing.description && (
            <div className="mb-6">
              <h2 className="text-lg font-bold text-gray-900 mb-3">📝 Descrizione</h2>
              <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">{listing.description}</p>
            </div>
          )}

          {/* Category */}
          {listing.category && (
            <div className="mb-6">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                🏷️ {listing.category}
              </span>
            </div>
          )}

          {/* Contact Section */}
          <div className="border-t pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">📞 Contatta il fornitore</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg hover:shadow-xl"
                >
                  <Phone className="w-5 h-5" />
                  Chiama
                </a>
              )}
              {phone && (
                <a
                  href={`https://wa.me/${phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl font-medium hover:from-green-600 hover:to-emerald-700 transition-all shadow-lg hover:shadow-xl"
                >
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-xl font-medium hover:from-gray-700 hover:to-gray-800 transition-all shadow-lg hover:shadow-xl"
                >
                  <Mail className="w-5 h-5" />
                  Email
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
