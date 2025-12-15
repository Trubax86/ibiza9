import { useState, useRef } from 'react';
import { Camera, MapPin, Star, Wrench, Edit2, Info, Check } from 'lucide-react';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from '../config/firebase';
import { useLanguage } from '../i18n/LanguageContext';

// Dimensioni consigliate per le immagini
const IMAGE_GUIDELINES = {
  hero: {
    width: 1200,
    height: 400,
    ratio: '3:1',
    description: 'Immagine banner in alto nella tua pagina servizio',
  },
  card: {
    width: 400,
    height: 300,
    ratio: '4:3',
    description: 'Immagine che appare nelle card della home',
  },
  profile: {
    width: 200,
    height: 200,
    ratio: '1:1',
    description: 'Foto profilo quadrata',
  },
};

interface ServicePreviewProps {
  service: {
    id: string;
    name: string;
    description: string;
    serviceType: string;
    rating: number;
    totalJobs: number;
    hourlyRate?: number;
    heroImage?: string;
    cardImage?: string;
    profilePhoto?: string;
    zoneName?: string;
  };
  onUpdate?: (data: any) => void;
}

export default function ServicePreview({ service, onUpdate }: ServicePreviewProps) {
  const { t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [editData, setEditData] = useState({
    name: service.name,
    description: service.description,
    hourlyRate: service.hourlyRate?.toString() || '',
  });
  const heroInputRef = useRef<HTMLInputElement>(null);
  const cardInputRef = useRef<HTMLInputElement>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingCard, setUploadingCard] = useState(false);
  const [uploadingProfile, setUploadingProfile] = useState(false);

  const getServiceTypeLabel = (type: string) => {
    const serviceKey = `service${type.charAt(0).toUpperCase() + type.slice(1)}` as keyof typeof t.workWithUs;
    if (t.workWithUs[serviceKey]) {
      return t.workWithUs[serviceKey] as string;
    }
    return type;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      if (!auth.currentUser) return;
      
      const updateData = {
        serviceName: editData.name,
        serviceDescription: editData.description,
        hourlyRate: editData.hourlyRate ? parseFloat(editData.hourlyRate) : null,
        updatedAt: new Date(),
      };
      
      // Aggiorna sia users che serviceProviders
      await updateDoc(doc(db, 'users', auth.currentUser.uid), updateData);
      
      // Sincronizza con collection pubblica serviceProviders
      try {
        await updateDoc(doc(db, 'serviceProviders', auth.currentUser.uid), updateData);
      } catch (e) {
        console.log('serviceProviders doc not found, will be created on next toggle');
      }
      
      setIsEditing(false);
      onUpdate?.({
        serviceName: editData.name,
        serviceDescription: editData.description,
        hourlyRate: editData.hourlyRate ? parseFloat(editData.hourlyRate) : null,
      });
    } catch (error) {
      console.error('Error saving:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (file: File, type: 'hero' | 'card' | 'profile') => {
    const setUploading = type === 'hero' ? setUploadingHero : type === 'card' ? setUploadingCard : setUploadingProfile;
    setUploading(true);
    
    try {
      const app = getFirebaseApp();
      const storage = getStorage(app);
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      if (!auth.currentUser) return;
      
      const storageRef = ref(storage, `serviceProviders/${auth.currentUser.uid}/${type}_${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      
      const updateField = type === 'hero' ? 'heroImage' : type === 'card' ? 'cardImage' : 'profilePhoto';
      const updateData = {
        [updateField]: downloadURL,
        updatedAt: new Date(),
      };
      
      // Aggiorna sia users che serviceProviders
      await updateDoc(doc(db, 'users', auth.currentUser.uid), updateData);
      
      // Sincronizza con collection pubblica serviceProviders
      try {
        await updateDoc(doc(db, 'serviceProviders', auth.currentUser.uid), updateData);
      } catch (e) {
        console.log('serviceProviders doc not found for image update');
      }
      
      onUpdate?.({ [updateField]: downloadURL });
    } catch (error) {
      console.error('Error uploading image:', error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Preview Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">🏪 {(t.serviceProviderDashboard as any)?.myPage || 'La Mia Pagina'}</h2>
          <p className="text-gray-600">{(t.restaurant as any)?.previewDescription || 'Personalizza come appari ai clienti'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Info className="w-5 h-5" />
            <span className="hidden sm:inline">{(t.restaurant as any)?.imageGuide || 'Guida Immagini'}</span>
          </button>
          {!isEditing ? (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Edit2 className="w-4 h-4" />
              {(t.restaurant as any)?.edit || 'Modifica'}
            </button>
          ) : (
            <button
              onClick={() => {
                handleSave();
                setIsEditing(false);
              }}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {(t.restaurant as any)?.done || 'Fatto'}
            </button>
          )}
        </div>
      </div>

      {/* Guida dimensioni immagini */}
      {showGuide && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <h3 className="font-bold text-blue-800 mb-3 flex items-center gap-2">
            <Camera className="w-5 h-5" />
            {(t.restaurant as any)?.imageGuideTitle || 'Guida alle Dimensioni Immagini'}
          </h3>
          <p className="text-sm text-blue-700 mb-4">
            {(t.restaurant as any)?.imageGuideDesc || 'Per ottenere il miglior risultato, usa immagini con le dimensioni consigliate.'}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg p-3 border border-blue-100">
              <h4 className="font-semibold text-blue-900 mb-1">🖼️ Hero Banner</h4>
              <p className="text-xs text-blue-600 mb-2">{IMAGE_GUIDELINES.hero.description}</p>
              <div className="flex items-center gap-2 text-sm">
                <span className="bg-blue-100 px-2 py-1 rounded text-blue-800 font-mono">
                  {IMAGE_GUIDELINES.hero.width} x {IMAGE_GUIDELINES.hero.height}px
                </span>
                <span className="text-blue-500">({IMAGE_GUIDELINES.hero.ratio})</span>
              </div>
            </div>
            <div className="bg-white rounded-lg p-3 border border-blue-100">
              <h4 className="font-semibold text-blue-900 mb-1">🃏 Card Home</h4>
              <p className="text-xs text-blue-600 mb-2">{IMAGE_GUIDELINES.card.description}</p>
              <div className="flex items-center gap-2 text-sm">
                <span className="bg-blue-100 px-2 py-1 rounded text-blue-800 font-mono">
                  {IMAGE_GUIDELINES.card.width} x {IMAGE_GUIDELINES.card.height}px
                </span>
                <span className="text-blue-500">({IMAGE_GUIDELINES.card.ratio})</span>
              </div>
            </div>
            <div className="bg-white rounded-lg p-3 border border-blue-100">
              <h4 className="font-semibold text-blue-900 mb-1">⭕ Foto Profilo</h4>
              <p className="text-xs text-blue-600 mb-2">{IMAGE_GUIDELINES.profile.description}</p>
              <div className="flex items-center gap-2 text-sm">
                <span className="bg-blue-100 px-2 py-1 rounded text-blue-800 font-mono">
                  {IMAGE_GUIDELINES.profile.width} x {IMAGE_GUIDELINES.profile.height}px
                </span>
                <span className="text-blue-500">({IMAGE_GUIDELINES.profile.ratio})</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-blue-600 mt-3">
            💡 {(t.restaurant as any)?.imageTip || 'Le immagini verranno ridimensionate automaticamente, ma per risultati ottimali usa le dimensioni consigliate.'}
          </p>
        </div>
      )}

      {/* Hero Image */}
      <div className="relative rounded-xl overflow-hidden bg-gradient-to-r from-blue-500 to-purple-600" style={{ height: '250px' }}>
        {service.heroImage ? (
          <img src={service.heroImage} alt="Hero" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center text-white">
              <Wrench className="w-16 h-16 mx-auto mb-2 opacity-50" />
              <p className="opacity-75">{(t.serviceProviderDashboard as any)?.coverImage || 'Cover image'}</p>
            </div>
          </div>
        )}
        
        {/* Upload Button */}
        <button
          onClick={() => heroInputRef.current?.click()}
          disabled={uploadingHero}
          className="absolute bottom-4 right-4 flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white rounded-lg shadow-lg"
        >
          {uploadingHero ? (
            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Camera className="w-4 h-4" />
          )}
          {(t.serviceProviderDashboard as any)?.changeCover || 'Change cover'}
        </button>
        <input
          ref={heroInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'hero')}
          className="hidden"
        />
        
        {/* Profile Photo Overlay */}
        <div className="absolute -bottom-12 left-6">
          <div className="relative group">
            {service.profilePhoto ? (
              <img src={service.profilePhoto} alt="Profile" className="w-24 h-24 rounded-xl object-cover border-4 border-white shadow-lg" />
            ) : (
              <div className="w-24 h-24 rounded-xl bg-blue-100 border-4 border-white shadow-lg flex items-center justify-center">
                <Wrench className="w-10 h-10 text-blue-500" />
              </div>
            )}
            {/* Upload Profile Photo Button */}
            <button
              onClick={() => profileInputRef.current?.click()}
              disabled={uploadingProfile}
              className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {uploadingProfile ? (
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Camera className="w-6 h-6 text-white" />
              )}
            </button>
            <input
              ref={profileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'profile')}
              className="hidden"
            />
          </div>
          <p className="text-xs text-gray-500 mt-1 text-center">Logo/Icona</p>
        </div>
      </div>

      {/* Service Info */}
      <div className="bg-white rounded-xl shadow-sm p-6 pt-16">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1">
            {isEditing ? (
              <input
                type="text"
                value={editData.name}
                onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                className="text-2xl font-bold w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Nome del servizio"
              />
            ) : (
              <h1 className="text-2xl font-bold text-gray-900">{service.name}</h1>
            )}
            
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-600">
              <span className="flex items-center gap-1">
                <Star className="w-4 h-4 text-yellow-500" />
                {service.rating.toFixed(1)}
              </span>
              <span>•</span>
              <span>{service.totalJobs} {(t.serviceProviderDashboard as any)?.jobsCompleted || 'jobs completed'}</span>
              {service.zoneName && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    {service.zoneName}
                  </span>
                </>
              )}
            </div>
            
            <div className="mt-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                <Wrench className="w-3 h-3" />
                {getServiceTypeLabel(service.serviceType)}
              </span>
            </div>
          </div>
          
          <div className="text-right">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <span className="text-gray-500">€</span>
                <input
                  type="number"
                  step="0.01"
                  value={editData.hourlyRate}
                  onChange={(e) => setEditData({ ...editData, hourlyRate: e.target.value })}
                  className="w-24 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 text-right"
                  placeholder="0.00"
                />
                <span className="text-gray-500">/h</span>
              </div>
            ) : service.hourlyRate ? (
              <div className="text-2xl font-bold text-blue-600">
                €{service.hourlyRate}/h
              </div>
            ) : null}
          </div>
        </div>
        
        {/* Description */}
        <div className="mt-6">
          <h3 className="font-medium text-gray-900 mb-2">{t.common.description}</h3>
          {isEditing ? (
            <textarea
              value={editData.description}
              onChange={(e) => setEditData({ ...editData, description: e.target.value })}
              rows={4}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder={(t.serviceProviderDashboard as any)?.describeService || 'Describe your service...'}
            />
          ) : (
            <p className="text-gray-600">{service.description || ((t.serviceProviderDashboard as any)?.noDescription || 'No description')}</p>
          )}
        </div>
      </div>

      {/* Card Preview */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h3 className="font-bold text-gray-900 mb-4">📱 {(t.serviceProviderDashboard as any)?.cardPreview || 'Card Preview (how you appear in the list)'}</h3>
        
        <div className="max-w-sm mx-auto">
          <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100">
            <div className="relative h-32">
              {service.cardImage || service.profilePhoto ? (
                <img 
                  src={service.cardImage || service.profilePhoto} 
                  alt={service.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
                  <Wrench className="w-12 h-12 text-blue-300" />
                </div>
              )}
              <button
                onClick={() => cardInputRef.current?.click()}
                disabled={uploadingCard}
                className="absolute bottom-2 right-2 p-2 bg-white/90 hover:bg-white rounded-full shadow"
              >
                {uploadingCard ? (
                  <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Camera className="w-4 h-4 text-gray-600" />
                )}
              </button>
              <input
                ref={cardInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'card')}
                className="hidden"
              />
            </div>
            <div className="p-4">
              <h4 className="font-bold text-gray-900">{service.name}</h4>
              <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                <Star className="w-3 h-3 text-yellow-500" />
                {service.rating.toFixed(1)} • {service.totalJobs} {(t.serviceProviderDashboard as any)?.jobs || 'jobs'}
              </p>
              {service.hourlyRate && (
                <p className="text-blue-600 font-bold mt-2">€{service.hourlyRate}/h</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
