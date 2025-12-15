import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getOrders, updateOrderStatus } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { formatCurrency, formatDateTime, getOrderStatusColor, getOrderStatusLabel } from '@/lib/utils'

export default function Orders() {
  const queryClient = useQueryClient()

  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await getOrders()
      return res.data.data
    },
  })

  const updateStatus = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: string }) =>
      updateOrderStatus(orderId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })

  if (isLoading) {
    return <div>Caricamento...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Ordini</h1>
        <p className="text-gray-500 mt-1">Gestisci tutti gli ordini della piattaforma</p>
      </div>

      <div className="grid gap-4">
        {orders?.map((order: any) => (
          <Card key={order.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">{order.orderNumber}</CardTitle>
                  <p className="text-sm text-gray-500 mt-1">
                    {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${getOrderStatusColor(order.status)}`}>
                  {getOrderStatusLabel(order.status)}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500">Cliente</p>
                  <p className="text-sm font-semibold mt-1">{order.customer.name}</p>
                  <p className="text-xs text-gray-500">{order.customer.phone}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Ristorante</p>
                  <p className="text-sm font-semibold mt-1">{order.restaurant.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Totale</p>
                  <p className="text-lg font-bold mt-1">{formatCurrency(order.total)}</p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-medium text-gray-500 mb-2">Prodotti</p>
                <div className="space-y-1">
                  {order.items.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {order.status !== 'delivered' && order.status !== 'cancelled' && (
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ orderId: order.id, status: 'confirmed' })}
                    disabled={order.status !== 'pending'}
                  >
                    Conferma
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ orderId: order.id, status: 'preparing' })}
                    disabled={order.status !== 'confirmed'}
                  >
                    In Preparazione
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ orderId: order.id, status: 'ready' })}
                    disabled={order.status !== 'preparing'}
                  >
                    Pronto
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateStatus.mutate({ orderId: order.id, status: 'cancelled' })}
                  >
                    Annulla
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
