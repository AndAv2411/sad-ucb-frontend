import { useQuery } from '@tanstack/vue-query'
import { getDashboard } from '@/api/dashboard'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
  })
}
