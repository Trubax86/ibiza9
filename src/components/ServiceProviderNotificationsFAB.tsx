/**
 * Service Provider Notifications FAB - Floating Action Button per notifiche richieste servizi
 * Mostra nuove richieste di ingaggio e aggiornamenti
 */

import { useState, useEffect, useRef } from 'react';
// Helper to dispatch tab change event
const dispatchTabChange = (tab: string) => {
  window.dispatchEvent(new CustomEvent('service-provider-tab-change', { detail: tab }));
};
import { Bell, X, Briefcase, Clock, User, MessageCircle } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { useLanguage } from '../i18n/LanguageContext';
import { requestNotificationPermission, playNotificationSound } from '../services/webNotificationService';
import { getFirebaseApp } from '../config/firebase';

interface ServiceRequest {
  id: string;
  customerName: string;
  customerPhone?: string;
  serviceName: string;
  status: string;
  createdAt: Date;
  message?: string;
}

export default function ServiceProviderNotificationsFAB() {
  const { t } = useLanguage();
  const sp = (t.serviceProviderDashboard as any);
  const [newRequests, setNewRequests] = useState<ServiceRequest[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const prevCountRef = useRef(0);

  // Request notification permission on mount
  useEffect(() => {
    requestNotificationPermission();
  }, []);

  // Subscribe to service provider's new requests
  useEffect(() => {
    const loadRequests = async () => {
      try {
        const app = getFirebaseApp();
        const auth = getAuth(app);
        const db = getFirestore(app);
        
        if (!auth.currentUser) return;

        // Query for service provider's pending/confirmed requests
        const q = query(
          collection(db, 'serviceRequests'),
          where('providerId', '==', auth.currentUser.uid),
          where('status', 'in', ['pending', 'confirmed', 'in_progress'])
        );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const requestsData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            customerName: data.customerName || data.userName || 'Cliente',
            customerPhone: data.customerPhone || data.userPhone,
            serviceName: data.serviceName || data.listingTitle || 'Servizio',
            status: data.status || 'pending',
            createdAt: data.createdAt?.toDate() || new Date(),
            message: data.message || data.description,
          };
        });

        // Check for new requests
        const newCount = requestsData.filter(r => r.status === 'pending').length;
        if (newCount > prevCountRef.current && prevCountRef.current > 0) {
          // New request received - notify
          playNotificationSound();
          setIsAnimating(true);
          setTimeout(() => setIsAnimating(false), 1000);

          // Show browser notification
          if (Notification.permission === 'granted') {
            const latestRequest = requestsData.find(r => r.status === 'pending');
            if (latestRequest) {
              new Notification('🔧 Nuova Richiesta!', {
                body: `${latestRequest.customerName} - ${latestRequest.serviceName}`,
                icon: '/icon.png',
                tag: `request-${latestRequest.id}`,
              });
            }
          }
        }
        prevCountRef.current = newCount;

        // Sort by date (newest first)
        requestsData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setNewRequests(requestsData);
      });
      
        return () => unsubscribe();
      } catch (error) {
        console.error('Error subscribing to requests:', error);
      }
    };
    
    loadRequests();
  }, []);

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: sp?.newRequest || 'New Request',
      confirmed: sp?.statusConfirmed || 'Confirmed',
      in_progress: sp?.statusInProgress || 'In Progress',
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'text-yellow-600 bg-yellow-100',
      confirmed: 'text-blue-600 bg-blue-100',
      in_progress: 'text-orange-600 bg-orange-100',
    };
    return colors[status] || 'text-gray-600 bg-gray-100';
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  };

  const pendingCount = newRequests.filter(r => r.status === 'pending').length;

  return (
    <>
      {/* FAB Button */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
          isAnimating ? 'animate-bounce' : ''
        } ${showPanel ? 'bg-gray-700' : newRequests.length === 0 ? 'bg-gray-400 hover:bg-gray-500' : pendingCount > 0 ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
      >
        {showPanel ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <>
            <Bell className="w-6 h-6 text-white" />
            {newRequests.length > 0 && (
              <span className={`absolute -top-1 -right-1 w-6 h-6 text-white text-xs font-bold rounded-full flex items-center justify-center ${
                pendingCount > 0 ? 'bg-yellow-500 animate-pulse' : 'bg-blue-800'
              }`}>
                {newRequests.length}
              </span>
            )}
          </>
        )}
      </button>

      {/* Notifications Panel */}
      {showPanel && (
        <div className="fixed bottom-24 right-6 z-50 w-80 max-h-96 bg-white rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          {/* Header */}
          <div className={`text-white px-4 py-3 ${pendingCount > 0 ? 'bg-red-600' : 'bg-blue-600'}`}>
            <h3 className="font-bold flex items-center gap-2">
              <Briefcase className="w-5 h-5" />
              {sp?.requestsToManage || 'Requests to Manage'} ({newRequests.length})
            </h3>
            {pendingCount > 0 && (
              <p className="text-sm text-red-100 mt-1">
                ⚠️ {pendingCount} {sp?.requestsAwaitingConfirmation || 'awaiting confirmation'}
              </p>
            )}
          </div>

          {/* Requests List */}
          <div className="max-h-72 overflow-y-auto">
            {newRequests.length === 0 ? (
              <div className="p-8 text-center">
                <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">{sp?.noRequestsToManage || 'No requests to manage'}</p>
                <p className="text-sm text-gray-400 mt-1">{sp?.newRequestsWillAppear || 'New requests will appear here'}</p>
              </div>
            ) : (
              newRequests.map(request => (
                <div
                  key={request.id}
                  onClick={() => {
                    dispatchTabChange('requests');
                    setShowPanel(false);
                  }}
                  className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                    request.status === 'pending' ? 'bg-yellow-50' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      request.status === 'pending' ? 'bg-yellow-100' : 'bg-gray-100'
                    }`}>
                      {request.status === 'pending' ? (
                        <Clock className="w-5 h-5 text-yellow-600" />
                      ) : (
                        <User className="w-5 h-5 text-gray-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{request.customerName}</p>
                      <p className="text-xs text-gray-500 truncate">{request.serviceName}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(request.status)}`}>
                        {getStatusLabel(request.status)}
                      </span>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {request.message && (
                        <MessageCircle className="w-4 h-4 text-blue-500 mb-1" />
                      )}
                      <p className="text-xs text-gray-500">{formatTime(request.createdAt)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-gray-50 border-t">
            <button
              onClick={() => {
                dispatchTabChange('requests');
                setShowPanel(false);
              }}
              className="w-full py-2 text-center text-blue-600 font-medium hover:bg-blue-50 rounded-lg transition-colors"
            >
              {sp?.goToRequestsManagement || 'Go to Requests Management'} →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
