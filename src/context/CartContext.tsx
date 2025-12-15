import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface ProductCustomization {
  ingredients: { name: string; removed: boolean; extra: boolean }[];
  notes: string;
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  restaurantId: string;
  restaurantName: string;
  customization?: ProductCustomization;
}

// Service cart item for service providers
export interface ServiceCartItem {
  serviceId: string;
  serviceName: string;
  providerId: string;
  providerName: string;
  title: string;
  description?: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  hours: number;
  image?: string;
  preferredDate?: string;
  preferredTime?: string;
  notes?: string;
}

export type CartType = 'restaurant' | 'service' | null;

interface CartContextType {
  // Restaurant cart
  items: CartItem[];
  restaurantId: string | null;
  restaurantName: string | null;
  addItem: (item: { id: string; name: string; price: number; image?: string; customization?: ProductCustomization }, restaurantId: string, restaurantName: string) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
  getItemQuantity: (itemId: string) => number;
  // Service cart
  serviceItems: ServiceCartItem[];
  providerId: string | null;
  providerName: string | null;
  cartType: CartType;
  addServiceItem: (item: ServiceCartItem) => void;
  removeServiceItem: (serviceId: string) => void;
  updateServiceHours: (serviceId: string, hours: number) => void;
  updateServiceDetails: (serviceId: string, details: Partial<ServiceCartItem>) => void;
  clearServiceCart: () => void;
  getServiceTotal: () => number;
  getServiceItemCount: () => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  // Restaurant cart state
  const [items, setItems] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('swoop_cart');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [restaurantId, setRestaurantId] = useState<string | null>(() => {
    const saved = localStorage.getItem('swoop_cart_restaurant');
    return saved || null;
  });
  
  const [restaurantName, setRestaurantName] = useState<string | null>(() => {
    const saved = localStorage.getItem('swoop_cart_restaurant_name');
    return saved || null;
  });

  // Service cart state
  const [serviceItems, setServiceItems] = useState<ServiceCartItem[]>(() => {
    const saved = localStorage.getItem('swoop_service_cart');
    return saved ? JSON.parse(saved) : [];
  });

  const [providerId, setProviderId] = useState<string | null>(() => {
    const saved = localStorage.getItem('swoop_service_provider');
    return saved || null;
  });

  const [providerName, setProviderName] = useState<string | null>(() => {
    const saved = localStorage.getItem('swoop_service_provider_name');
    return saved || null;
  });

  // Determine cart type based on what's in the cart
  const cartType: CartType = items.length > 0 ? 'restaurant' : serviceItems.length > 0 ? 'service' : null;

  // Save restaurant cart to localStorage
  useEffect(() => {
    localStorage.setItem('swoop_cart', JSON.stringify(items));
    if (restaurantId) {
      localStorage.setItem('swoop_cart_restaurant', restaurantId);
    }
    if (restaurantName) {
      localStorage.setItem('swoop_cart_restaurant_name', restaurantName);
    }
  }, [items, restaurantId, restaurantName]);

  // Save service cart to localStorage
  useEffect(() => {
    localStorage.setItem('swoop_service_cart', JSON.stringify(serviceItems));
    if (providerId) {
      localStorage.setItem('swoop_service_provider', providerId);
    }
    if (providerName) {
      localStorage.setItem('swoop_service_provider_name', providerName);
    }
  }, [serviceItems, providerId, providerName]);

  const addItem = (item: { id: string; name: string; price: number; image?: string; customization?: ProductCustomization }, newRestaurantId: string, newRestaurantName: string) => {
    // Se il carrello ha prodotti di un altro ristorante, svuotalo
    if (restaurantId && restaurantId !== newRestaurantId) {
      setItems([{ ...item, quantity: 1, restaurantId: newRestaurantId, restaurantName: newRestaurantName }]);
      setRestaurantId(newRestaurantId);
      setRestaurantName(newRestaurantName);
      return;
    }

    setRestaurantId(newRestaurantId);
    setRestaurantName(newRestaurantName);

    setItems(prev => {
      // Se ha personalizzazione, genera un ID unico per questo item personalizzato
      if (item.customization) {
        const customId = `${item.id}_${Date.now()}`;
        return [...prev, { ...item, id: customId, quantity: 1, restaurantId: newRestaurantId, restaurantName: newRestaurantName }];
      }
      
      // Altrimenti, cerca item esistente senza personalizzazione
      const existing = prev.find(i => i.id === item.id && !i.customization);
      if (existing) {
        return prev.map(i =>
          i.id === item.id && !i.customization ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1, restaurantId: newRestaurantId, restaurantName: newRestaurantName }];
    });
  };

  const removeItem = (itemId: string) => {
    setItems(prev => {
      const existing = prev.find(i => i.id === itemId);
      if (existing && existing.quantity > 1) {
        return prev.map(i =>
          i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i
        );
      }
      const newItems = prev.filter(i => i.id !== itemId);
      if (newItems.length === 0) {
        setRestaurantId(null);
        setRestaurantName(null);
        localStorage.removeItem('swoop_cart_restaurant');
        localStorage.removeItem('swoop_cart_restaurant_name');
      }
      return newItems;
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems(prev =>
      prev.map(i => (i.id === itemId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
    setRestaurantId(null);
    setRestaurantName(null);
    localStorage.removeItem('swoop_cart');
    localStorage.removeItem('swoop_cart_restaurant');
    localStorage.removeItem('swoop_cart_restaurant_name');
  };

  const getTotal = () => {
    return items.reduce((total, item) => total + item.price * item.quantity, 0);
  };

  const getItemCount = () => {
    return items.reduce((count, item) => count + item.quantity, 0);
  };

  const getItemQuantity = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    return item ? item.quantity : 0;
  };

  // Service cart functions
  const addServiceItem = (item: ServiceCartItem) => {
    // If cart has items from another provider, clear it
    if (providerId && providerId !== item.providerId) {
      setServiceItems([item]);
      setProviderId(item.providerId);
      setProviderName(item.providerName);
      return;
    }

    setProviderId(item.providerId);
    setProviderName(item.providerName);

    setServiceItems(prev => {
      const existing = prev.find(i => i.serviceId === item.serviceId);
      if (existing) {
        return prev.map(i =>
          i.serviceId === item.serviceId ? { ...i, hours: i.hours + item.hours } : i
        );
      }
      return [...prev, item];
    });
  };

  const removeServiceItem = (serviceId: string) => {
    setServiceItems(prev => {
      const newItems = prev.filter(i => i.serviceId !== serviceId);
      if (newItems.length === 0) {
        setProviderId(null);
        setProviderName(null);
        localStorage.removeItem('swoop_service_provider');
        localStorage.removeItem('swoop_service_provider_name');
      }
      return newItems;
    });
  };

  const updateServiceHours = (serviceId: string, hours: number) => {
    if (hours <= 0) {
      removeServiceItem(serviceId);
      return;
    }
    setServiceItems(prev =>
      prev.map(i => (i.serviceId === serviceId ? { ...i, hours } : i))
    );
  };

  const updateServiceDetails = (serviceId: string, details: Partial<ServiceCartItem>) => {
    setServiceItems(prev =>
      prev.map(i => (i.serviceId === serviceId ? { ...i, ...details } : i))
    );
  };

  const clearServiceCart = () => {
    setServiceItems([]);
    setProviderId(null);
    setProviderName(null);
    localStorage.removeItem('swoop_service_cart');
    localStorage.removeItem('swoop_service_provider');
    localStorage.removeItem('swoop_service_provider_name');
  };

  const getServiceTotal = () => {
    return serviceItems.reduce((total, item) => {
      if (item.priceType === 'hourly') {
        return total + item.price * item.hours;
      }
      return total + item.price;
    }, 0);
  };

  const getServiceItemCount = () => {
    return serviceItems.length;
  };

  return (
    <CartContext.Provider
      value={{
        // Restaurant cart
        items,
        restaurantId,
        restaurantName,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        getTotal,
        getItemCount,
        getItemQuantity,
        // Service cart
        serviceItems,
        providerId,
        providerName,
        cartType,
        addServiceItem,
        removeServiceItem,
        updateServiceHours,
        updateServiceDetails,
        clearServiceCart,
        getServiceTotal,
        getServiceItemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
