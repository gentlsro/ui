<script setup lang="ts">
// Types
import type { ITableLayout } from './types/table-layout.type'

// Functions
import { useTableAutoFit } from './composables/useTableAutoFit'
import { tableApplyLayout } from './functions/table-apply-layout'
import { tableDeleteLayout } from './functions/table-delete-layout'
import { tableGetLayoutMeta } from './functions/table-get-layout-meta'

// Store
import { useTableStore } from './stores/table.store'

// The class and data attributes belong to the trigger (the popup would put them on its panel)
defineOptions({ inheritAttrs: false })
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
  classes,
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
  if (tableApplyLayout({ layout, getStore: () => store })) {
    onDataFetchQueue.value.push(fitColumns)
  }

  $hide()
}

// Styles
const actionClass = 'rounded-md font-medium text-muted hover:bg-hover hover:text-ink'
</script>

<template>
  <Menu
    placement="bottom-end"
    class="w-100"
    :offset="4"
    no-uplift
  >
    <template #trigger="{ props: props2 }">
      <Btn
        icon="i-lucide:layout-template"
        :aria-label="$t('table.useLayout')"
        size="sm"
        class="table-toolbar-btn px-2!"
        :class="[classes.toolbarBtn]"
        no-uppercase
        v-bind="{ ...$attrs, ...props2 }"
      >
        <!-- Label -->
        <div class="hidden items-center gap-1 @2xl:flex">
          <span class="text-xs">
            {{ $t('table.useLayout') }}
          </span>
        </div>

        <div class="i-lucide:chevron-down absolute -bottom-1.5 left-1/2 size-3.5 shrink-0 -translate-x-1/2 opacity-60 @2xl:static @2xl:translate-x-0" />

        <!-- Layout selector menu -->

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

    <List
      v-model:search="search"
      :items="state.layouts"
      item-label="name"
      data-cy="scheme-search"
      :search-config="{ inputProps: { size: 'sm' } }"
      :ui="{ base: 'py-1', row: 'flex-col cursor-pointer items-start py-1.5 rounded-lg border border-line' }"
      @click:item="handleLayoutApply($event.ref as any)"
    >
      <template #above>
        <div class="-mt-1 mb-1 flex items-center justify-between gap-1 px-1">
          <!-- Save -->
          <Btn
            icon="i-lucide:save"
            size="xs"
            :class="actionClass"
            no-uppercase
            :label="$t('general.save')"
            data-cy="settings"
            @click="[$hide(), isLayoutSaveDialogOpen = true]"
          />

          <div class="flex gap-2">
            <!-- Layout options -->
            <Btn
              icon="i-lucide:settings-2"
              size="xs"
              :class="actionClass"
              no-uppercase
              :label="$t('general.option', 2)"
              @click="[$hide(), isOptionsDialogOpen = true]"
            />

            <!-- Reset -->
            <Btn
              size="xs"
              class="hover:bg-danger/8! hover:text-danger-ink!"
              :class="[actionClass]"
              no-uppercase
              icon="i-lucide:rotate-ccw"
              :label="$t('table.layoutStateReset')"
              @click="handleLayoutApply()"
            />
          </div>
        </div>
      </template>

      <template #noData>
        <div class="flex flex-col items-center gap-2 py-6 text-sm text-subtle">
          <div class="i-lucide:layout-template size-5" />
          {{ $t('table.noSavedLayouts') }}
        </div>
      </template>

      <template #item="{ row }">
        <span class="grow">
          {{ row.label }}
        </span>

        <!-- Actions -->
        <div class="layout-item-actions absolute top-1 right-1 flex items-center gap-px">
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
                <div class="flex items-center justify-center">
                  <div class="i-material-symbols:warning-rounded size-8 text-danger-ink" />
                </div>

                <span class="px-3 py-1 text-center text-xs text-subtle">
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
</template>
