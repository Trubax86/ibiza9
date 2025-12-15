import { useState } from 'react';
import { X, CreditCard, Building, Wallet, AlertCircle, CheckCircle } from 'lucide-react';

interface WithdrawDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentBalance: number;
  minWithdraw: number;
  userRole: 'superuser' | 'zone_manager' | 'restaurant' | 'rider';
  onWithdraw: (amount: number, method: string, details: string) => Promise<void>;
}

const WITHDRAW_METHODS = [
  { id: 'bank', label: 'Bonifico Bancario', icon: Building, description: '2-3 giorni lavorativi' },
  { id: 'paypal', label: 'PayPal', icon: Wallet, description: 'Istantaneo' },
  { id: 'card', label: 'Carta di Debito', icon: CreditCard, description: '1-2 giorni lavorativi' },
];

const ROLE_LABELS: Record<string, string> = {
  superuser: 'SuperUser',
  zone_manager: 'Zone Manager',
  restaurant: 'Ristorante',
  rider: 'Rider',
};

export default function WithdrawDialog({
  isOpen,
  onClose,
  currentBalance,
  minWithdraw,
  userRole,
  onWithdraw,
}: WithdrawDialogProps) {
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [accountDetails, setAccountDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const noThreshold = minWithdraw === 0;
  const canWithdraw = noThreshold ? currentBalance > 0 : currentBalance >= minWithdraw;
  const withdrawAmount = parseFloat(amount) || 0;
  const minAmount = noThreshold ? 0.01 : minWithdraw;
  const isValidAmount = withdrawAmount >= minAmount && withdrawAmount <= currentBalance;

  const handleWithdraw = async () => {
    if (!selectedMethod || !isValidAmount || !accountDetails) {
      setError('Compila tutti i campi correttamente');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await onWithdraw(withdrawAmount, selectedMethod, accountDetails);
      setSuccess(true);
    } catch (err) {
      setError('Errore durante la richiesta di prelievo');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setSelectedMethod('');
    setAmount('');
    setAccountDetails('');
    setSuccess(false);
    setError('');
    onClose();
  };

  const getPlaceholder = () => {
    switch (selectedMethod) {
      case 'bank':
        return 'IBAN (es. IT60X0542811101000000123456)';
      case 'paypal':
        return 'Email PayPal';
      case 'card':
        return 'Numero carta (ultime 4 cifre per conferma)';
      default:
        return 'Seleziona un metodo di pagamento';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-xl font-bold text-gray-900">💰 Incassa Guadagni</h2>
            <p className="text-sm text-gray-500">{ROLE_LABELS[userRole]}</p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {success ? (
          /* Success State */
          <div className="p-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Richiesta Inviata! 🎉</h3>
            <p className="text-gray-600 mb-4">
              La tua richiesta di prelievo di <strong>€{withdrawAmount.toFixed(2)}</strong> è stata inviata.
            </p>
            <p className="text-sm text-gray-500 mb-6">
              Riceverai una conferma via email quando il pagamento sarà elaborato.
            </p>
            <button
              onClick={handleClose}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition-colors"
            >
              Chiudi
            </button>
          </div>
        ) : (
          /* Form */
          <div className="p-6">
            {/* Balance Info */}
            <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-6 text-white mb-6">
              <p className="text-sm opacity-80">Saldo Disponibile</p>
              <p className="text-3xl font-bold">€{currentBalance.toFixed(2)}</p>
              <p className="text-xs opacity-70 mt-2">
                {noThreshold ? '✅ Prelievo libero - nessuna soglia minima!' : `Soglia minima prelievo: €${minWithdraw}`}
              </p>
            </div>

            {!canWithdraw ? (
              /* Not enough balance */
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-yellow-800">Saldo insufficiente</p>
                  <p className="text-sm text-yellow-700">
                    Devi raggiungere almeno €{minWithdraw} per poter prelevare.
                    Ti mancano €{(minWithdraw - currentBalance).toFixed(2)}.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Amount Input */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Importo da prelevare
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">€</span>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      min={minAmount}
                      max={currentBalance}
                      step="0.01"
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-lg"
                      placeholder={noThreshold ? 'Inserisci importo' : `Min. ${minWithdraw}`}
                    />
                  </div>
                  <div className="flex justify-between mt-2">
                    {!noThreshold && (
                    <button
                      onClick={() => setAmount(minWithdraw.toString())}
                      className="text-sm text-purple-600 hover:text-purple-800"
                    >
                      Minimo (€{minWithdraw})
                    </button>
                    )}
                    <button
                      onClick={() => setAmount(currentBalance.toString())}
                      className="text-sm text-purple-600 hover:text-purple-800"
                    >
                      Tutto (€{currentBalance.toFixed(2)})
                    </button>
                  </div>
                </div>

                {/* Payment Method */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Metodo di pagamento
                  </label>
                  <div className="space-y-3">
                    {WITHDRAW_METHODS.map((method) => (
                      <button
                        key={method.id}
                        onClick={() => setSelectedMethod(method.id)}
                        className={`w-full flex items-center gap-4 p-4 rounded-lg border-2 transition-all ${
                          selectedMethod === method.id
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          selectedMethod === method.id ? 'bg-purple-500 text-white' : 'bg-gray-100 text-gray-600'
                        }`}>
                          <method.icon className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                          <p className="font-medium text-gray-900">{method.label}</p>
                          <p className="text-sm text-gray-500">{method.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Account Details */}
                {selectedMethod && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Dettagli Account
                    </label>
                    <input
                      type="text"
                      value={accountDetails}
                      onChange={(e) => setAccountDetails(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      placeholder={getPlaceholder()}
                    />
                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  onClick={handleWithdraw}
                  disabled={loading || !isValidAmount || !selectedMethod || !accountDetails}
                  className="w-full bg-purple-600 text-white py-4 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Elaborazione...
                    </>
                  ) : (
                    <>
                      💸 Richiedi Prelievo di €{withdrawAmount.toFixed(2)}
                    </>
                  )}
                </button>

                <p className="text-xs text-gray-500 text-center mt-4">
                  I prelievi vengono elaborati entro 1-3 giorni lavorativi.
                  Per assistenza contatta support@ibiza.com
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
