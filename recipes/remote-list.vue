<script setup lang="ts">
import type { IListFetchPayload } from '#layers/ui/app/components/List/types/list-fetch.type'

type Customer = { id: string, label: string }
const customers = ref<Customer[]>([])

function loadCustomers({ search, abortController }: IListFetchPayload) {
  return $fetch<{ data: Customer[] }>('/api/customers', {
    query: { search },
    signal: abortController?.signal,
  })
}
</script>

<template>
  <List
    v-model:items="customers"
    :load-data="{ fnc: loadCustomers, immediate: false, onSearch: 250, payloadKey: 'data' }"
    :search-config="{ enabled: true, minChars: 2, syncWithLoad: true }"
    no-filter
  />
</template>
