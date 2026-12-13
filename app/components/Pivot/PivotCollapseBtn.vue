<script setup lang="ts">
// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  groupId: string
  axis?: 'row' | 'column'
}

const props = withDefaults(defineProps<IProps>(), {
  axis: 'row',
})

const { state, collapseBtnFocus, toggleGroupCollapse, toggleColumnGroupCollapse } = usePivotStore()

const btnEl = useTemplateRef('btnEl')

const isCollapsed = computed(() => {
  if (props.axis === 'column') {
    return state.value.collapsedColumnGroupIds.has(props.groupId)
  }

  return state.value.collapsedGroupIds.has(props.groupId)
})

async function handleToggleCollapse(ev: MouseEvent) {
  // A toggle replaces the row (a collapsed group row and its expanded first child are different rows), and with it
  // this button; a focused one (keyboard activation) hands its focus to the button rendered in its place
  const hasFocus = !!ev.currentTarget && ev.currentTarget === document.activeElement

  if (hasFocus) {
    collapseBtnFocus.value = { axis: props.axis, groupId: props.groupId }
  }

  if (props.axis === 'column') {
    toggleColumnGroupCollapse(props.groupId)
  } else {
    toggleGroupCollapse(props.groupId)
  }

  if (!hasFocus) {
    return
  }

  // The replacing button mounts within this flush; a button that survived keeps its focus anyway
  await nextTick()
  collapseBtnFocus.value = undefined
}

onMounted(() => {
  const focus = collapseBtnFocus.value

  if (focus?.axis === props.axis && focus.groupId === props.groupId) {
    collapseBtnFocus.value = undefined
    btnEl.value?.focus()
  }
})
</script>

<template>
  <Btn
    ref="btnEl"
    icon="i-lucide:chevron-right !h-4.5 !w-4.5"
    class="pivot-collapse-btn shrink-0 p-0.5!"
    :class="{ 'rotate-90': !isCollapsed }"
    no-press-effect
    size="auto"
    :ripple="false"
    :aria-label="isCollapsed ? $t('pivot.expandGroup') : $t('pivot.collapseGroup')"
    :aria-expanded="!isCollapsed"
    @mousedown.stop.prevent
    @click.stop.prevent="handleToggleCollapse"
  />
</template>
