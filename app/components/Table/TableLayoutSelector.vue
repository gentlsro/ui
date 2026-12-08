<script setup lang="ts" vapor>
// Types
import type { ITableLayout } from './types/table-layout.type'

// Functions
import { useTableAutoFit } from './composables/useTableAutoFit'
import { tableApplyLayout } from './functions/table-apply-layout'
import { tableDeleteLayout } from './functions/table-delete-layout'
import { tableGetLayoutMeta } from './functions/table-get-layout-meta'

// Store
import { useTableStore } from './stores/table.store'

// Utils
const { isLoading, fn } = useFn({
  source: { type: 'component', name: 'TableLayoutSelector' },
})
const { fitColumns } = useTableAutoFit()

// Store
const store = useTableStore()
const {
  state,
  modifiers,
  onDataFetchQueue,
  customData,
} = store

const {
  deleteLayout = tableDeleteLayout,
  getLayoutMeta = tableGetLayoutMeta,
} = modifiers.value ?? {}

// Layout
const isOptionsDialogOpen = ref(false)
const isLayoutSaveDialogOpen = ref(false)
const layoutSelected = ref<ITableLayout>()
const search = ref('')

function handleLayoutEdit(layout: any) {
  $hide()
  layoutSelected.value = layout
  isLayoutSaveDialogOpen.value = true
}

async function handleDelete(layout: any) {
  await deleteLayout({
    layout,
    layouts: state.value.layouts,
    fn,
    customData: customData.value,
  })

  $hide({ all: true })
}

function handleLayoutApply(layout?: ITableLayout) {
  tableApplyLayout({ layout, getStore: () => store })

  onDataFetchQueue.value.push(fitColumns)
  $hide()
}
</script>

<template>
  <Btn
    icon="i-lucide:layout-template"
    :aria-label="$t('table.useLayout')"
    p="!x-2"
    size="sm"
    class="table-toolbar-btn"
    no-uppercase
  >
    <!-- Label -->
    <div class="items-center hidden @2xl:flex gap-1">
      <span text="xs">
        {{ $t('table.useLayout') }}
      </span>
    </div>

    <div class="i-lucide:chevron-down w-3.5 h-3.5 opacity-60 shrink-0 chevron-icon" />

    <!-- Layout selector menu -->
    <Menu
      placement="bottom-end"
      w="100"
      :offset="4"
      no-uplift
    >
      <List
        v-model:search="search"
        :items="state.layouts"
        item-label="name"
        data-cy="scheme-search"
        :search-config="{ inputProps: { size: 'sm' } }"
        :ui="{ rowClass: ({ defaults }) => `${defaults.all} flex-col cursor-pointer items-start! p-y-1.5 rounded-lg border-1 border-true-gray-200 dark:border-true-gray-800` }"
        p="y-1"
        @click:item="handleLayoutApply($event.ref as any)"
      >
        <template #above>
          <div class="actions">
            <!-- Save -->
            <Btn
              icon="i-lucide:save"
              size="xs"
              class="actions__btn"
              no-uppercase
              :label="$t('general.save')"
              data-cy="settings"
              @click="[$hide(), isLayoutSaveDialogOpen = true]"
            />

            <div flex="~ gap-2">
              <!-- Layout options -->
              <Btn
                icon="i-lucide:settings-2"
                size="xs"
                class="actions__btn"
                no-uppercase
                :label="$t('general.option', 2)"
                @click="[$hide(), isOptionsDialogOpen = true]"
              />

              <!-- Reset -->
              <Btn
                size="xs"
                class="actions__btn actions__btn--negative"
                no-uppercase
                icon="i-lucide:rotate-ccw"
                :label="$t('table.layoutStateReset')"
                @click="handleLayoutApply()"
              />
            </div>
          </div>
        </template>

        <template #noData>
          <div class="layouts-empty">
            <div class="i-lucide:layout-template w-5 h-5" />
            {{ $t('table.noSavedLayouts') }}
          </div>
        </template>

        <template #item="{ row }">
          <span grow>
            {{ row.label }}
          </span>

          <!-- Actions -->
          <div class="layout-item-actions">
            <Btn
              size="xs"
              preset="EDIT"
              :aria-label="$t('general.edit')"
              :loading="isLoading"
              @click.stop.prevent="handleLayoutEdit(row.ref)"
            />

            <!-- CrudBtnDelete renders a fragment (button and confirmation), so it cannot take a listener or `size`:
                 the wrapper keeps the click from also applying the layout -->
            <span
              class="contents"
              @click.stop.prevent
            >
              <CrudBtnDelete
                :btn-props="{ size: 'xs' }"
                :loading="isLoading"
                :menu-props="{ title: '' }"
                @delete="handleDelete(row.ref)"
              >
                <template #confirmation>
                  <div flex="~ center">
                    <div class="i-clarity:warning-solid w-8 h-8 color-negative" />
                  </div>

                  <span
                    text="caption center"
                    font="rem-12"
                    p="x-3 y-1"
                  >
                    {{ $t('general.deleteItemConfirmation') }}
                  </span>
                </template>
              </CrudBtnDelete>
            </span>
          </div>

          <TableLayoutMeta v-bind="getLayoutMeta(row.ref as ITableLayout)" />
        </template>
      </List>
    </Menu>

    <!-- Options dialog -->
    <TableOptionsDialog v-model="isOptionsDialogOpen" />

    <!-- Layout save dialog -->
    <TableLayoutSaveDialog
      v-model="isLayoutSaveDialogOpen"
      :layout="layoutSelected"
      :search
      @hide="layoutSelected = undefined"
    />
  </Btn>
</template>

<style scoped lang="scss">
.actions {
  @apply flex items-center gap-1 justify-between p-x-1 m-b-1 m-t--1;

  &__btn {
    @apply rounded-md font-medium color-true-gray-600 dark:color-true-gray-300;

    &:hover {
      @apply bg-true-gray-100 dark:bg-true-gray-800 color-true-gray-900 dark:color-white;
    }

    &--negative:hover {
      @apply color-negative bg-negative/8;
    }
  }
}

.layouts-empty {
  @apply flex flex-col items-center gap-2 p-y-6 text-sm color-true-gray-500 dark:color-true-gray-400;
}

.layout-item-actions {
  @apply absolute top-1 right-1 items-center gap-px flex;
}

.chevron-icon {
  @container (max-width: 671px) {
    @apply absolute bottom--1.5 left-1/2 -translate-x-1/2;
  }
}
</style>
