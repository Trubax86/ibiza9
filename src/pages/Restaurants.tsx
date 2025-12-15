import { useQuery } from '@tanstack/react-query'
import { getRestaurants } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency } from '@/lib/utils'
import { Star, Clock, DollarSign } from 'lucide-react'

export default function Restaurants() {
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ['restaurants'],
    queryFn: async () => {
      const res = await getRestaurants()
      return res.data.data
    },
  })

  if (isLoading) {
    return <div>Caricamento...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Ristoranti</h1>
        <p className="text-gray-500 mt-1">Gestisci i ristoranti partner</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {restaurants?.map((restaurant: any) => (
          <Card key={restaurant.id} className="overflow-hidden">
            <div className="h-48 overflow-hidden">
              <img
                src={restaurant.image}
                alt={restaurant.name}
                className="w-full h-full object-cover"
              />
            </div>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{restaurant.name}</CardTitle>
                  <p className="text-sm text-gray-500 mt-1">{restaurant.description}</p>
                </div>
                <Badge variant={restaurant.isOpen ? 'default' : 'secondary'}>
                  {restaurant.isOpen ? 'Aperto' : 'Chiuso'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                  <span className="font-medium">{restaurant.rating}</span>
                  <span className="text-gray-500">({restaurant.reviewCount} recensioni)</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="h-4 w-4" />
                  <span>{restaurant.deliveryTime}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <DollarSign className="h-4 w-4" />
                  <span>Consegna: {formatCurrency(restaurant.deliveryFee)}</span>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {restaurant.categories.map((category: string) => (
                  <Badge key={category} variant="outline" className="text-xs">
                    {category}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
