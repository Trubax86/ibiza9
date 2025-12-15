import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface ServiceCartItem {
  id: string;
  serviceId: string;
  serviceName: string;
  providerId: string;
  providerName: string;
  title: string;
  description?: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  hours: number; // Number of hours requested (for hourly services)
  date?: string; // Requested date
  time?: string; // Requested time
  notes?: string;
  image?: string;
}

interface ServiceCartContextType {
  items: ServiceCartItem[];
  providerId: string | null;
  providerName: string | null;
  addService: (item: Omit<ServiceCartItem, 'id'>) => void;
  removeService: (itemId: string) => void;
  updateHours: (itemId: string, hours: number) => void;
  updateServiceDetails: (itemId: string, details: Partial<ServiceCartItem>) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const ServiceCartContext = createContext<ServiceCartContextType | undefined>(undefined);

export function ServiceCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ServiceCartItem[]>(() => {
    const saved = localStorage.getItem('ibiza_service_cart');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [providerId, setProviderId] = useState<string | null>(() => {
    const saved = localStorage.getItem('ibiza_service_cart_provider');
    return saved || null;
  });
  
  const [providerName, setProviderName] = useState<string | null>(() => {
    const saved = localStorage.getItem('ibiza_service_cart_provider_name');
    return saved || null;
  });

  const [isCartOpen, setIsCartOpen] = useState(false);

  // Save cart to localStorage
  useEffect(() => {
    localStorage.setItem('ibiza_service_cart', JSON.stringify(items));
    if (providerId) {
      localStorage.setItem('ibiza_service_cart_provider', providerId);
    }
    if (providerName) {
      localStorage.setItem('ibiza_service_cart_provider_name', providerName);
    }
  }, [items, providerId, providerName]);

  const addService = (item: Omit<ServiceCartItem, 'id'>) => {
    // If cart has services from another provider, clear it first
    if (providerId && providerId !== item.providerId) {
      const newItem: ServiceCartItem = {
        ...item,
        id: `${item.serviceId}_${Date.now()}`,
      };
      setItems([newItem]);
      setProviderId(item.providerId);
      setProviderName(item.providerName);
      setIsCartOpen(true);
      return;
    }

    setProviderId(item.providerId);
    setProviderName(item.providerName);

    const newItem: ServiceCartItem = {
      ...item,
      id: `${item.serviceId}_${Date.now()}`,
    };
    
    setItems(prev => [...prev, newItem]);
    setIsCartOpen(true);
  };

  const removeService = (itemId: string) => {
    setItems(prev => {
      const newItems = prev.filter(i => i.id !== itemId);
      if (newItems.length === 0) {
        setProviderId(null);
        setProviderName(null);
        localStorage.removeItem('ibiza_service_cart_provider');
        localStorage.removeItem('ibiza_service_cart_provider_name');
      }
      return newItems;
    });
  };

  const updateHours = (itemId: string, hours: number) => {
    if (hours <= 0) {
      removeService(itemId);
      return;
    }
    setItems(prev =>
      prev.map(i => (i.id === itemId ? { ...i, hours } : i))
    );
  };

  const updateServiceDetails = (itemId: string, details: Partial<ServiceCartItem>) => {
    setItems(prev =>
      prev.map(i => (i.id === itemId ? { ...i, ...details } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
    setProviderId(null);
    setProviderName(null);
    localStorage.removeItem('ibiza_service_cart');
    localStorage.removeItem('ibiza_service_cart_provider');
    localStorage.removeItem('ibiza_service_cart_provider_name');
    setIsCartOpen(false);
  };

  const getTotal = () => {
    return items.reduce((total, item) => {
      if (item.priceType === 'hourly') {
        return total + (item.price * item.hours);
      }
      return total + item.price;
    }, 0);
  };

  const getItemCount = () => {
    return items.length;
  };

  return (
    <ServiceCartContext.Provider
      value={{
        items,
        providerId,
        providerName,
        addService,
        removeService,
        updateHours,
        updateServiceDetails,
        clearCart,
        getTotal,
        getItemCount,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </ServiceCartContext.Provider>
  );
}

export function useServiceCart() {
  const context = useContext(ServiceCartContext);
  if (!context) {
    throw new Error('useServiceCart must be used within a ServiceCartProvider');
  }
  return context;
}
