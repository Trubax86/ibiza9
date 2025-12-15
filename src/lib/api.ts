import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Dashboard
export const getDashboardStats = () => api.get('/dashboard/stats');
export const getOrdersByStatus = () => api.get('/dashboard/orders-by-status');
export const getRevenueData = () => api.get('/dashboard/revenue');

// Orders
export const getOrders = (params?: any) => api.get('/orders', { params });
export const getOrder = (id: string) => api.get(`/orders/${id}`);
export const createOrder = (data: any) => api.post('/orders', data);
export const updateOrderStatus = (id: string, status: string) =>
  api.patch(`/orders/${id}/status`, { status });
export const assignRider = (orderId: string, riderId: string) =>
  api.patch(`/orders/${orderId}/assign-rider`, { riderId });

// Restaurants
export const getRestaurants = (params?: any) => api.get('/restaurants', { params });
export const getRestaurant = (id: string) => api.get(`/restaurants/${id}`);

// Riders
export const getRiders = (params?: any) => api.get('/riders', { params });
export const getRider = (id: string) => api.get(`/riders/${id}`);
export const updateRiderAvailability = (id: string, isAvailable: boolean) =>
  api.patch(`/riders/${id}/availability`, { isAvailable });
