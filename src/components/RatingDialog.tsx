import { useState } from 'react';
import { X, Star, Truck, Store, Gift } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, doc, updateDoc, addDoc, collection, getDoc, increment } from 'firebase/firestore';

interface RatingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  riderId?: string;
  riderName?: string;
  riderPhoto?: string;
}

const RIDER_5_STAR_BONUS = 0.50; // €0.50 bonus per ogni 5 stelle

export default function RatingDialog({
  isOpen,
  onClose,
  orderId,
  restaurantId,
  restaurantName,
  riderId,
  riderName,
  riderPhoto,
}: RatingDialogProps) {
  const [step, setStep] = useState<'restaurant' | 'rider' | 'done'>('restaurant');
  const [restaurantRating, setRestaurantRating] = useState(0);
  const [riderRating, setRiderRating] = useState(0);
  const [restaurantComment, setRestaurantComment] = useState('');
  const [riderComment, setRiderComment] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmitRestaurantRating = async () => {
    if (restaurantRating === 0) return;
    
    setLoading(true);
    try {
      const app = getApp();
      const db = getFirestore(app);

      // Salva rating ristorante
      await addDoc(collection(db, 'ratings'), {
        type: 'restaurant',
        targetId: restaurantId,
        targetName: restaurantName,
        orderId,
        rating: restaurantRating,
        comment: restaurantComment,
        createdAt: new Date().toISOString(),
      });

      // Aggiorna media rating ristorante
      const restaurantRef = doc(db, 'restaurants', restaurantId);
      const restaurantDoc = await getDoc(restaurantRef);
      const currentData = restaurantDoc.data();
      const currentRating = currentData?.rating || 0;
      const totalReviews = currentData?.totalReviews || 0;
      const newTotalReviews = totalReviews + 1;
      const newRating = ((currentRating * totalReviews) + restaurantRating) / newTotalReviews;

      await updateDoc(restaurantRef, {
        rating: Math.round(newRating * 10) / 10,
        totalReviews: newTotalReviews,
      });

      // Se c'è un rider, passa al prossimo step
      if (riderId) {
        setStep('rider');
      } else {
        // Marca ordine come valutato
        await updateDoc(doc(db, 'orders', orderId), {
          rated: true,
          ratedAt: new Date().toISOString(),
        });
        setStep('done');
      }
    } catch (error) {
      console.error('Error submitting restaurant rating:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRiderRating = async () => {
    if (riderRating === 0 || !riderId) return;
    
    setLoading(true);
    try {
      const app = getApp();
      const db = getFirestore(app);

      // Salva rating rider
      await addDoc(collection(db, 'ratings'), {
        type: 'rider',
        targetId: riderId,
        targetName: riderName,
        orderId,
        rating: riderRating,
        comment: riderComment,
        createdAt: new Date().toISOString(),
      });

      // Aggiorna media rating rider
      const riderRef = doc(db, 'riders', riderId);
      const riderDoc = await getDoc(riderRef);
      
      if (riderDoc.exists()) {
        const currentData = riderDoc.data();
        const currentRating = currentData?.rating || 0;
        const totalReviews = currentData?.totalReviews || 0;
        const fiveStarCount = currentData?.fiveStarCount || 0;
        const newTotalReviews = totalReviews + 1;
        const newRating = ((currentRating * totalReviews) + riderRating) / newTotalReviews;
        const newFiveStarCount = riderRating === 5 ? fiveStarCount + 1 : fiveStarCount;

        await updateDoc(riderRef, {
          rating: Math.round(newRating * 10) / 10,
          totalReviews: newTotalReviews,
          fiveStarCount: newFiveStarCount,
        });

        // Se è 5 stelle, aggiungi bonus al rider
        if (riderRating === 5) {
          // Aggiorna wallet del rider
          const userRef = doc(db, 'users', riderId);
          await updateDoc(userRef, {
            walletBalance: increment(RIDER_5_STAR_BONUS),
          });

          // Registra il bonus nei guadagni
          await addDoc(collection(db, 'earnings'), {
            recipientId: riderId,
            recipientType: 'rider',
            type: 'five_star_bonus',
            amount: RIDER_5_STAR_BONUS,
            orderId,
            description: '⭐ Bonus 5 stelle',
            createdAt: new Date().toISOString(),
          });
        }
      }

      // Marca ordine come valutato
      await updateDoc(doc(db, 'orders', orderId), {
        rated: true,
        ratedAt: new Date().toISOString(),
        restaurantRating,
        riderRating,
      });

      setStep('done');
    } catch (error) {
      console.error('Error submitting rider rating:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep('restaurant');
    setRestaurantRating(0);
    setRiderRating(0);
    setRestaurantComment('');
    setRiderComment('');
    onClose();
  };

  const renderStars = (rating: number, setRating: (r: number) => void) => (
    <div className="flex gap-2 justify-center my-4">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          onClick={() => setRating(star)}
          className="p-1 transition-transform hover:scale-110"
        >
          <Star
            className={`w-10 h-10 ${
              rating >= star
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-gray-300'
            }`}
          />
        </button>
      ))}
    </div>
  );

  const renderRestaurantStep = () => (
    <div className="text-center">
      <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Store className="w-8 h-8 text-orange-600" />
      </div>
      <h3 className="text-xl font-bold mb-2">Come ti è sembrato il cibo?</h3>
      <p className="text-gray-600 mb-4">{restaurantName}</p>
      
      {renderStars(restaurantRating, setRestaurantRating)}
      
      <textarea
        className="w-full border border-gray-300 rounded-lg p-3 mb-4 resize-none"
        placeholder="Lascia un commento (opzionale)"
        value={restaurantComment}
        onChange={(e) => setRestaurantComment(e.target.value)}
        rows={3}
      />
      
      <button
        onClick={handleSubmitRestaurantRating}
        disabled={restaurantRating === 0 || loading}
        className={`w-full py-3 rounded-lg font-bold transition-colors ${
          restaurantRating === 0
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-orange-500 text-white hover:bg-orange-600'
        }`}
      >
        {loading ? 'Invio...' : riderId ? 'Avanti →' : 'Invia Valutazione'}
      </button>
    </div>
  );

  const renderRiderStep = () => (
    <div className="text-center">
      {riderPhoto ? (
        <img
          src={riderPhoto}
          alt={riderName}
          className="w-20 h-20 rounded-full mx-auto mb-4 object-cover"
        />
      ) : (
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Truck className="w-8 h-8 text-blue-600" />
        </div>
      )}
      <h3 className="text-xl font-bold mb-2">Come ti è sembrato il rider?</h3>
      <p className="text-gray-600 mb-4">{riderName || 'Rider'}</p>
      
      {renderStars(riderRating, setRiderRating)}
      
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 flex items-center gap-2">
        <Gift className="w-5 h-5 text-yellow-600 flex-shrink-0" />
        <p className="text-sm text-yellow-700">
          Se dai 5 stelle, il rider riceverà un bonus di €{RIDER_5_STAR_BONUS.toFixed(2)}!
        </p>
      </div>
      
      <textarea
        className="w-full border border-gray-300 rounded-lg p-3 mb-4 resize-none"
        placeholder="Lascia un commento (opzionale)"
        value={riderComment}
        onChange={(e) => setRiderComment(e.target.value)}
        rows={3}
      />
      
      <button
        onClick={handleSubmitRiderRating}
        disabled={riderRating === 0 || loading}
        className={`w-full py-3 rounded-lg font-bold transition-colors ${
          riderRating === 0
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-blue-500 text-white hover:bg-blue-600'
        }`}
      >
        {loading ? 'Invio...' : 'Invia Valutazione'}
      </button>
    </div>
  );

  const renderDoneStep = () => (
    <div className="text-center py-6">
      <div className="text-6xl mb-4">🎉</div>
      <h3 className="text-2xl font-bold mb-2">Grazie per la tua valutazione!</h3>
      <p className="text-gray-600 mb-6">
        Il tuo feedback ci aiuta a migliorare il servizio.
      </p>
      
      <button
        onClick={handleClose}
        className="bg-green-500 text-white px-8 py-3 rounded-lg font-bold hover:bg-green-600 transition-colors"
      >
        Chiudi
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-bold">⭐ Valuta il tuo ordine</h2>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        {/* Progress indicator */}
        {step !== 'done' && riderId && (
          <div className="flex items-center justify-center gap-2 py-4">
            <div className={`w-3 h-3 rounded-full ${step === 'restaurant' ? 'bg-orange-500' : 'bg-gray-300'}`} />
            <div className="w-8 h-0.5 bg-gray-300" />
            <div className={`w-3 h-3 rounded-full ${step === 'rider' ? 'bg-blue-500' : 'bg-gray-300'}`} />
          </div>
        )}
        
        {/* Content */}
        <div className="p-6">
          {step === 'restaurant' && renderRestaurantStep()}
          {step === 'rider' && renderRiderStep()}
          {step === 'done' && renderDoneStep()}
        </div>
      </div>
    </div>
  );
}
