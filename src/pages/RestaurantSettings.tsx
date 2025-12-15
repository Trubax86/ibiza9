import { useState, useEffect } from 'react';
import { Clock, Settings, Bell, CreditCard, MapPin, Calendar, Pause, Play, Globe } from 'lucide-react';
import LanguageSelector, { LanguageSettingsRow } from '../components/LanguageSelector';
import { useLanguage } from '../i18n';

interface OpeningHours {
  [key: string]: {
    open: string;
    close: string;
    closed: boolean;
  };
}

interface RestaurantSettings {
  autoOpenClose: boolean;
  pauseOrders: boolean;
  pauseReason?: string;
  acceptOrders: boolean;
  maxActiveOrders: number;
  preparationTime: number;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryRadius: number;
  notifyNewOrder: boolean;
  notifyReview: boolean;
  notifyLowStock: boolean;
  acceptCash: boolean;
  acceptCard: boolean;
  acceptOnline: boolean;
  showInSearch: boolean;
  featured: boolean;
  vacationMode: boolean;
  vacationStart?: string;
  vacationEnd?: string;
}

export default function RestaurantSettings() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'hours' | 'orders' | 'delivery' | 'notifications' | 'payments' | 'language'>('hours');
  const [hours, setHours] = useState<OpeningHours>({});
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);

  const restaurant = { id: 'rest1', name: 'Pizzeria Da Mario' }; // TODO: Get from context

  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const dayNames: { [key: string]: string } = {
    monday: 'Lunedì',
    tuesday: 'Martedì',
    wednesday: 'Mercoledì',
    thursday: 'Giovedì',
    friday: 'Venerdì',
    saturday: 'Sabato',
    sunday: 'Domenica',
  };

  useEffect(() => {
    fetchHours();
    fetchSettings();
  }, []);

  const fetchHours = async () => {
    try {
      const response = await fetch(`http://localhost:3000/api/restaurants-management/${restaurant.id}/hours`);
      const data = await response.json();
      if (data.success) {
        setHours(data.data);
      }
    } catch (error) {
      console.error('Error fetching hours:', error);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await fetch(`http://localhost:3000/api/restaurants-management/${restaurant.id}/settings`);
      const data = await response.json();
      if (data.success) {
        setSettings(data.data);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const saveHours = async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:3000/api/restaurants-management/${restaurant.id}/hours`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hours),
      });
      const data = await response.json();
      if (data.success) {
        alert('Orari salvati con successo!');
      }
    } catch (error) {
      console.error('Error saving hours:', error);
      alert('Errore nel salvataggio degli orari');
    }
    setLoading(false);
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:3000/api/restaurants-management/${restaurant.id}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (data.success) {
        alert('Impostazioni salvate con successo!');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Errore nel salvataggio delle impostazioni');
    }
    setLoading(false);
  };

  const togglePauseOrders = async () => {
    const pause = !settings?.pauseOrders;
    const reason = pause ? prompt('Motivo della pausa:') : undefined;

    try {
      const response = await fetch(`http://localhost:3000/api/restaurants-management/${restaurant.id}/pause-orders`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pause, reason }),
      });
      const data = await response.json();
      if (data.success) {
        fetchSettings();
        alert(data.message);
      }
    } catch (error) {
      console.error('Error toggling pause:', error);
    }
  };

  const updateHour = (day: string, field: 'open' | 'close' | 'closed', value: string | boolean) => {
    setHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }));
  };

  const updateSetting = (key: keyof RestaurantSettings, value: any) => {
    setSettings(prev => prev ? { ...prev, [key]: value } : null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">⚙️ Impostazioni</h1>
              <p className="text-sm text-gray-600">{restaurant.name}</p>
            </div>
            {settings?.pauseOrders && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-2">
                <p className="text-sm font-medium text-yellow-800">⏸️ Ordini in pausa</p>
                {settings.pauseReason && (
                  <p className="text-xs text-yellow-600">{settings.pauseReason}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8">
            <button
              onClick={() => setActiveTab('hours')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'hours'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <Clock className="inline w-4 h-4 mr-2" />
              Orari
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'orders'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <Settings className="inline w-4 h-4 mr-2" />
              Ordini
            </button>
            <button
              onClick={() => setActiveTab('delivery')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'delivery'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <MapPin className="inline w-4 h-4 mr-2" />
              Consegna
            </button>
            <button
              onClick={() => setActiveTab('notifications')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'notifications'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <Bell className="inline w-4 h-4 mr-2" />
              Notifiche
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'payments'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <CreditCard className="inline w-4 h-4 mr-2" />
              Pagamenti
            </button>
            <button
              onClick={() => setActiveTab('language')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'language'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}>
              <Globe className="inline w-4 h-4 mr-2" />
              {t.settings.language}
            </button>
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Orari Tab */}
        {activeTab === 'hours' && (
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900">Orari di Apertura</h2>
              <button
                onClick={saveHours}
                disabled={loading}
                className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Orari'}
              </button>
            </div>

            <div className="space-y-4">
              {days.map(day => (
                <div key={day} className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                  <div className="w-32">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={!hours[day]?.closed}
                        onChange={e => updateHour(day, 'closed', !e.target.checked)}
                        className="mr-2"
                      />
                      <span className="font-medium text-gray-900">{dayNames[day]}</span>
                    </label>
                  </div>

                  {!hours[day]?.closed ? (
                    <>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Apertura</label>
                        <input
                          type="time"
                          value={hours[day]?.open || '09:00'}
                          onChange={e => updateHour(day, 'open', e.target.value)}
                          className="border border-gray-300 rounded px-3 py-2"
                        />
                      </div>
                      <span className="text-gray-400">-</span>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Chiusura</label>
                        <input
                          type="time"
                          value={hours[day]?.close || '22:00'}
                          onChange={e => updateHour(day, 'close', e.target.value)}
                          className="border border-gray-300 rounded px-3 py-2"
                        />
                      </div>
                    </>
                  ) : (
                    <span className="text-gray-400 italic">Chiuso</span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={settings?.autoOpenClose}
                  onChange={e => updateSetting('autoOpenClose', e.target.checked)}
                  className="mr-3"
                />
                <div>
                  <p className="font-medium text-blue-900">Apertura/Chiusura Automatica</p>
                  <p className="text-sm text-blue-700">Il ristorante si aprirà e chiuderà automaticamente secondo gli orari impostati</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Ordini Tab */}
        {activeTab === 'orders' && settings && (
          <div className="space-y-6">
            {/* Pausa Ordini */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Controllo Ordini</h2>
              
              <button
                onClick={togglePauseOrders}
                className={`w-full flex items-center justify-center gap-2 px-6 py-4 rounded-lg font-medium ${
                  settings.pauseOrders
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-yellow-600 hover:bg-yellow-700 text-white'
                }`}>
                {settings.pauseOrders ? (
                  <>
                    <Play className="w-5 h-5" />
                    Riattiva Ordini
                  </>
                ) : (
                  <>
                    <Pause className="w-5 h-5" />
                    Metti in Pausa Ordini
                  </>
                )}
              </button>

              {settings.pauseOrders && settings.pauseReason && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                  <p className="text-sm text-yellow-800">
                    <strong>Motivo:</strong> {settings.pauseReason}
                  </p>
                </div>
              )}
            </div>

            {/* Impostazioni Ordini */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-bold text-gray-900 mb-4">Impostazioni Ordini</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ordini Contemporanei Massimi
                  </label>
                  <input
                    type="number"
                    value={settings.maxActiveOrders}
                    onChange={e => updateSetting('maxActiveOrders', parseInt(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2"
                    min="1"
                    max="50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tempo Preparazione Medio (minuti)
                  </label>
                  <input
                    type="number"
                    value={settings.preparationTime}
                    onChange={e => updateSetting('preparationTime', parseInt(e.target.value))}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2"
                    min="5"
                    max="120"
                  />
                </div>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.acceptOrders}
                    onChange={e => updateSetting('acceptOrders', e.target.checked)}
                    className="mr-3"
                  />
                  <span className="text-gray-700">Accetta nuovi ordini</span>
                </label>
              </div>

              <button
                onClick={saveSettings}
                disabled={loading}
                className="mt-6 w-full bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Impostazioni'}
              </button>
            </div>

            {/* Modalità Vacanza */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-bold text-gray-900 mb-4">
                <Calendar className="inline w-5 h-5 mr-2" />
                Modalità Vacanza
              </h3>
              
              <label className="flex items-center mb-4">
                <input
                  type="checkbox"
                  checked={settings.vacationMode}
                  onChange={e => updateSetting('vacationMode', e.target.checked)}
                  className="mr-3"
                />
                <span className="text-gray-700">Attiva modalità vacanza</span>
              </label>

              {settings.vacationMode && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Inizio</label>
                    <input
                      type="date"
                      value={settings.vacationStart || ''}
                      onChange={e => updateSetting('vacationStart', e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Fine</label>
                    <input
                      type="date"
                      value={settings.vacationEnd || ''}
                      onChange={e => updateSetting('vacationEnd', e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2"
                    />
                  </div>
                </div>
              )}

              <button
                onClick={saveSettings}
                disabled={loading}
                className="mt-4 w-full bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Modalità Vacanza'}
              </button>
            </div>
          </div>
        )}

        {/* Consegna Tab */}
        {activeTab === 'delivery' && settings && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Impostazioni Consegna</h2>
            
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Consegna a Domicilio</p>
                  <p className="text-sm text-gray-600">Abilita la consegna a domicilio</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.deliveryEnabled}
                    onChange={e => updateSetting('deliveryEnabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Ritiro in Negozio</p>
                  <p className="text-sm text-gray-600">Abilita il ritiro presso il ristorante</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.pickupEnabled}
                    onChange={e => updateSetting('pickupEnabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Raggio di Consegna (km)
                </label>
                <input
                  type="number"
                  value={settings.deliveryRadius}
                  onChange={e => updateSetting('deliveryRadius', parseFloat(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2"
                  min="0.5"
                  max="20"
                  step="0.5"
                />
                <p className="mt-1 text-sm text-gray-500">
                  Distanza massima per le consegne dal tuo ristorante
                </p>
              </div>

              <button
                onClick={saveSettings}
                disabled={loading}
                className="w-full bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Impostazioni'}
              </button>
            </div>
          </div>
        )}

        {/* Notifiche Tab */}
        {activeTab === 'notifications' && settings && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Preferenze Notifiche</h2>
            
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Nuovi Ordini</p>
                  <p className="text-sm text-gray-600">Ricevi notifiche per nuovi ordini</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyNewOrder}
                  onChange={e => updateSetting('notifyNewOrder', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Recensioni</p>
                  <p className="text-sm text-gray-600">Ricevi notifiche per nuove recensioni</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyReview}
                  onChange={e => updateSetting('notifyReview', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Scorte Basse</p>
                  <p className="text-sm text-gray-600">Ricevi notifiche quando i prodotti stanno finendo</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyLowStock}
                  onChange={e => updateSetting('notifyLowStock', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <button
                onClick={saveSettings}
                disabled={loading}
                className="w-full bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Preferenze'}
              </button>
            </div>
          </div>
        )}

        {/* Pagamenti Tab */}
        {activeTab === 'payments' && settings && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Metodi di Pagamento Accettati</h2>
            
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">💵 Contanti</p>
                  <p className="text-sm text-gray-600">Accetta pagamenti in contanti</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.acceptCash}
                  onChange={e => updateSetting('acceptCash', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">💳 Carte di Credito/Debito</p>
                  <p className="text-sm text-gray-600">Accetta pagamenti con carta</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.acceptCard}
                  onChange={e => updateSetting('acceptCard', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">🌐 Pagamenti Online</p>
                  <p className="text-sm text-gray-600">Accetta pagamenti online (PayPal, Stripe, ecc.)</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.acceptOnline}
                  onChange={e => updateSetting('acceptOnline', e.target.checked)}
                  className="w-5 h-5"
                />
              </label>

              <button
                onClick={saveSettings}
                disabled={loading}
                className="w-full bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {loading ? 'Salvataggio...' : 'Salva Metodi di Pagamento'}
              </button>
            </div>
          </div>
        )}

        {/* Language Tab */}
        {activeTab === 'language' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
              <Globe className="w-5 h-5 text-orange-600" />
              {t.settings.language}
            </h2>
            <LanguageSettingsRow onClick={() => setShowLanguageSelector(true)} />
          </div>
        )}
      </div>

      {/* Language Selector Dialog */}
      <LanguageSelector 
        isOpen={showLanguageSelector} 
        onClose={() => setShowLanguageSelector(false)}
        forceLightTheme={true}
      />
    </div>
  );
}
