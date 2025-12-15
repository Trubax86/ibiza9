import { useState } from 'react';
import { X, ChevronLeft, ChevronRight, Play, MapPin, Phone, Mail, MessageCircle } from 'lucide-react';

interface ServiceListing {
  id: string;
  title: string;
  description: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  category: string;
  images: string[];
  videos: string[];
  providerName: string;
  providerEmail?: string;
  providerPhone?: string;
  zoneName?: string;
  isActive: boolean;
}

interface ServiceListingDetailDialogProps {
  listing: ServiceListing | null;
  onClose: () => void;
}

export default function ServiceListingDetailDialog({ listing, onClose }: ServiceListingDetailDialogProps) {
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  if (!listing) return null;

  // Combine images and videos into one media array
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

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Media Gallery */}
        <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700">
          {/* Close Button */}
          <button
            onClick={onClose}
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
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                ) : currentMedia?.type === 'video' ? (
                  <div className="relative w-full h-full">
                    <video
                      src={currentMedia.url}
                      className="w-full h-full object-cover"
                      onClick={(e) => handleVideoClick(e.currentTarget)}
                      onEnded={() => setIsPlaying(false)}
                    />
                    {!isPlaying && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center shadow-lg">
                          <Play className="w-8 h-8 text-blue-600 ml-1" />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/50">
                    <span className="text-6xl">🔧</span>
                  </div>
                )}

                {/* Navigation Arrows */}
                {hasMultipleMedia && (
                  <>
                    <button
                      onClick={goToPrevious}
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/30 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/50 transition-colors"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button
                      onClick={goToNext}
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/30 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/50 transition-colors"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </>
                )}

                {/* Media Indicators */}
                {hasMultipleMedia && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                    {allMedia.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setCurrentMediaIndex(idx);
                          setIsPlaying(false);
                        }}
                        className={`w-2.5 h-2.5 rounded-full transition-all ${
                          idx === currentMediaIndex
                            ? 'bg-white scale-125'
                            : 'bg-white/50 hover:bg-white/75'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {/* Media Type Badge */}
                {currentMedia?.type === 'video' && (
                  <div className="absolute top-4 left-4 px-3 py-1 bg-black/50 backdrop-blur-sm rounded-full text-white text-sm flex items-center gap-1">
                    🎬 Video
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/50">
                <span className="text-6xl">🔧</span>
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {allMedia.length > 1 && (
            <div className="absolute bottom-16 left-4 right-4 flex gap-2 overflow-x-auto pb-2">
              {allMedia.map((media, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setCurrentMediaIndex(idx);
                    setIsPlaying(false);
                  }}
                  className={`flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                    idx === currentMediaIndex ? 'border-white scale-105' : 'border-transparent opacity-70'
                  }`}
                >
                  {media.type === 'image' ? (
                    <img src={media.url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-black/50 flex items-center justify-center">
                      <Play className="w-4 h-4 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[40vh]">
          {/* Title and Price */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{listing.title}</h2>
              <p className="text-gray-600 flex items-center gap-1 mt-1">
                <span className="text-sm">di</span>
                <span className="font-medium text-blue-600">{listing.providerName}</span>
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-emerald-600">{getPriceLabel()}</div>
              <div className="text-xs text-gray-500">
                {listing.priceType === 'hourly' && 'all\'ora'}
                {listing.priceType === 'fixed' && 'prezzo fisso'}
                {listing.priceType === 'starting_from' && 'prezzo base'}
              </div>
            </div>
          </div>

          {/* Zone */}
          {listing.zoneName && (
            <div className="flex items-center gap-2 text-gray-600 mb-4">
              <MapPin className="w-4 h-4" />
              <span>{listing.zoneName}</span>
            </div>
          )}

          {/* Description */}
          {listing.description && (
            <div className="mb-6">
              <h3 className="font-semibold text-gray-900 mb-2">Descrizione</h3>
              <p className="text-gray-700 whitespace-pre-wrap">{listing.description}</p>
            </div>
          )}

          {/* Contact Buttons */}
          <div className="flex gap-3">
            {listing.providerPhone && (
              <a
                href={`tel:${listing.providerPhone}`}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg"
              >
                <Phone className="w-5 h-5" />
                Chiama
              </a>
            )}
            {listing.providerPhone && (
              <a
                href={`https://wa.me/${listing.providerPhone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl font-medium hover:from-green-600 hover:to-emerald-700 transition-all shadow-lg"
              >
                <MessageCircle className="w-5 h-5" />
                WhatsApp
              </a>
            )}
            {listing.providerEmail && (
              <a
                href={`mailto:${listing.providerEmail}`}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-xl font-medium hover:from-gray-700 hover:to-gray-800 transition-all shadow-lg"
              >
                <Mail className="w-5 h-5" />
                Email
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
