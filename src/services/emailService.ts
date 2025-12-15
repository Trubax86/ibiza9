// Servizio Email con EmailJS (gratuito, senza backend)
// Per configurare: https://www.emailjs.com/
// 1. Crea account gratuito
// 2. Aggiungi email service (Gmail, Outlook, etc.)
// 3. Crea template email
// 4. Copia Service ID, Template ID e Public Key

const EMAILJS_SERVICE_ID = 'service_jk87tis';
const EMAILJS_TEMPLATE_ZM = 'template_dhd6esi'; // Template per Zone Manager
const EMAILJS_TEMPLATE_RIDER = 'template_sjpappp'; // Template per Rider
const EMAILJS_TEMPLATE_RESTAURANT = 'template_sjpappp'; // Template per Ristorante (usa stesso template rider)
const EMAILJS_PUBLIC_KEY = 'qhEOPZPu2p2Lpt6C-';

// Genera codice univoco
// ZM-XXXXX per Zone Manager
// RD-XXXXX per Rider
// RS-XXXXX per Restaurant
// SP-XXXXX per Service Provider
export const generateInviteCode = (role: 'zone_manager' | 'rider' | 'restaurant' | 'service_provider'): string => {
  const prefixMap: Record<string, string> = {
    'zone_manager': 'ZM',
    'rider': 'RD',
    'restaurant': 'RS',
    'service_provider': 'SP'
  };
  const prefix = prefixMap[role] || 'SP';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Escludo caratteri ambigui (0, O, 1, I)
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${code}`;
};

// Template email per Zone Manager
const getZoneManagerEmailTemplate = (code: string, inviterName: string) => ({
  subject: '🏝️ Benvenuto nel team Ibiza - Il tuo codice di attivazione',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #2563eb; margin: 0;">🏝️ Ibiza</h1>
        <p style="color: #666; margin-top: 5px;">At Your Service</p>
      </div>
      
      <div style="background: linear-gradient(135deg, #2563eb 0%, #0891b2 100%); color: white; padding: 30px; border-radius: 16px; text-align: center; margin-bottom: 30px;">
        <h2 style="margin: 0 0 10px 0;">Benvenuto nel Team! 🎉</h2>
        <p style="margin: 0; opacity: 0.9;">Sei stato invitato come Zone Manager</p>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Ciao! 👋
      </p>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        <strong>${inviterName}</strong> ti ha invitato a far parte del team Ibiza come <strong>Zone Manager</strong>. 
        Sarai responsabile della gestione dei rider e degli ordini nella tua zona.
      </p>
      
      <div style="background: #f8fafc; border: 2px dashed #2563eb; border-radius: 12px; padding: 25px; text-align: center; margin: 30px 0;">
        <p style="color: #666; margin: 0 0 10px 0; font-size: 14px;">Il tuo codice di attivazione:</p>
        <div style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 4px; font-family: monospace;">
          ${code}
        </div>
        <p style="color: #999; margin: 15px 0 0 0; font-size: 12px;">
          Inserisci questo codice durante la registrazione
        </p>
      </div>
      
      <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 15px; border-radius: 0 8px 8px 0; margin: 20px 0;">
        <p style="color: #065f46; margin: 0; font-size: 14px;">
          <strong>Come iniziare:</strong><br>
          1. Vai su <a href="https://ibiza.app" style="color: #2563eb;">ibiza.app</a><br>
          2. Registrati con questa email<br>
          3. Inserisci il codice di attivazione<br>
          4. Completa il tuo profilo
        </p>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Non vediamo l'ora di averti nel team! 🚀
      </p>
      
      <div style="border-top: 1px solid #eee; margin-top: 30px; padding-top: 20px; text-align: center; color: #999; font-size: 12px;">
        <p>© 2024 Ibiza At Your Service. Tutti i diritti riservati.</p>
        <p>Questa email è stata inviata automaticamente. Non rispondere a questo messaggio.</p>
      </div>
    </div>
  `
});

// Template email per Restaurant
const getRestaurantEmailTemplate = (code: string, inviterName: string, zoneName: string) => ({
  subject: '🍽️ Unisciti a Ibiza - Il tuo codice di attivazione attività',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f97316; margin: 0;">🏝️ Ibiza</h1>
        <p style="color: #666; margin-top: 5px;">At Your Service</p>
      </div>
      
      <div style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 30px; border-radius: 16px; text-align: center; margin-bottom: 30px;">
        <h2 style="margin: 0 0 10px 0;">Fai Crescere la Tua Attività! 🍽️</h2>
        <p style="margin: 0; opacity: 0.9;">Sei stato invitato come Partner</p>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Ciao! 👋
      </p>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        <strong>${inviterName}</strong> ti ha invitato a unirti a Ibiza come <strong>Partner</strong> 
        nella zona <strong>${zoneName}</strong>.
      </p>
      
      <div style="background: #fff7ed; border: 2px dashed #f97316; border-radius: 12px; padding: 25px; text-align: center; margin: 30px 0;">
        <p style="color: #666; margin: 0 0 10px 0; font-size: 14px;">Il tuo codice di attivazione:</p>
        <div style="font-size: 32px; font-weight: bold; color: #f97316; letter-spacing: 4px; font-family: monospace;">
          ${code}
        </div>
        <p style="color: #999; margin: 15px 0 0 0; font-size: 12px;">
          Inserisci questo codice durante la registrazione
        </p>
      </div>
      
      <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 0 8px 8px 0; margin: 20px 0;">
        <p style="color: #92400e; margin: 0; font-size: 14px;">
          <strong>Come iniziare:</strong><br>
          1. Vai su ibiza.app/register<br>
          2. Registrati con questa email<br>
          3. Inserisci il codice di attivazione<br>
          4. Configura il tuo menu e inizia a ricevere ordini!
        </p>
      </div>
      
      <div style="background: #f0fdf4; padding: 20px; border-radius: 12px; margin: 20px 0;">
        <h3 style="color: #166534; margin: 0 0 10px 0;">💰 Perché Ibiza?</h3>
        <ul style="color: #166534; margin: 0; padding-left: 20px; font-size: 14px;">
          <li>Commissioni competitive</li>
          <li>Gestione ordini semplice</li>
          <li>Pagamenti rapidi</li>
          <li>Supporto dedicato</li>
        </ul>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Buon lavoro! 🚀
      </p>
      
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; text-align: center; color: #999; font-size: 12px;">
        <p>Questa email è stata inviata automaticamente. Non rispondere a questo messaggio.</p>
      </div>
    </div>
  `
});

// Template email per Rider
const getRiderEmailTemplate = (code: string, inviterName: string, zoneName: string) => ({
  subject: '🚴 Unisciti a Ibiza - Il tuo codice di attivazione rider',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f97316; margin: 0;">🏝️ Ibiza</h1>
        <p style="color: #666; margin-top: 5px;">At Your Service</p>
      </div>
      
      <div style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 30px; border-radius: 16px; text-align: center; margin-bottom: 30px;">
        <h2 style="margin: 0 0 10px 0;">Inizia a Consegnare! 🚴</h2>
        <p style="margin: 0; opacity: 0.9;">Sei stato invitato come Rider</p>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Ciao! 👋
      </p>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        <strong>${inviterName}</strong> ti ha invitato a unirti al team Ibiza come <strong>Rider</strong> 
        nella zona <strong>${zoneName}</strong>.
      </p>
      
      <div style="background: #fff7ed; border: 2px dashed #f97316; border-radius: 12px; padding: 25px; text-align: center; margin: 30px 0;">
        <p style="color: #666; margin: 0 0 10px 0; font-size: 14px;">Il tuo codice di attivazione:</p>
        <div style="font-size: 32px; font-weight: bold; color: #f97316; letter-spacing: 4px; font-family: monospace;">
          ${code}
        </div>
        <p style="color: #999; margin: 15px 0 0 0; font-size: 12px;">
          Inserisci questo codice durante la registrazione
        </p>
      </div>
      
      <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 0 8px 8px 0; margin: 20px 0;">
        <p style="color: #92400e; margin: 0; font-size: 14px;">
          <strong>Come iniziare:</strong><br>
          1. Scarica l'app Ibiza Riders<br>
          2. Registrati con questa email<br>
          3. Inserisci il codice di attivazione<br>
          4. Completa il tuo profilo e inizia a guadagnare!
        </p>
      </div>
      
      <div style="background: #f0fdf4; padding: 20px; border-radius: 12px; margin: 20px 0;">
        <h3 style="color: #166534; margin: 0 0 10px 0;">💰 Perché Ibiza?</h3>
        <ul style="color: #166534; margin: 0; padding-left: 20px; font-size: 14px;">
          <li>Guadagni competitivi</li>
          <li>Orari flessibili</li>
          <li>Pagamenti rapidi</li>
          <li>Supporto dedicato</li>
        </ul>
      </div>
      
      <p style="color: #333; font-size: 16px; line-height: 1.6;">
        Buone consegne! 🚀
      </p>
      
      <div style="border-top: 1px solid #eee; margin-top: 30px; padding-top: 20px; text-align: center; color: #999; font-size: 12px;">
        <p>© 2024 Ibiza At Your Service. Tutti i diritti riservati.</p>
        <p>Questa email è stata inviata automaticamente. Non rispondere a questo messaggio.</p>
      </div>
    </div>
  `
});

// Invia email (simulata - per invio reale installare @emailjs/browser)
export const sendInviteEmail = async (
  toEmail: string,
  code: string,
  role: 'zone_manager' | 'rider' | 'restaurant' | 'service_provider',
  inviterName: string,
  zoneName?: string
): Promise<boolean> => {
  try {
    // Prepara template - service_provider usa lo stesso template di restaurant
    const template = role === 'zone_manager' 
      ? getZoneManagerEmailTemplate(code, inviterName)
      : role === 'restaurant' || role === 'service_provider'
      ? getRestaurantEmailTemplate(code, inviterName, zoneName || 'Non specificata')
      : getRiderEmailTemplate(code, inviterName, zoneName || 'Non specificata');

    // Simulazione invio email - log in console
    console.log('📧 EMAIL SIMULATA');
    console.log('================');
    console.log('To:', toEmail);
    console.log('Subject:', template.subject);
    console.log('Code:', code);
    console.log('Role:', role);
    console.log('Inviter:', inviterName);
    if (zoneName) console.log('Zone:', zoneName);
    console.log('================');
    
    // Invia email con EmailJS
    const emailjs = await import('@emailjs/browser');
    const templateId = role === 'zone_manager' 
      ? EMAILJS_TEMPLATE_ZM 
      : (role === 'restaurant' || role === 'service_provider')
      ? EMAILJS_TEMPLATE_RESTAURANT 
      : EMAILJS_TEMPLATE_RIDER;
    await emailjs.send(
      EMAILJS_SERVICE_ID,
      templateId,
      {
        to_email: toEmail,
        invite_code: code,
        inviter_name: inviterName,
        zone_name: zoneName || '',
        subject: template.subject,
        message_html: template.html,
      },
      EMAILJS_PUBLIC_KEY
    );

    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
};

// Valida formato codice
export const isValidInviteCode = (code: string): boolean => {
  // Formato: XX-XXXXXX (2 lettere - 6 caratteri alfanumerici)
  const regex = /^(ZM|RD|RS|SP)-[A-Z0-9]{6}$/;
  return regex.test(code.toUpperCase());
};

// Estrai ruolo dal codice
export const getRoleFromCode = (code: string): 'zone_manager' | 'rider' | 'restaurant' | 'service_provider' | null => {
  const upperCode = code.toUpperCase();
  if (upperCode.startsWith('ZM-')) return 'zone_manager';
  if (upperCode.startsWith('RD-')) return 'rider';
  if (upperCode.startsWith('RS-')) return 'restaurant';
  if (upperCode.startsWith('SP-')) return 'service_provider';
  return null;
};
