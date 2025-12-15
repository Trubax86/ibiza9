import { useState, useEffect } from 'react';
import { CreditCard, Building2, Wallet, Plus, Trash2, Check, AlertTriangle } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, updateDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

interface PaymentMethod {
  id: string;
  type: 'bank' | 'paypal' | 'card';
  label: string;
  details: string;
  isDefault: boolean;
  createdAt: string;
}

interface PaymentMethodsPanelProps {
  userRole: 'superuser' | 'zone_manager' | 'restaurant' | 'rider';
  onMethodsChange?: (methods: PaymentMethod[]) => void;
}

export default function PaymentMethodsPanel({ userRole, onMethodsChange }: PaymentMethodsPanelProps) {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Form state
  const [newType, setNewType] = useState<'bank' | 'paypal' | 'card'>('bank');
  const [newLabel, setNewLabel] = useState('');
  const [newDetails, setNewDetails] = useState('');
  const [newIban, setNewIban] = useState('');
  const [newBic, setNewBic] = useState('');
  const [newCardLast4, setNewCardLast4] = useState('');

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  const loadPaymentMethods = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) {
        setLoading(false);
        return;
      }

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.data();
      
      if (userData?.paymentMethods) {
        setMethods(userData.paymentMethods);
        onMethodsChange?.(userData.paymentMethods);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error loading payment methods:', error);
      setLoading(false);
    }
  };

  const savePaymentMethods = async (updatedMethods: PaymentMethod[]) => {
    setSaving(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) return;

      await updateDoc(doc(db, 'users', user.uid), {
        paymentMethods: updatedMethods,
        updatedAt: new Date().toISOString(),
      });

      setMethods(updatedMethods);
      onMethodsChange?.(updatedMethods);
    } catch (error) {
      console.error('Error saving payment methods:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMethod = async () => {
    if (!newLabel.trim()) return;

    let details = '';
    if (newType === 'bank') {
      if (!newIban.trim()) return;
      details = `IBAN: ${newIban}${newBic ? ` | BIC: ${newBic}` : ''}`;
    } else if (newType === 'paypal') {
      if (!newDetails.trim()) return;
      details = newDetails;
    } else if (newType === 'card') {
      if (!newCardLast4.trim()) return;
      details = `**** **** **** ${newCardLast4}`;
    }

    const newMethod: PaymentMethod = {
      id: Date.now().toString(),
      type: newType,
      label: newLabel,
      details,
      isDefault: methods.length === 0,
      createdAt: new Date().toISOString(),
    };

    const updatedMethods = [...methods, newMethod];
    await savePaymentMethods(updatedMethods);

    // Reset form
    setNewType('bank');
    setNewLabel('');
    setNewDetails('');
    setNewIban('');
    setNewBic('');
    setNewCardLast4('');
    setShowAddForm(false);
  };

  const handleRemoveMethod = async (id: string) => {
    const updatedMethods = methods.filter(m => m.id !== id);
    
    // Se rimuoviamo il default, imposta il primo come default
    if (updatedMethods.length > 0 && !updatedMethods.some(m => m.isDefault)) {
      updatedMethods[0].isDefault = true;
    }
    
    await savePaymentMethods(updatedMethods);
  };

  const handleSetDefault = async (id: string) => {
    const updatedMethods = methods.map(m => ({
      ...m,
      isDefault: m.id === id,
    }));
    await savePaymentMethods(updatedMethods);
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'bank':
        return <Building2 className="w-5 h-5" />;
      case 'paypal':
        return <Wallet className="w-5 h-5" />;
      case 'card':
        return <CreditCard className="w-5 h-5" />;
      default:
        return <CreditCard className="w-5 h-5" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'bank':
        return 'Bonifico Bancario';
      case 'paypal':
        return 'PayPal';
      case 'card':
        return 'Carta di Debito';
      default:
        return type;
    }
  };

  const getRoleColor = () => {
    switch (userRole) {
      case 'superuser':
        return 'purple';
      case 'zone_manager':
        return 'blue';
      case 'restaurant':
        return 'orange';
      case 'rider':
        return 'orange';
      default:
        return 'gray';
    }
  };

  const color = getRoleColor();

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-20 bg-gray-100 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 bg-${color}-100 rounded-full flex items-center justify-center`}>
            <CreditCard className={`w-5 h-5 text-${color}-600`} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Metodi di Pagamento</h3>
            <p className="text-sm text-gray-500">Per ricevere i tuoi guadagni</p>
          </div>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className={`flex items-center gap-2 px-4 py-2 bg-${color}-600 text-white rounded-lg hover:bg-${color}-700 transition-colors text-sm font-medium`}
          >
            <Plus className="w-4 h-4" />
            Aggiungi
          </button>
        )}
      </div>

      {/* Warning if no methods */}
      {methods.length === 0 && !showAddForm && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-800">Nessun metodo configurato</p>
            <p className="text-sm text-amber-700 mt-1">
              Aggiungi almeno un metodo di pagamento per poter ricevere i tuoi guadagni.
            </p>
          </div>
        </div>
      )}

      {/* Add Form */}
      {showAddForm && (
        <div className="border border-gray-200 rounded-lg p-4 mb-4 bg-gray-50">
          <h4 className="font-medium text-gray-900 mb-4">Nuovo Metodo di Pagamento</h4>
          
          {/* Type Selection */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { type: 'bank', icon: Building2, label: 'Bonifico' },
              { type: 'paypal', icon: Wallet, label: 'PayPal' },
              { type: 'card', icon: CreditCard, label: 'Carta' },
            ].map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => setNewType(type as 'bank' | 'paypal' | 'card')}
                className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-colors ${
                  newType === type
                    ? `border-${color}-500 bg-${color}-50`
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <Icon className={`w-6 h-6 ${newType === type ? `text-${color}-600` : 'text-gray-500'}`} />
                <span className={`text-sm font-medium ${newType === type ? `text-${color}-700` : 'text-gray-700'}`}>
                  {label}
                </span>
              </button>
            ))}
          </div>

          {/* Label */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nome / Etichetta
            </label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="es. Conto Principale, PayPal Personale..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Type-specific fields */}
          {newType === 'bank' && (
            <div className="space-y-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  IBAN *
                </label>
                <input
                  type="text"
                  value={newIban}
                  onChange={(e) => setNewIban(e.target.value.toUpperCase())}
                  placeholder="IT60X0542811101000000123456"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  BIC/SWIFT (opzionale)
                </label>
                <input
                  type="text"
                  value={newBic}
                  onChange={(e) => setNewBic(e.target.value.toUpperCase())}
                  placeholder="BCITITMM"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                />
              </div>
            </div>
          )}

          {newType === 'paypal' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email PayPal *
              </label>
              <input
                type="email"
                value={newDetails}
                onChange={(e) => setNewDetails(e.target.value)}
                placeholder="tuaemail@esempio.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          )}

          {newType === 'card' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ultime 4 cifre della carta *
              </label>
              <input
                type="text"
                value={newCardLast4}
                onChange={(e) => setNewCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="1234"
                maxLength={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              />
              <p className="text-xs text-gray-500 mt-1">
                Per sicurezza, inserisci solo le ultime 4 cifre
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleAddMethod}
              disabled={saving || !newLabel.trim()}
              className={`flex-1 py-2 bg-${color}-600 text-white rounded-lg font-medium hover:bg-${color}-700 disabled:opacity-50 transition-colors`}
            >
              {saving ? 'Salvataggio...' : 'Salva Metodo'}
            </button>
            <button
              onClick={() => {
                setShowAddForm(false);
                setNewType('bank');
                setNewLabel('');
                setNewDetails('');
                setNewIban('');
                setNewBic('');
                setNewCardLast4('');
              }}
              className="flex-1 py-2 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Annulla
            </button>
          </div>
        </div>
      )}

      {/* Methods List */}
      {methods.length > 0 && (
        <div className="space-y-3">
          {methods.map((method) => (
            <div
              key={method.id}
              className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                method.isDefault ? `border-${color}-300 bg-${color}-50` : 'border-gray-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  method.isDefault ? `bg-${color}-200` : 'bg-gray-100'
                }`}>
                  {getTypeIcon(method.type)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900">{method.label}</p>
                    {method.isDefault && (
                      <span className={`text-xs px-2 py-0.5 bg-${color}-200 text-${color}-800 rounded-full`}>
                        Predefinito
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">{getTypeLabel(method.type)}</p>
                  <p className="text-xs text-gray-400 font-mono">{method.details}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!method.isDefault && (
                  <button
                    onClick={() => handleSetDefault(method.id)}
                    className="p-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                    title="Imposta come predefinito"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                )}
                <button
                  onClick={() => handleRemoveMethod(method.id)}
                  className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Rimuovi"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Dialog per avvisare che manca il metodo di pagamento
export function PaymentMethodRequiredDialog({
  isOpen,
  onClose,
  onGoToSettings,
}: {
  isOpen: boolean;
  onClose: () => void;
  onGoToSettings: () => void;
  userRole?: string;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        <div className="p-6 text-center">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-amber-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Configura Metodo di Pagamento
          </h2>
          <p className="text-gray-600 mb-6">
            Per poter ricevere i tuoi guadagni, devi prima configurare almeno un metodo di pagamento nelle impostazioni del tuo account.
          </p>
          <div className="flex gap-3">
            <button
              onClick={onGoToSettings}
              className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Vai alle Impostazioni
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Più Tardi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Hook per verificare se l'utente ha metodi di pagamento
export function usePaymentMethods() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasPaymentMethod, setHasPaymentMethod] = useState(false);

  useEffect(() => {
    const loadMethods = async () => {
      try {
        // Inizializza Firebase se necessario
        let app;
        try {
          app = getApp();
        } catch {
          const { initializeFirebase } = await import('../services/firebaseAuth');
          await initializeFirebase();
          app = getApp();
        }
        
        const db = getFirestore(app);
        const auth = getAuth(app);
        const user = auth.currentUser;

        if (!user) {
          setLoading(false);
          return;
        }

        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const userData = userDoc.data();
        
        if (userData?.paymentMethods && userData.paymentMethods.length > 0) {
          setMethods(userData.paymentMethods);
          setHasPaymentMethod(true);
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error loading payment methods:', error);
        setLoading(false);
      }
    };

    loadMethods();
  }, []);

  const getDefaultMethod = () => {
    return methods.find(m => m.isDefault) || methods[0] || null;
  };

  return { methods, loading, hasPaymentMethod, getDefaultMethod };
}
