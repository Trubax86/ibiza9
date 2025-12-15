/**
 * Work Requests Page - Gestione richieste di lavoro
 * Per SuperUser e Zone Manager
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Briefcase, 
  Bike, 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  CheckCircle, 
  XCircle,
  ChevronDown,
  ChevronUp,
  Building,
  User,
  FileText
} from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, getDocs, updateDoc, deleteDoc } from 'firebase/firestore';
import { useLanguage } from '../i18n/LanguageContext';
import BrandLogo from '../components/BrandLogo';
import { 
  getAllWorkRequests, 
  getWorkRequestsByZone,
  updateWorkRequestStatus,
  WorkRequest 
} from '../services/workRequestService';
import { generateInviteCode, sendInviteEmail } from '../services/emailService';
import InviteCodeDialog from '../components/InviteCodeDialog';
import { getFirebaseApp } from '../config/firebase';

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected';
type FilterType = 'all' | 'rider' | 'zone_manager' | 'restaurant' | 'service_provider';

interface InviteDialogData {
  isOpen: boolean;
  email: string;
  code: string;
  role: 'zone_manager' | 'rider' | 'restaurant' | 'service_provider';
  inviterName: string;
  zoneName?: string;
  restaurantName?: string;
  serviceName?: string;
}

export default function WorkRequests() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [requests, setRequests] = useState<WorkRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<'superuser' | 'zone_manager' | null>(null);
  const [, setUserZoneId] = useState<string | undefined>();
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('pending');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [inviteDialogData, setInviteDialogData] = useState<InviteDialogData>({
    isOpen: false,
    email: '',
    code: '',
    role: 'rider',
    inviterName: '',
  });

  useEffect(() => {
    loadUserAndRequests();
  }, []);

  const loadUserAndRequests = async () => {
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const user = auth.currentUser;

      if (!user) {
        navigate('/auth');
        return;
      }

      // Get user role
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.data();
      
      if (!userData) {
        navigate('/app');
        return;
      }

      const role = userData.role || userData.userRole;
      
      if (role !== 'superuser' && role !== 'zone_manager') {
        navigate('/app');
        return;
      }

      setUserRole(role);
      
      if (role === 'zone_manager') {
        setUserZoneId(userData.zoneId);
      }

      // Load requests based on role
      let loadedRequests: WorkRequest[];
      
      if (role === 'superuser') {
        loadedRequests = await getAllWorkRequests();
      } else {
        loadedRequests = await getWorkRequestsByZone(userData.zoneId);
      }

      setRequests(loadedRequests);
    } catch (error) {
      console.error('Error loading requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (requestId: string) => {
    const request = requests.find(r => r.id === requestId);
    if (!request) return;
    
    setProcessingId(requestId);
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      console.log('Step 1: Getting current user info...');
      // Get current user info for inviter name
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`.trim()
        : currentUserData?.email || 'Admin';
      console.log('Step 1 OK - Inviter:', inviterName);
      
      // Generate invite code based on role
      const roleType = request.type as 'rider' | 'zone_manager' | 'restaurant' | 'service_provider';
      const inviteCode = generateInviteCode(roleType);
      const zoneName = request.desiredZone || 'Non specificata';
      
      console.log('Step 2: Checking if user exists...');
      // Check if user already exists
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', request.userEmail.toLowerCase()));
      const existingUserSnapshot = await getDocs(existingUserQuery);
      console.log('Step 2 OK - User exists:', !existingUserSnapshot.empty);
      
      if (!existingUserSnapshot.empty) {
        console.log('Step 3a: Updating existing user...');
        // User exists - update their role
        const existingUserDoc = existingUserSnapshot.docs[0];
        await updateDoc(doc(db, 'users', existingUserDoc.id), {
          role: roleType,
          previousRole: existingUserDoc.data().role,
          isSetupComplete: false, // Must redo setup
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          roleAssignedAt: new Date(),
          updatedAt: new Date(),
          ...(request.existingZoneId ? { zoneId: request.existingZoneId } : {}),
          ...(zoneName ? { zoneName: zoneName } : {}),
          // Restaurant specific
          ...(roleType === 'restaurant' && request.businessName ? { 
            restaurantName: request.businessName,
            businessAddress: request.businessAddress,
            vatNumber: request.vatNumber,
            selfDelivery: request.selfDelivery,
            cuisineType: request.cuisineType,
          } : {}),
          // Service Provider specific
          ...(roleType === 'service_provider' && request.businessName ? { 
            serviceName: request.businessName,
            businessAddress: request.businessAddress,
            vatNumber: request.vatNumber,
            selfDelivery: request.selfDelivery,
            serviceType: request.serviceType,
            customServiceType: request.customServiceType,
            serviceDescription: request.serviceDescription,
            hourlyRate: request.hourlyRate,
            acceptsCash: request.acceptsCash,
            isOccasional: request.isOccasional,
          } : {}),
        });
        console.log('Step 3a OK - User updated');
        
        // Delete any existing pending user
        console.log('Step 3b: Deleting pending user...');
        try {
          await deleteDoc(doc(db, 'pendingUsers', request.userEmail.toLowerCase()));
          console.log('Step 3b OK - Pending user deleted');
        } catch (e) {
          console.log('Step 3b - No pending user to delete');
        }
      } else {
        console.log('Step 3: Creating pending user...');
        // New user - create pending user entry
        await setDoc(doc(db, 'pendingUsers', request.userEmail.toLowerCase()), {
          email: request.userEmail.toLowerCase(),
          role: roleType,
          inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          invitedAt: new Date(),
          status: 'pending',
          zoneId: request.existingZoneId,
          zoneName: zoneName,
          fullName: request.fullName,
          phone: request.phone,
          // For zone_manager, include businesses list
          ...(roleType === 'zone_manager' && request.businesses ? { businesses: request.businesses } : {}),
          // Restaurant specific
          ...(roleType === 'restaurant' ? { 
            restaurantName: request.businessName,
            businessAddress: request.businessAddress,
            vatNumber: request.vatNumber,
            selfDelivery: request.selfDelivery,
            cuisineType: request.cuisineType,
          } : {}),
          // Service Provider specific
          ...(roleType === 'service_provider' ? { 
            serviceName: request.businessName,
            businessAddress: request.businessAddress,
            vatNumber: request.vatNumber,
            selfDelivery: request.selfDelivery,
            serviceType: request.serviceType,
            customServiceType: request.customServiceType,
            serviceDescription: request.serviceDescription,
            hourlyRate: request.hourlyRate,
            acceptsCash: request.acceptsCash,
            isOccasional: request.isOccasional,
          } : {}),
        });
        console.log('Step 3 OK - Pending user created');
      }
      
      console.log('Step 4: Sending invite email...');
      // Send invite email
      await sendInviteEmail(
        request.userEmail,
        inviteCode,
        roleType,
        inviterName,
        zoneName
      );
      console.log('Step 4 OK - Email sent');
      
      console.log('Step 5: Updating work request status...');
      // Update request status
      await updateWorkRequestStatus(requestId, 'approved', `Codice invito: ${inviteCode}`);
      console.log('Step 5 OK - Request status updated');
      
      setRequests(prev => 
        prev.map(r => r.id === requestId ? { ...r, status: 'approved' } : r)
      );
      
      // Show invite dialog
      setInviteDialogData({
        isOpen: true,
        email: request.userEmail,
        code: inviteCode,
        role: roleType,
        inviterName: inviterName,
        zoneName: zoneName,
        restaurantName: roleType === 'restaurant' ? request.businessName : undefined,
        serviceName: roleType === 'service_provider' ? request.businessName : undefined,
      });
      
    } catch (error: any) {
      console.error('Error approving request:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      alert(`Errore durante l'approvazione: ${error?.message || error}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId: string, reason?: string) => {
    setProcessingId(requestId);
    try {
      await updateWorkRequestStatus(requestId, 'rejected', reason);
      setRequests(prev => 
        prev.map(r => r.id === requestId ? { ...r, status: 'rejected', rejectionReason: reason } : r)
      );
    } catch (error) {
      console.error('Error rejecting request:', error);
    } finally {
      setProcessingId(null);
    }
  };

  const filteredRequests = requests.filter(r => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (filterType !== 'all' && r.type !== filterType) return false;
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <Clock className="w-3 h-3" />
            {t.workWithUs.requestPending}
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <CheckCircle className="w-3 h-3" />
            {t.workWithUs.requestApproved}
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
            <XCircle className="w-3 h-3" />
            {t.workWithUs.requestRejected}
          </span>
        );
      default:
        return null;
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(
      language === 'it' ? 'it-IT' : language === 'es' ? 'es-ES' : 'en-US',
      { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate(-1)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <BrandLogo size="lg" subtitle={t.workWithUs.workRequests} />
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="flex flex-wrap gap-4">
            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="all">{t.common.all}</option>
                <option value="pending">{t.workWithUs.pendingRequests}</option>
                <option value="approved">{t.workWithUs.approvedRequests}</option>
                <option value="rejected">{t.workWithUs.rejectedRequests}</option>
              </select>
            </div>

            {/* Type Filter (only for SuperUser) */}
            {userRole === 'superuser' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.workWithUs.selectRole}</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as FilterType)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="all">{t.common.all}</option>
                  <option value="rider">{t.workWithUs.rider}</option>
                  <option value="zone_manager">{t.workWithUs.zoneManager}</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-yellow-50 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-yellow-600">
              {requests.filter(r => r.status === 'pending').length}
            </p>
            <p className="text-sm text-yellow-700">{t.workWithUs.pendingRequests}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {requests.filter(r => r.status === 'approved').length}
            </p>
            <p className="text-sm text-green-700">{t.workWithUs.approvedRequests}</p>
          </div>
          <div className="bg-red-50 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-red-600">
              {requests.filter(r => r.status === 'rejected').length}
            </p>
            <p className="text-sm text-red-700">{t.workWithUs.rejectedRequests}</p>
          </div>
        </div>

        {/* Requests List */}
        {filteredRequests.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Briefcase className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">{t.workWithUs.noRequests}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRequests.map((request) => (
              <div key={request.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                {/* Request Header */}
                <div 
                  className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setExpandedRequest(expandedRequest === request.id ? null : request.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                        request.type === 'rider' ? 'bg-green-100' : 'bg-purple-100'
                      }`}>
                        {request.type === 'rider' ? (
                          <Bike className="w-6 h-6 text-green-600" />
                        ) : (
                          <Briefcase className="w-6 h-6 text-purple-600" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-900">{request.fullName}</h3>
                          {/* Badge Occasionale se manca P.IVA */}
                          {(request as any).isOccasional && (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
                              ⚠️ {t.workWithUs.occasionalBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500">
                          {request.type === 'rider' ? t.workWithUs.rider : 
                           request.type === 'restaurant' ? t.workWithUs.restaurant :
                           request.type === 'service_provider' ? t.workWithUs.serviceProvider :
                           t.workWithUs.zoneManager}
                          {' • '}{request.desiredZone}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getStatusBadge(request.status)}
                      {expandedRequest === request.id ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Details */}
                {expandedRequest === request.id && (
                  <div className="border-t border-gray-100 p-4 bg-gray-50">
                    <div className="grid md:grid-cols-2 gap-4 mb-4">
                      {/* Contact Info */}
                      <div className="space-y-2">
                        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                          <User className="w-4 h-4" />
                          {t.workWithUs.personalInfo}
                        </h4>
                        <div className="bg-white rounded-lg p-3 space-y-2">
                          <p className="text-sm flex items-center gap-2">
                            <Mail className="w-4 h-4 text-gray-400" />
                            {request.userEmail}
                          </p>
                          <p className="text-sm flex items-center gap-2">
                            <Phone className="w-4 h-4 text-gray-400" />
                            {request.phone}
                          </p>
                        </div>
                      </div>

                      {/* Zone Info */}
                      <div className="space-y-2">
                        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          {t.workWithUs.zoneInfo}
                        </h4>
                        <div className="bg-white rounded-lg p-3 space-y-2">
                          <p className="text-sm">
                            <span className="text-gray-500">{t.workWithUs.desiredZone}:</span>{' '}
                            <span className="font-medium">{request.desiredZone}</span>
                          </p>
                          <p className="text-sm">
                            {request.isNewZone ? (
                              <span className="text-orange-600 font-medium">{t.workWithUs.newZone}</span>
                            ) : (
                              <span className="text-green-600 font-medium">{t.workWithUs.existingZone}</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Businesses List (for Zone Manager) */}
                    {request.type === 'zone_manager' && request.businesses && request.businesses.length > 0 && (
                      <div className="mb-4">
                        <h4 className="font-semibold text-gray-800 flex items-center gap-2 mb-2">
                          <Building className="w-4 h-4" />
                          {t.workWithUs.businessList} ({request.businesses.length})
                        </h4>
                        <div className="bg-white rounded-lg p-3 max-h-48 overflow-y-auto">
                          <div className="space-y-2">
                            {request.businesses.map((business, index) => (
                              <div key={index} className="text-sm border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                                <p className="font-medium">{business.name}</p>
                                <p className="text-gray-500">{business.address}</p>
                                <p className="text-gray-400">{business.contact}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Metadata */}
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {formatDate(request.createdAt)}
                      </span>
                      {request.rejectionReason && (
                        <span className="text-red-600">
                          <FileText className="w-4 h-4 inline mr-1" />
                          {request.rejectionReason}
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    {request.status === 'pending' && (
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleApprove(request.id)}
                          disabled={processingId === request.id}
                          className="flex-1 bg-green-600 text-white py-2 rounded-lg font-medium hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          <CheckCircle className="w-4 h-4" />
                          {t.workWithUs.approve}
                        </button>
                        <button
                          onClick={() => {
                            const reason = prompt('Motivo del rifiuto (opzionale):');
                            handleReject(request.id, reason || undefined);
                          }}
                          disabled={processingId === request.id}
                          className="flex-1 bg-red-600 text-white py-2 rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          <XCircle className="w-4 h-4" />
                          {t.workWithUs.reject}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Invite Code Dialog */}
      <InviteCodeDialog
        isOpen={inviteDialogData.isOpen}
        onClose={() => setInviteDialogData({ ...inviteDialogData, isOpen: false })}
        email={inviteDialogData.email}
        code={inviteDialogData.code}
        role={inviteDialogData.role}
        inviterName={inviteDialogData.inviterName}
        zoneName={inviteDialogData.zoneName}
        restaurantName={inviteDialogData.restaurantName}
      />
    </div>
  );
}
