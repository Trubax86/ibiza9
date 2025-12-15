import { useQuery } from '@tanstack/react-query'
import { getRiders } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency } from '@/lib/utils'
import { Bike, Star } from 'lucide-react'

export default function Riders() {
  const { data: riders, isLoading } = useQuery({
    queryKey: ['riders'],
    queryFn: async () => {
      const res = await getRiders()
      return res.data.data
    },
  })

  if (isLoading) {
    return <div>Caricamento...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Riders</h1>
        <p className="text-gray-500 mt-1">Gestisci i riders della piattaforma</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {riders?.map((rider: any) => (
          <Card key={rider.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-primary flex items-center justify-center text-white font-bold text-lg">
                    {rider.name.charAt(0)}
                  </div>
                  <div>
                    <CardTitle className="text-lg">{rider.name}</CardTitle>
                    <p className="text-sm text-gray-500">{rider.phone}</p>
                  </div>
                </div>
                <Badge variant={rider.isAvailable ? 'default' : 'secondary'}>
                  {rider.isAvailable ? 'Disponibile' : 'Occupato'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Veicolo</span>
                  <div className="flex items-center gap-1">
                    <Bike className="h-4 w-4" />
                    <span className="text-sm font-medium capitalize">{rider.vehicleType}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Rating</span>
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                    <span className="text-sm font-medium">{rider.rating}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Consegne Totali</span>
                  <span className="text-sm font-medium">{rider.totalDeliveries}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Guadagni</span>
                  <span className="text-sm font-bold text-green-600">
                    {formatCurrency(rider.earnings)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
