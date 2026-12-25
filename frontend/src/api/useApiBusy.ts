import { useSyncExternalStore } from 'react'
import { apiActivity } from './client'

const isBusy = () => apiActivity.pending() > 0

/** `true` enquanto houver alguma chamada à API em andamento. */
export function useApiBusy(): boolean {
  return useSyncExternalStore(apiActivity.subscribe, isBusy)
}
