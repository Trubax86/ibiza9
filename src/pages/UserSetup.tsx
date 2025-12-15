import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, CreditCard, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import WelcomePage from './WelcomePage';
import AddressAutocomplete from '../components/AddressAutocomplete';

interface SetupData {
  firstName: string;
  lastName: string;
  phonePrefix: string;
  phoneNumber: string;
  street: string;
  streetNumber: string;
  floor: string;
  apartment: string;
  city: string;
  postalCode: string;
  country: string;
  paymentType: 'card' | 'paypal' | 'crypto' | 'cash';
  stripeToken?: string;
  paypalEmail?: string;
}

// Lista prefissi telefonici mondiali
const PHONE_PREFIXES = [
  { code: '+1', country: '🇺🇸 Stati Uniti', flag: '🇺🇸' },
  { code: '+1', country: '🇨🇦 Canada', flag: '🇨🇦' },
  { code: '+7', country: '🇷🇺 Russia', flag: '🇷🇺' },
  { code: '+20', country: '🇪🇬 Egitto', flag: '🇪🇬' },
  { code: '+27', country: '🇿🇦 Sudafrica', flag: '🇿🇦' },
  { code: '+30', country: '🇬🇷 Grecia', flag: '🇬🇷' },
  { code: '+31', country: '🇳🇱 Paesi Bassi', flag: '🇳🇱' },
  { code: '+32', country: '🇧🇪 Belgio', flag: '🇧🇪' },
  { code: '+33', country: '🇫🇷 Francia', flag: '🇫🇷' },
  { code: '+34', country: '🇪🇸 Spagna', flag: '🇪🇸' },
  { code: '+39', country: '🇮🇹 Italia', flag: '🇮🇹' },
  { code: '+40', country: '🇷🇴 Romania', flag: '🇷🇴' },
  { code: '+41', country: '🇨🇭 Svizzera', flag: '🇨🇭' },
  { code: '+43', country: '🇦🇹 Austria', flag: '🇦🇹' },
  { code: '+44', country: '🇬🇧 Regno Unito', flag: '🇬🇧' },
  { code: '+45', country: '🇩🇰 Danimarca', flag: '🇩🇰' },
  { code: '+46', country: '🇸🇪 Svezia', flag: '🇸🇪' },
  { code: '+47', country: '🇳🇴 Norvegia', flag: '🇳🇴' },
  { code: '+48', country: '🇵🇱 Polonia', flag: '🇵🇱' },
  { code: '+49', country: '🇩🇪 Germania', flag: '🇩🇪' },
  { code: '+51', country: '🇵🇪 Perù', flag: '🇵🇪' },
  { code: '+52', country: '🇲🇽 Messico', flag: '🇲🇽' },
  { code: '+53', country: '🇨🇺 Cuba', flag: '🇨🇺' },
  { code: '+54', country: '🇦🇷 Argentina', flag: '🇦🇷' },
  { code: '+55', country: '🇧🇷 Brasile', flag: '🇧🇷' },
  { code: '+56', country: '🇨🇱 Cile', flag: '🇨🇱' },
  { code: '+57', country: '🇨🇴 Colombia', flag: '🇨🇴' },
  { code: '+58', country: '🇻🇪 Venezuela', flag: '🇻🇪' },
  { code: '+60', country: '🇲🇾 Malesia', flag: '🇲🇾' },
  { code: '+61', country: '🇦🇺 Australia', flag: '🇦🇺' },
  { code: '+62', country: '🇮🇩 Indonesia', flag: '🇮🇩' },
  { code: '+63', country: '🇵🇭 Filippine', flag: '🇵🇭' },
  { code: '+64', country: '🇳🇿 Nuova Zelanda', flag: '🇳🇿' },
  { code: '+65', country: '🇸🇬 Singapore', flag: '🇸🇬' },
  { code: '+66', country: '🇹🇭 Thailandia', flag: '🇹🇭' },
  { code: '+81', country: '🇯🇵 Giappone', flag: '🇯🇵' },
  { code: '+82', country: '🇰🇷 Corea del Sud', flag: '🇰🇷' },
  { code: '+84', country: '🇻🇳 Vietnam', flag: '🇻🇳' },
  { code: '+86', country: '🇨🇳 Cina', flag: '🇨🇳' },
  { code: '+90', country: '🇹🇷 Turchia', flag: '🇹🇷' },
  { code: '+91', country: '🇮🇳 India', flag: '🇮🇳' },
  { code: '+92', country: '🇵🇰 Pakistan', flag: '🇵🇰' },
  { code: '+93', country: '🇦🇫 Afghanistan', flag: '🇦🇫' },
  { code: '+94', country: '🇱🇰 Sri Lanka', flag: '🇱🇰' },
  { code: '+95', country: '🇲🇲 Myanmar', flag: '🇲🇲' },
  { code: '+98', country: '🇮🇷 Iran', flag: '🇮🇷' },
  { code: '+212', country: '🇲🇦 Marocco', flag: '🇲🇦' },
  { code: '+213', country: '🇩🇿 Algeria', flag: '🇩🇿' },
  { code: '+216', country: '🇹🇳 Tunisia', flag: '🇹🇳' },
  { code: '+218', country: '🇱🇾 Libia', flag: '🇱🇾' },
  { code: '+220', country: '🇬🇲 Gambia', flag: '🇬🇲' },
  { code: '+234', country: '🇳🇬 Nigeria', flag: '🇳🇬' },
  { code: '+351', country: '🇵🇹 Portogallo', flag: '🇵🇹' },
  { code: '+352', country: '🇱🇺 Lussemburgo', flag: '🇱🇺' },
  { code: '+353', country: '🇮🇪 Irlanda', flag: '🇮🇪' },
  { code: '+354', country: '🇮🇸 Islanda', flag: '🇮🇸' },
  { code: '+355', country: '🇦🇱 Albania', flag: '🇦🇱' },
  { code: '+356', country: '🇲🇹 Malta', flag: '🇲🇹' },
  { code: '+357', country: '🇨🇾 Cipro', flag: '🇨🇾' },
  { code: '+358', country: '🇫🇮 Finlandia', flag: '🇫🇮' },
  { code: '+370', country: '🇱🇹 Lituania', flag: '🇱🇹' },
  { code: '+371', country: '🇱🇻 Lettonia', flag: '🇱🇻' },
  { code: '+372', country: '🇪🇪 Estonia', flag: '🇪🇪' },
  { code: '+380', country: '🇺🇦 Ucraina', flag: '🇺🇦' },
  { code: '+381', country: '🇷🇸 Serbia', flag: '🇷🇸' },
  { code: '+385', country: '🇭🇷 Croazia', flag: '🇭🇷' },
  { code: '+386', country: '🇸🇮 Slovenia', flag: '🇸🇮' },
  { code: '+420', country: '🇨🇿 Repubblica Ceca', flag: '🇨🇿' },
  { code: '+421', country: '🇸🇰 Slovacchia', flag: '🇸🇰' },
  { code: '+971', country: '🇦🇪 Emirati Arabi', flag: '🇦🇪' },
  { code: '+972', country: '🇮🇱 Israele', flag: '🇮🇱' },
  { code: '+974', country: '🇶🇦 Qatar', flag: '🇶🇦' },
];

// Lista completa paesi del mondo
const COUNTRIES = [
  { code: 'AF', name: 'Afghanistan', flag: '🇦🇫' },
  { code: 'AL', name: 'Albania', flag: '🇦🇱' },
  { code: 'DZ', name: 'Algeria', flag: '🇩🇿' },
  { code: 'AD', name: 'Andorra', flag: '🇦🇩' },
  { code: 'AO', name: 'Angola', flag: '🇦🇴' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'AM', name: 'Armenia', flag: '🇦🇲' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'AT', name: 'Austria', flag: '🇦🇹' },
  { code: 'AZ', name: 'Azerbaijan', flag: '🇦🇿' },
  { code: 'BS', name: 'Bahamas', flag: '🇧🇸' },
  { code: 'BH', name: 'Bahrain', flag: '🇧🇭' },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩' },
  { code: 'BY', name: 'Belarus', flag: '🇧🇾' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
  { code: 'BZ', name: 'Belize', flag: '🇧🇿' },
  { code: 'BJ', name: 'Benin', flag: '🇧🇯' },
  { code: 'BT', name: 'Bhutan', flag: '🇧🇹' },
  { code: 'BO', name: 'Bolivia', flag: '🇧🇴' },
  { code: 'BA', name: 'Bosnia and Herzegovina', flag: '🇧🇦' },
  { code: 'BW', name: 'Botswana', flag: '🇧🇼' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'BN', name: 'Brunei', flag: '🇧🇳' },
  { code: 'BG', name: 'Bulgaria', flag: '🇧🇬' },
  { code: 'BF', name: 'Burkina Faso', flag: '🇧🇫' },
  { code: 'BI', name: 'Burundi', flag: '🇧🇮' },
  { code: 'KH', name: 'Cambodia', flag: '🇰🇭' },
  { code: 'CM', name: 'Cameroon', flag: '🇨🇲' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'CV', name: 'Cape Verde', flag: '🇨🇻' },
  { code: 'CF', name: 'Central African Republic', flag: '🇨🇫' },
  { code: 'TD', name: 'Chad', flag: '🇹🇩' },
  { code: 'CL', name: 'Chile', flag: '🇨🇱' },
  { code: 'CN', name: 'China', flag: '🇨🇳' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'KM', name: 'Comoros', flag: '🇰🇲' },
  { code: 'CG', name: 'Congo', flag: '🇨🇬' },
  { code: 'CR', name: 'Costa Rica', flag: '🇨🇷' },
  { code: 'HR', name: 'Croatia', flag: '🇭🇷' },
  { code: 'CU', name: 'Cuba', flag: '🇨🇺' },
  { code: 'CY', name: 'Cyprus', flag: '🇨🇾' },
  { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿' },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰' },
  { code: 'DJ', name: 'Djibouti', flag: '🇩🇯' },
  { code: 'DO', name: 'Dominican Republic', flag: '🇩🇴' },
  { code: 'EC', name: 'Ecuador', flag: '🇪🇨' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬' },
  { code: 'SV', name: 'El Salvador', flag: '🇸🇻' },
  { code: 'GQ', name: 'Equatorial Guinea', flag: '🇬🇶' },
  { code: 'ER', name: 'Eritrea', flag: '🇪🇷' },
  { code: 'EE', name: 'Estonia', flag: '🇪🇪' },
  { code: 'ET', name: 'Ethiopia', flag: '🇪🇹' },
  { code: 'FJ', name: 'Fiji', flag: '🇫🇯' },
  { code: 'FI', name: 'Finland', flag: '🇫🇮' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'GA', name: 'Gabon', flag: '🇬🇦' },
  { code: 'GM', name: 'Gambia', flag: '🇬🇲' },
  { code: 'GE', name: 'Georgia', flag: '🇬🇪' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'GH', name: 'Ghana', flag: '🇬🇭' },
  { code: 'GR', name: 'Greece', flag: '🇬🇷' },
  { code: 'GT', name: 'Guatemala', flag: '🇬🇹' },
  { code: 'GN', name: 'Guinea', flag: '🇬🇳' },
  { code: 'GW', name: 'Guinea-Bissau', flag: '🇬🇼' },
  { code: 'GY', name: 'Guyana', flag: '🇬🇾' },
  { code: 'HT', name: 'Haiti', flag: '🇭🇹' },
  { code: 'HN', name: 'Honduras', flag: '🇭🇳' },
  { code: 'HU', name: 'Hungary', flag: '🇭🇺' },
  { code: 'IS', name: 'Iceland', flag: '🇮🇸' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'IR', name: 'Iran', flag: '🇮🇷' },
  { code: 'IQ', name: 'Iraq', flag: '🇮🇶' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'IL', name: 'Israel', flag: '🇮🇱' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'CI', name: 'Ivory Coast', flag: '🇨🇮' },
  { code: 'JM', name: 'Jamaica', flag: '🇯🇲' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'JO', name: 'Jordan', flag: '🇯🇴' },
  { code: 'KZ', name: 'Kazakhstan', flag: '🇰🇿' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪' },
  { code: 'KW', name: 'Kuwait', flag: '🇰🇼' },
  { code: 'KG', name: 'Kyrgyzstan', flag: '🇰🇬' },
  { code: 'LA', name: 'Laos', flag: '🇱🇦' },
  { code: 'LV', name: 'Latvia', flag: '🇱🇻' },
  { code: 'LB', name: 'Lebanon', flag: '🇱🇧' },
  { code: 'LS', name: 'Lesotho', flag: '🇱🇸' },
  { code: 'LR', name: 'Liberia', flag: '🇱🇷' },
  { code: 'LY', name: 'Libya', flag: '🇱🇾' },
  { code: 'LI', name: 'Liechtenstein', flag: '🇱🇮' },
  { code: 'LT', name: 'Lithuania', flag: '🇱🇹' },
  { code: 'LU', name: 'Luxembourg', flag: '🇱🇺' },
  { code: 'MK', name: 'North Macedonia', flag: '🇲🇰' },
  { code: 'MG', name: 'Madagascar', flag: '🇲🇬' },
  { code: 'MW', name: 'Malawi', flag: '🇲🇼' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾' },
  { code: 'MV', name: 'Maldives', flag: '🇲🇻' },
  { code: 'ML', name: 'Mali', flag: '🇲🇱' },
  { code: 'MT', name: 'Malta', flag: '🇲🇹' },
  { code: 'MR', name: 'Mauritania', flag: '🇲🇷' },
  { code: 'MU', name: 'Mauritius', flag: '🇲🇺' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'MD', name: 'Moldova', flag: '🇲🇩' },
  { code: 'MC', name: 'Monaco', flag: '🇲🇨' },
  { code: 'MN', name: 'Mongolia', flag: '🇲🇳' },
  { code: 'ME', name: 'Montenegro', flag: '🇲🇪' },
  { code: 'MA', name: 'Morocco', flag: '🇲🇦' },
  { code: 'MZ', name: 'Mozambique', flag: '🇲🇿' },
  { code: 'MM', name: 'Myanmar', flag: '🇲🇲' },
  { code: 'NA', name: 'Namibia', flag: '🇳🇦' },
  { code: 'NP', name: 'Nepal', flag: '🇳🇵' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'NI', name: 'Nicaragua', flag: '🇳🇮' },
  { code: 'NE', name: 'Niger', flag: '🇳🇪' },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴' },
  { code: 'OM', name: 'Oman', flag: '🇴🇲' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰' },
  { code: 'PA', name: 'Panama', flag: '🇵🇦' },
  { code: 'PG', name: 'Papua New Guinea', flag: '🇵🇬' },
  { code: 'PY', name: 'Paraguay', flag: '🇵🇾' },
  { code: 'PE', name: 'Peru', flag: '🇵🇪' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦' },
  { code: 'RO', name: 'Romania', flag: '🇷🇴' },
  { code: 'RU', name: 'Russia', flag: '🇷🇺' },
  { code: 'RW', name: 'Rwanda', flag: '🇷🇼' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'SN', name: 'Senegal', flag: '🇸🇳' },
  { code: 'RS', name: 'Serbia', flag: '🇷🇸' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'SK', name: 'Slovakia', flag: '🇸🇰' },
  { code: 'SI', name: 'Slovenia', flag: '🇸🇮' },
  { code: 'SO', name: 'Somalia', flag: '🇸🇴' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'SS', name: 'South Sudan', flag: '🇸🇸' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: 'SD', name: 'Sudan', flag: '🇸🇩' },
  { code: 'SR', name: 'Suriname', flag: '🇸🇷' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'SY', name: 'Syria', flag: '🇸🇾' },
  { code: 'TW', name: 'Taiwan', flag: '🇹🇼' },
  { code: 'TJ', name: 'Tajikistan', flag: '🇹🇯' },
  { code: 'TZ', name: 'Tanzania', flag: '🇹🇿' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'TG', name: 'Togo', flag: '🇹🇬' },
  { code: 'TT', name: 'Trinidad and Tobago', flag: '🇹🇹' },
  { code: 'TN', name: 'Tunisia', flag: '🇹🇳' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
  { code: 'TM', name: 'Turkmenistan', flag: '🇹🇲' },
  { code: 'UG', name: 'Uganda', flag: '🇺🇬' },
  { code: 'UA', name: 'Ukraine', flag: '🇺🇦' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'UY', name: 'Uruguay', flag: '🇺🇾' },
  { code: 'UZ', name: 'Uzbekistan', flag: '🇺🇿' },
  { code: 'VE', name: 'Venezuela', flag: '🇻🇪' },
  { code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
  { code: 'YE', name: 'Yemen', flag: '🇾🇪' },
  { code: 'ZM', name: 'Zambia', flag: '🇿🇲' },
  { code: 'ZW', name: 'Zimbabwe', flag: '🇿🇼' },
];

export default function UserSetup() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  // Skip welcome if already seen from WelcomeStandalone
  const [showWelcome, setShowWelcome] = useState(() => {
    return !localStorage.getItem('welcomeSeen');
  });
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const [setupData, setSetupData] = useState<SetupData>({
    firstName: '',
    lastName: '',
    phonePrefix: '+34',
    phoneNumber: '',
    street: '',
    streetNumber: '',
    floor: '',
    apartment: '',
    city: '',
    postalCode: '',
    country: 'Spain',
    paymentType: 'card',
  });

  const [showPrefixDropdown, setShowPrefixDropdown] = useState(false);
  const [prefixSearch, setPrefixSearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [showManualAddress, setShowManualAddress] = useState(false);

  // Validazione numero di telefono
  const isPhoneValid = () => {
    const phoneDigits = setupData.phoneNumber.replace(/\D/g, '');
    return phoneDigits.length >= 6 && phoneDigits.length <= 15;
  };

  // Filtra prefissi in base alla ricerca
  const filteredPrefixes = PHONE_PREFIXES.filter(p => 
    p.country.toLowerCase().includes(prefixSearch.toLowerCase()) ||
    p.code.includes(prefixSearch)
  );

  // Filtra paesi in base alla ricerca
  const filteredCountries = COUNTRIES.filter(c => 
    c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
    c.code.toLowerCase().includes(countrySearch.toLowerCase())
  );

  // Trova il paese selezionato
  const selectedCountry = COUNTRIES.find(c => c.name === setupData.country) || COUNTRIES.find(c => c.code === 'ES');

  const updateData = (field: keyof SetupData, value: string) => {
    setSetupData(prev => ({ ...prev, [field]: value }));
  };

  const skipPaymentSetup = async () => {
    setLoading(true);
    
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      // Importa servizio Firestore
      const { completeUserSetup } = await import('../services/firestoreService');
      
      // Aggiorna profilo in Firestore SENZA metodo di pagamento
      await completeUserSetup(user.uid, {
        firstName: setupData.firstName,
        lastName: setupData.lastName,
        phoneNumber: `${setupData.phonePrefix} ${setupData.phoneNumber}`,
        address: {
          street: setupData.street,
          streetNumber: setupData.streetNumber,
          floor: setupData.floor,
          apartment: setupData.apartment,
          city: setupData.city,
          postalCode: setupData.postalCode,
          country: setupData.country,
        },
        paymentMethod: null, // Nessun metodo di pagamento
      });
      
      // Aggiorna user in localStorage
      const updatedUser = {
        ...user,
        firstName: setupData.firstName,
        lastName: setupData.lastName,
        phoneNumber: `${setupData.phonePrefix} ${setupData.phoneNumber}`,
        isSetupComplete: true,
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      // Redirect to app
      navigate('/app');
    } catch (error) {
      console.error('Setup error:', error);
      alert(t.setup.setupError);
    }
    
    setLoading(false);
  };

  const completeSetup = async () => {
    setLoading(true);
    
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      // Importa servizio Firestore
      const { completeUserSetup } = await import('../services/firestoreService');
      
      // Aggiorna profilo in Firestore
      await completeUserSetup(user.uid, {
        firstName: setupData.firstName,
        lastName: setupData.lastName,
        phoneNumber: `${setupData.phonePrefix} ${setupData.phoneNumber}`,
        address: {
          street: setupData.street,
          streetNumber: setupData.streetNumber,
          floor: setupData.floor,
          apartment: setupData.apartment,
          city: setupData.city,
          postalCode: setupData.postalCode,
          country: setupData.country,
        },
        paymentMethod: {
          type: setupData.paymentType,
          ...(setupData.paypalEmail ? { paypalEmail: setupData.paypalEmail } : {}),
        },
      });
      
      // Aggiorna user in localStorage
      const updatedUser = {
        ...user,
        firstName: setupData.firstName,
        lastName: setupData.lastName,
        phoneNumber: `${setupData.phonePrefix} ${setupData.phoneNumber}`,
        isSetupComplete: true,
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      // Redirect to app
      navigate('/app');
    } catch (error) {
      console.error('Setup error:', error);
      alert(t.setup.setupError);
    }
    
    setLoading(false);
  };

  // Show Welcome Page first
  if (showWelcome) {
    return <WelcomePage onContinue={() => setShowWelcome(false)} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black flex items-center justify-center p-4">
      {/* Superlux background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-80 h-80 bg-gray-400/10 rounded-full blur-3xl" />
      </div>
      
      <div className="relative max-w-2xl w-full bg-gradient-to-b from-gray-800/90 to-gray-900/90 backdrop-blur-sm rounded-3xl shadow-2xl p-8 border border-amber-500/20">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-3">
            <div className="w-14 h-14 bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl flex items-center justify-center shadow-lg">
              <img src="/icon.png" alt="Ibiza" className="w-10 h-10" />
            </div>
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 bg-clip-text text-transparent">{t.setup.welcomeToIbiza}</h1>
          <p className="text-gray-400 mt-2">
            {t.setup.completeProfile}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 1 ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg' : 'bg-gray-700 text-gray-400'
            }`}>
              {currentStep > 1 ? <Check className="w-5 h-5" /> : '1'}
            </div>
            <div className={`w-20 h-1 transition-all ${currentStep >= 2 ? 'bg-gradient-to-r from-amber-500 to-amber-600' : 'bg-gray-700'}`} />
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 2 ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg' : 'bg-gray-700 text-gray-400'
            }`}>
              {currentStep > 2 ? <Check className="w-5 h-5" /> : '2'}
            </div>
            <div className={`w-20 h-1 transition-all ${currentStep >= 3 ? 'bg-gradient-to-r from-amber-500 to-amber-600' : 'bg-gray-700'}`} />
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 3 ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg' : 'bg-gray-700 text-gray-400'
            }`}>
              {currentStep > 3 ? <Check className="w-5 h-5" /> : '3'}
            </div>
          </div>
        </div>

        {/* Step 1: Dati Personali */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center">
                <User className="w-5 h-5 text-gray-900" />
              </div>
              <h2 className="text-xl font-bold text-white">{t.setup.personalData}</h2>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  {t.setup.firstName} *
                </label>
                <input
                  type="text"
                  value={setupData.firstName}
                  onChange={(e) => updateData('firstName', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                  placeholder="Mario"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  {t.setup.lastName} *
                </label>
                <input
                  type="text"
                  value={setupData.lastName}
                  onChange={(e) => updateData('lastName', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                  placeholder="Rossi"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {t.setup.phone} *
              </label>
              <div className="flex gap-2">
                {/* Dropdown Prefisso */}
                <div className="relative w-40">
                  <button
                    type="button"
                    onClick={() => setShowPrefixDropdown(!showPrefixDropdown)}
                    className="w-full px-3 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white text-left flex items-center justify-between"
                  >
                    <span className="font-medium">{setupData.phonePrefix}</span>
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </button>
                  
                  {showPrefixDropdown && (
                    <div className="absolute z-50 mt-1 w-80 bg-white border border-gray-300 rounded-lg shadow-xl max-h-80 overflow-hidden">
                      {/* Search */}
                      <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
                        <input
                          type="text"
                          value={prefixSearch}
                          onChange={(e) => setPrefixSearch(e.target.value)}
                          placeholder={t.setup.searchCountryOrPrefix}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      
                      {/* Lista Prefissi con Scrollbar Moderna */}
                      <div className="overflow-y-auto max-h-64 scrollbar-thin scrollbar-thumb-primary scrollbar-track-gray-100">
                        {filteredPrefixes.map((prefix, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => {
                              updateData('phonePrefix', prefix.code);
                              setShowPrefixDropdown(false);
                              setPrefixSearch('');
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-primary/10 transition-colors flex items-center gap-3 border-b border-gray-100 last:border-0"
                          >
                            <span className="text-xl">{prefix.flag}</span>
                            <span className="flex-1 text-sm text-gray-700">{prefix.country.replace(/🇦-🇿 /, '')}</span>
                            <span className="font-semibold text-primary">{prefix.code}</span>
                          </button>
                        ))}
                        {filteredPrefixes.length === 0 && (
                          <div className="px-4 py-8 text-center text-gray-500 text-sm">
                            {t.setup.noCountryFound}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Input Numero */}
                <input
                  type="tel"
                  value={setupData.phoneNumber}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^0-9]/g, '');
                    updateData('phoneNumber', value);
                  }}
                  className={`flex-1 px-4 py-3 bg-gray-700/50 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400 ${
                    setupData.phoneNumber && !isPhoneValid() 
                      ? 'border-red-500 bg-red-900/20' 
                      : 'border-gray-600'
                  }`}
                  placeholder="123 456 789"
                  required
                />
              </div>
              {setupData.phoneNumber && !isPhoneValid() && (
                <p className="mt-1 text-sm text-red-400">⚠️ {t.setup.enterValidNumber}</p>
              )}
              {setupData.phoneNumber && isPhoneValid() && (
                <p className="mt-1 text-sm text-green-400">✓ {t.setup.validNumber}</p>
              )}
            </div>

            <button
              onClick={() => setCurrentStep(2)}
              disabled={!setupData.firstName || !setupData.lastName || !setupData.phoneNumber || !isPhoneValid()}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 py-3 rounded-xl font-semibold hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl">
              {t.setup.continue}
            </button>
          </div>
        )}

        {/* Step 2: Indirizzo */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center">
                <MapPin className="w-5 h-5 text-gray-900" />
              </div>
              <h2 className="text-xl font-bold text-white">{t.setup.deliveryAddress}</h2>
            </div>

            {/* Google Places Autocomplete */}
            <div>
              <AddressAutocomplete
                placeholder={t.setup.searchAddress}
                onAddressSelect={(address) => {
                  setSetupData(prev => ({
                    ...prev,
                    street: address.street,
                    streetNumber: address.streetNumber,
                    city: address.city,
                    postalCode: address.postalCode,
                    country: address.country || prev.country
                  }));
                  setShowManualAddress(true);
                }}
              />
            </div>

            {/* Toggle per inserimento manuale */}
            <button
              type="button"
              onClick={() => setShowManualAddress(!showManualAddress)}
              className="flex items-center gap-2 text-sm text-amber-400 hover:text-amber-300 transition-colors"
            >
              {showManualAddress ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {t.setup.orEnterManually}
            </button>

            {/* Campi manuali (visibili dopo autocomplete o toggle) */}
            {showManualAddress && (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.street} *
                    </label>
                    <input
                      type="text"
                      value={setupData.street}
                      onChange={(e) => updateData('street', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="Via Roma"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.streetNumber} *
                    </label>
                    <input
                      type="text"
                      value={setupData.streetNumber}
                      onChange={(e) => updateData('streetNumber', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="15"
                      required
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.floor}
                    </label>
                    <input
                      type="text"
                      value={setupData.floor}
                      onChange={(e) => updateData('floor', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="3"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.apartment}
                    </label>
                    <input
                      type="text"
                      value={setupData.apartment}
                      onChange={(e) => updateData('apartment', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="A"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.city} *
                    </label>
                    <input
                      type="text"
                      value={setupData.city}
                      onChange={(e) => updateData('city', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="Madrid"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      {t.setup.postalCode} *
                    </label>
                    <input
                      type="text"
                      value={setupData.postalCode}
                      onChange={(e) => updateData('postalCode', e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                      placeholder="28001"
                      required
                    />
                  </div>
                </div>

                <div className="relative">
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t.setup.country} *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                    className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white text-left flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-xl">{selectedCountry?.flag}</span>
                      <span>{selectedCountry?.name}</span>
                    </span>
                    <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showCountryDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  
                  {showCountryDropdown && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-hidden">
                      <div className="p-2 border-b">
                        <input
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder={t.setup.searchCountryOrPrefix}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent"
                          autoFocus
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredCountries.length > 0 ? (
                          filteredCountries.map((country) => (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => {
                                updateData('country', country.name);
                                setShowCountryDropdown(false);
                                setCountrySearch('');
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-3 ${
                                setupData.country === country.name ? 'bg-primary/10' : ''
                              }`}
                            >
                              <span className="text-xl">{country.flag}</span>
                              <span className="text-sm">{country.name}</span>
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3 text-sm text-gray-500">{t.setup.noCountryFound}</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="flex gap-4">
              <button
                onClick={() => setCurrentStep(1)}
                className="flex-1 bg-gray-700 text-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-600 transition-all">
                {t.setup.back}
              </button>
              <button
                onClick={() => setCurrentStep(3)}
                disabled={!setupData.street || !setupData.streetNumber || !setupData.city || !setupData.postalCode}
                className="flex-1 bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 py-3 rounded-xl font-semibold hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl">
                {t.setup.continue}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Pagamento */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-gray-900" />
              </div>
              <h2 className="text-xl font-bold text-white">{t.setup.paymentMethod}</h2>
            </div>

            <div className="space-y-4">
              {/* Carta di Credito/Debito */}
              <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                setupData.paymentType === 'card' ? 'border-amber-500 bg-amber-500/10' : 'border-gray-600 hover:border-amber-400'
              }`}>
                <input
                  type="radio"
                  name="payment"
                  value="card"
                  checked={setupData.paymentType === 'card'}
                  onChange={(e) => updateData('paymentType', e.target.value as any)}
                  className="mr-3 accent-amber-500"
                />
                <div className="flex-1">
                  <p className="font-medium text-white">💳 {t.payments?.creditCard || t.setup.creditDebitCard}</p>
                  <p className="text-sm text-gray-400">{t.setup.securePaymentStripe}</p>
                </div>
              </label>

              {/* PayPal */}
              <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                setupData.paymentType === 'paypal' ? 'border-amber-500 bg-amber-500/10' : 'border-gray-600 hover:border-amber-400'
              }`}>
                <input
                  type="radio"
                  name="payment"
                  value="paypal"
                  checked={setupData.paymentType === 'paypal'}
                  onChange={(e) => updateData('paymentType', e.target.value as any)}
                  className="mr-3 accent-amber-500"
                />
                <div className="flex-1">
                  <p className="font-medium text-white">🅿️ PayPal</p>
                  <p className="text-sm text-gray-400">{t.setup.payWithPaypal}</p>
                </div>
              </label>

              {/* Criptovalute */}
              <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                setupData.paymentType === 'crypto' ? 'border-amber-500 bg-amber-500/10' : 'border-gray-600 hover:border-amber-400'
              }`}>
                <input
                  type="radio"
                  name="payment"
                  value="crypto"
                  checked={setupData.paymentType === 'crypto'}
                  onChange={(e) => updateData('paymentType', e.target.value as any)}
                  className="mr-3 accent-amber-500"
                />
                <div className="flex-1">
                  <p className="font-medium text-white">₿ {t.payments?.crypto || 'Crypto'}</p>
                  <p className="text-sm text-gray-400">{t.payments?.cryptoPayment || 'Pay with Bitcoin, Ethereum or other cryptocurrencies'}</p>
                </div>
              </label>

              {/* Contanti */}
              <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                setupData.paymentType === 'cash' ? 'border-amber-500 bg-amber-500/10' : 'border-gray-600 hover:border-amber-400'
              }`}>
                <input
                  type="radio"
                  name="payment"
                  value="cash"
                  checked={setupData.paymentType === 'cash'}
                  onChange={(e) => updateData('paymentType', e.target.value as any)}
                  className="mr-3 accent-amber-500"
                />
                <div className="flex-1">
                  <p className="font-medium text-white">💵 {t.payments?.cash || 'Cash'}</p>
                  <p className="text-sm text-gray-400">{t.payments?.cashOnDelivery || 'Pay in cash upon delivery'}</p>
                </div>
              </label>
            </div>

            {/* PayPal Email */}
            {setupData.paymentType === 'paypal' && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  {t.setup.paypalEmail}
                </label>
                <input
                  type="email"
                  value={setupData.paypalEmail || ''}
                  onChange={(e) => updateData('paypalEmail', e.target.value)}
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                  placeholder="tuo@email.com"
                />
              </div>
            )}

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
              <p className="text-sm text-amber-300">
                ℹ️ {t.setup.paymentMethodInfo}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex gap-4">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="flex-1 bg-gray-700 text-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-600 transition-all">
                  {t.setup.back}
                </button>
                <button
                  onClick={completeSetup}
                  disabled={loading}
                  className="flex-1 bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 py-3 rounded-xl font-semibold hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 transition-all shadow-lg hover:shadow-xl">
                  {loading ? t.setup.completing : t.setup.completeSetup}
                </button>
              </div>
              
              <button
                onClick={skipPaymentSetup}
                disabled={loading}
                className="w-full bg-gray-800 border-2 border-gray-600 text-gray-400 py-3 rounded-xl font-medium hover:bg-gray-700 hover:border-amber-500/50 transition-all disabled:opacity-50">
                ⏭️ {t.setup.configureLater}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
