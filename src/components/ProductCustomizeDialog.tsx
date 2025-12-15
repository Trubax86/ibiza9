import { useState, useMemo } from 'react';
import { X, Plus, Minus, Check } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface IngredientWithPrice {
  name: string;
  price: number; // Prezzo per aggiungere extra (0 se gratuito)
}

interface Ingredient {
  name: string;
  price: number;
  removed: boolean;
  extra: boolean;
}

interface ProductCustomization {
  ingredients: Ingredient[];
  notes: string;
  extraCost: number;
}

interface ProductCustomizeDialogProps {
  product: {
    id: string;
    name: string;
    description: string;
    price: number;
    image?: string;
    ingredients?: (string | IngredientWithPrice)[];
  };
  onClose: () => void;
  onAddToCart: (customization: ProductCustomization) => void;
}

export default function ProductCustomizeDialog({ product, onClose, onAddToCart }: ProductCustomizeDialogProps) {
  const { t } = useLanguage();
  
  // Converti ingredienti in formato con prezzo
  const [ingredients, setIngredients] = useState<Ingredient[]>(
    (product.ingredients || []).map(ing => {
      if (typeof ing === 'string') {
        return { name: ing, price: 0, removed: false, extra: false };
      }
      return { name: ing.name, price: ing.price || 0, removed: false, extra: false };
    })
  );
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Calcola costo extra degli ingredienti
  const extraCost = useMemo(() => {
    return ingredients.reduce((total, ing) => {
      if (ing.extra && ing.price > 0) {
        return total + ing.price;
      }
      return total;
    }, 0);
  }, [ingredients]);

  // Prezzo totale per unità
  const unitPrice = product.price + extraCost;
  const totalPrice = unitPrice * quantity;

  const toggleRemoved = (index: number) => {
    setIngredients(prev => prev.map((ing, i) => 
      i === index ? { ...ing, removed: !ing.removed, extra: false } : ing
    ));
  };

  const toggleExtra = (index: number) => {
    setIngredients(prev => prev.map((ing, i) => 
      i === index ? { ...ing, extra: !ing.extra, removed: false } : ing
    ));
  };

  const handleAddToCart = () => {
    for (let i = 0; i < quantity; i++) {
      onAddToCart({
        ingredients,
        notes,
        extraCost,
      });
    }
    onClose();
  };

  const hasCustomization = ingredients.some(ing => ing.removed || ing.extra) || notes.trim();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header con immagine */}
        <div className="relative">
          {product.image ? (
            <img 
              src={product.image} 
              alt={product.name}
              className="w-full h-48 object-cover"
            />
          ) : (
            <div className="w-full h-48 bg-gradient-to-br from-orange-100 to-orange-200 flex items-center justify-center">
              <span className="text-6xl">🍽️</span>
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white rounded-full shadow-lg hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <h2 className="text-2xl font-bold mb-1">{product.name}</h2>
          <p className="text-gray-600 mb-4">{product.description}</p>
          <p className="text-2xl font-bold text-orange-600 mb-6">€{product.price.toFixed(2)}</p>

          {/* Ingredienti */}
          {ingredients.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3">🥗 {t.restaurant.customizeIngredients}</h3>
              <div className="space-y-2">
                {ingredients.map((ing, index) => (
                  <div 
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all ${
                      ing.removed 
                        ? 'border-red-200 bg-red-50' 
                        : ing.extra 
                          ? 'border-green-200 bg-green-50'
                          : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div className="flex-1">
                      <span className={`font-medium ${ing.removed ? 'line-through text-gray-400' : ''}`}>
                        {ing.extra && '2x '}{ing.name}
                      </span>
                      {/* Mostra prezzo ingrediente */}
                      {ing.price > 0 && (
                        <span className={`ml-2 text-sm ${
                          ing.extra 
                            ? 'text-green-600 font-semibold' 
                            : 'text-gray-500'
                        }`}>
                          +€{ing.price.toFixed(2)}
                        </span>
                      )}
                      {ing.price === 0 && !ing.removed && (
                        <span className="ml-2 text-xs text-gray-400">
                          ({t.restaurant.noExtraCost})
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => toggleRemoved(index)}
                        className={`p-2 rounded-full transition-colors ${
                          ing.removed 
                            ? 'bg-red-500 text-white' 
                            : 'bg-gray-100 text-gray-600 hover:bg-red-100 hover:text-red-600'
                        }`}
                        title={t.restaurant.removeIngredient}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleExtra(index)}
                        className={`p-2 rounded-full transition-colors ${
                          ing.extra 
                            ? 'bg-green-500 text-white' 
                            : 'bg-gray-100 text-gray-600 hover:bg-green-100 hover:text-green-600'
                        }`}
                        title={t.restaurant.doubleIngredient}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                <Minus className="w-3 h-3 inline" /> {t.restaurant.removeIngredient} • 
                <Plus className="w-3 h-3 inline ml-2" /> {t.restaurant.doubleIngredient}
              </p>
            </div>
          )}

          {/* Note aggiuntive */}
          <div className="mb-6">
            <h3 className="font-semibold text-lg mb-3">📝 {t.restaurant.kitchenNotes}</h3>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.restaurant.kitchenNotesPlaceholder}
              className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              rows={2}
            />
          </div>

          {/* Quantità */}
          <div className="flex items-center justify-between mb-4">
            <span className="font-semibold">{t.restaurant.quantity}</span>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="p-2 bg-gray-100 rounded-full hover:bg-gray-200"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="text-xl font-bold w-8 text-center">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="p-2 bg-gray-100 rounded-full hover:bg-gray-200"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Riepilogo personalizzazioni */}
          {hasCustomization && (
            <div className="bg-orange-50 p-4 rounded-lg mb-4">
              <h4 className="font-semibold text-orange-800 mb-2">📋 {t.restaurant.orderSummary}:</h4>
              <ul className="text-sm text-orange-700 space-y-1">
                {ingredients.filter(ing => ing.removed).map((ing, i) => (
                  <li key={`rem-${i}`}>❌ {t.restaurant.ingredientRemoved}: {ing.name}</li>
                ))}
                {ingredients.filter(ing => ing.extra).map((ing, i) => (
                  <li key={`ext-${i}`} className="flex justify-between">
                    <span>✅ {t.restaurant.ingredientExtra}: {ing.name}</span>
                    {ing.price > 0 && <span className="text-green-600">+€{ing.price.toFixed(2)}</span>}
                  </li>
                ))}
                {notes.trim() && <li>📝 "{notes}"</li>}
              </ul>
              {extraCost > 0 && (
                <div className="mt-2 pt-2 border-t border-orange-200 flex justify-between font-semibold">
                  <span>{t.restaurant.extraCost}:</span>
                  <span className="text-green-600">+€{extraCost.toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          {/* Mostra breakdown prezzo se ci sono extra */}
          {extraCost > 0 && (
            <div className="mb-3 text-sm text-gray-600 flex justify-between">
              <span>{t.restaurant.subtotal}: €{product.price.toFixed(2)} + {t.restaurant.extraCost}: €{extraCost.toFixed(2)}</span>
              <span className="font-semibold">= €{unitPrice.toFixed(2)}/pz</span>
            </div>
          )}
          <button
            onClick={handleAddToCart}
            className="w-full bg-orange-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-orange-700 transition-colors flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5" />
            {t.restaurant.addToCart} • €{totalPrice.toFixed(2)}
          </button>
        </div>
      </div>
    </div>
  );
}
