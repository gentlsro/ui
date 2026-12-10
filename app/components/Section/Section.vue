<script setup lang="ts" vapor>
// Types
import type { ISectionProps } from './types/section-props.type'

// Theme
import { sectionTheme } from './section.theme'

// Components
import Heading from '../Typography/Heading.vue'

const props = withDefaults(defineProps<ISectionProps>(), {
  ...getComponentProps('section'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('section', props)
})

// Layout
// A number is valid content: only nil, false and '' leave the title/subtitle out
function isBlank(value: ISectionProps['title']) {
  return isNil(value) || value === false || value === ''
}

const hasTitle = computed(() => !isBlank(props.title))
const hasSubtitle = computed(() => !isBlank(props.subtitle))

const titleElement = computed(() => {
  if (props.titleElement) {
    return { component: props.titleElement, props: { 'data-slot': 'title' } }
  }

  return {
    component: markRaw(Heading),
    props: {
      ...props.headingProps,
      ui: {
        ...(!props.headingProps?.filled ? { base: 'px-0' } : {}),
        ...props.headingProps?.ui,
      },
    },
  }
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = sectionTheme({ dense: props.dense, fieldset: props.fieldset })

  return {
    base: theme.base({ class: own?.base }),
    legend: theme.legend({ class: own?.legend }),
    title: theme.title({ class: own?.title }),
    subtitle: theme.subtitle({ class: own?.subtitle }),
    content: theme.content({ class: own?.content }),
    loading: theme.loading({ class: own?.loading }),
  }
})
</script>

<template>
  <Component
    :is="fieldset ? 'fieldset' : 'section'"
    data-slot="section"
    :data-dense="dense || undefined"
    :aria-busy="loading || undefined"
    class="group/section"
    :class="ui.base"
  >
    <!-- Title (in a fieldset, its legend names the group). The default title is a Heading, which keeps its own
    `data-slot="heading"`; a `titleElement` gets `data-slot="title"` -->
    <legend
      v-if="fieldset && ($slots.title || hasTitle)"
      data-slot="legend"
      :class="ui.legend"
    >
      <slot
        name="title"
        :ui
        :title-class="ui.title"
      >
        <Component
          :is="titleElement.component"
          v-bind="titleElement.props"
          :class="ui.title"
        >
          {{ title }}
        </Component>
      </slot>
    </legend>

    <slot
      v-else-if="$slots.title || hasTitle"
      name="title"
      :ui
      :title-class="ui.title"
    >
      <Component
        :is="titleElement.component"
        v-bind="titleElement.props"
        :class="ui.title"
      >
        {{ title }}
      </Component>
    </slot>

    <!-- Subtitle -->
    <slot
      v-if="$slots.subtitle || hasSubtitle"
      name="subtitle"
      :ui
      :subtitle-class="ui.subtitle"
    >
      <p
        data-slot="subtitle"
        :class="ui.subtitle"
      >
        {{ subtitle }}
      </p>
    </slot>

    <!-- Content -->
    <div
      data-slot="content"
      :class="ui.content"
    >
      <slot />
    </div>

    <!-- Loading (custom #loading content shows only while loading, like the Skeleton) -->
    <slot
      v-if="loading"
      name="loading"
    >
      <!-- (keeps the Skeleton's own `data-slot="skeleton"`) -->
      <Skeleton
        :class="ui.loading"
      />
    </slot>
  </Component>
</template>
