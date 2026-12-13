<script setup lang="ts">
// Dated events along a vertical or horizontal rail, with status markers, keyboard navigation and an optional feed.
// ui-sdk's timeline gives the roles, the roving tab stop, the arrow / Page keys and the ARIA wiring; this component
// lays the events out and paints them (gentl-solid's Timeline).
// @vapor-exempt the ui-sdk parts bind their elements through vnode hooks, which a Vapor template does not run
import type { TimelineStatus } from '@ui-sdk/vue/timeline'
import type { CSSProperties } from 'vue'
import {
  createTimelineController,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  Timeline as TimelineRoot,
  TimelineTime,
  TimelineTitle,
} from '@ui-sdk/vue/timeline'

// Types
import type { ITimelineColor, ITimelineItem, ITimelineProps } from './types/timeline-props.type'

// Functions
import { timelineTime } from './functions/timeline-time'

// Theme
import { TIMELINE_COLORS, timelineTheme } from './timeline.theme'
import type { ITimelineColorRole } from './timeline.theme'

/** Where an event's parts go: its side (`after` the rail or `before` it) and whether the other side has a cell */
type IPlacement = { side: 'after' | 'before', opposite: boolean }

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITimelineProps>(), {
  ...getComponentProps('timeline'),
})

const emits = defineEmits<{
  (e: 'loadMore'): void
}>()

defineSlots<{
  /** Replaces each marker's content (wins over the item's `icon`) */
  marker?: (props: { item: ITimelineItem }) => any

  /**
   * Replaces the title's text with richer content (an avatar, a name). With a `title`, screen readers get the title
   * as the event's name and heading and skip this content, so put controls in `actions`
   */
  heading?: (props: { item: ITimelineItem }) => any

  /** Replaces the event description. Title and time stay accessible */
  content?: (props: { item: ITimelineItem }) => any

  /** What the rail's other side shows with `timePlacement="opposite"` or `align="alternate"`. Default: the time */
  opposite?: (props: { item: ITimelineItem }) => any

  /** Buttons or links at the end of each event's body */
  actions?: (props: { item: ITimelineItem }) => any
}>()

const slots = useSlots()
const { t, locale } = useI18n()

const ownController = createTimelineController()
const controller = computed(() => props.controller ?? ownController)

defineExpose({
  /** Moves focus to an event by its `id`, or to the event that holds the tab stop */
  focus: (id?: string) => controller.value.focus(id),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('timeline', props)
})

// Layout
const isVertical = computed(() => props.orientation !== 'horizontal')
const hasOpposite = computed(() => props.timePlacement === 'opposite' || props.align === 'alternate')
const titleTag = computed(() => (props.headingLevel ? `h${props.headingLevel}` : 'span'))

function getPlacement(index: number): IPlacement {
  const align = props.align ?? 'start'
  const side = align === 'end' || (align === 'alternate' && index % 2 === 1) ? 'before' : 'after'

  return { side, opposite: hasOpposite.value }
}

// The grid of an event: the rail's column (row) and the sides around it; the event's text faces the rail
function getLayout(place: IPlacement): CSSProperties {
  if (!isVertical.value) {
    return { gridRow: `span ${place.opposite ? 3 : 2}` }
  }

  const other = props.align === 'alternate' ? '1fr' : 'var(--timeline-opposite, 8.5rem)'

  if (place.opposite) {
    return { gridTemplateColumns: place.side === 'after' ? `${other} auto 1fr` : `1fr auto ${other}` }
  }

  return { gridTemplateColumns: place.side === 'after' ? 'auto 1fr' : '1fr auto' }
}

// Order in the grid: the cell before the rail, the rail, the cell after it
function getOrder(place: IPlacement, part: 'rail' | 'body' | 'opposite') {
  if (part === 'rail') {
    return 2
  }

  return (part === 'body') === (place.side === 'after') ? 3 : 1
}

// A side before a vertical rail aligns its text to the rail
function isFacingEnd(place: IPlacement, part: 'body' | 'opposite') {
  return isVertical.value && getOrder(place, part) === 1
}

function getRole(color: ITimelineColor | undefined): ITimelineColorRole {
  if (color === 'success') {
    return 'positive'
  }

  if (color === 'danger') {
    return 'negative'
  }

  return color ?? 'primary'
}

const events = computed(() => {
  return props.items.map((item, index) => {
    const place = getPlacement(index)
    const colors = TIMELINE_COLORS[getRole(item.color)]

    return {
      item,
      place,
      // The time goes to the other side unless a custom `opposite` takes that place
      timeOpposite: place.opposite && !slots.opposite,
      style: {
        ...getLayout(place),
        '--timeline-ink': colors.ink,
        '--timeline-fill': colors.fill,
        '--timeline-on': colors.on,
      } as CSSProperties,
    }
  })
})

function formatTime(time: string) {
  const context = { locale: locale.value, timeZone: props.timeZone }

  return props.formatTime?.(time, context) ?? timelineTime(time, { ...context, relativeTo: props.relativeTo })
}

function getStatusText(status: TimelineStatus) {
  switch (status) {
    case 'complete':
      return t('timeline.complete')
    case 'current':
      return t('timeline.current')
    default:
      return t('timeline.upcoming')
  }
}

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = timelineTheme({
    orientation: isVertical.value ? 'vertical' : 'horizontal',
    variant: props.variant,
    size: props.size,
  })

  return {
    base: theme.base({ class: own?.base }),
    item: theme.item({ class: own?.item }),
    rail: theme.rail({ class: own?.rail }),
    marker: theme.marker({ class: own?.marker }),
    dot: theme.dot({ class: own?.dot }),
    connector: theme.connector({ class: own?.connector }),
    body: theme.body({ class: own?.body }),
    bodyEnd: theme.body({ class: ['text-end', own?.body] }),
    opposite: theme.opposite({ class: own?.opposite }),
    oppositeEnd: theme.opposite({ class: ['text-end', own?.opposite] }),
    title: theme.title({ class: own?.title }),
    time: theme.time({ class: own?.time }),
    description: theme.description({ class: own?.description }),
    actions: theme.actions({ class: own?.actions }),
    loadMore: theme.loadMore({ class: own?.loadMore }),
  }
})

const rootStyle = computed<CSSProperties | undefined>(() => {
  if (isVertical.value) {
    return
  }

  return { gridTemplateRows: hasOpposite.value ? 'auto auto 1fr' : 'auto 1fr' }
})
</script>

<template>
  <TimelineRoot
    v-bind="$attrs"
    :aria-label
    :orientation
    :loop
    :feed
    :busy
    :controller
    :data-size="size"
    :data-variant="variant"
    :class="ui.base"
    :style="rootStyle"
  >
    <TimelineItem
      v-for="{ item, place, timeOpposite, style } in events"
      :key="item.id"
      :value="item.id"
      :status="item.status"
      :data-state="item.status"
      :data-side="place.side"
      :class="ui.item"
      :style
    >
      <div
        data-slot="timeline-rail"
        :class="ui.rail"
        :style="{ order: getOrder(place, 'rail') }"
      >
        <TimelineMarker :class="ui.marker">
          <slot
            name="marker"
            :item
          >
            <IconRenderer
              v-if="item.icon"
              data-slot="timeline-icon"
              :name="item.icon"
            />
            <span
              v-else-if="item.status === 'complete'"
              data-slot="timeline-icon"
              class="i-lucide:check"
            />
            <span
              v-else
              data-slot="timeline-dot"
              :class="ui.dot"
            />
          </slot>
        </TimelineMarker>
        <TimelineConnector :class="ui.connector" />
      </div>

      <div
        v-if="place.opposite"
        data-slot="timeline-opposite"
        :class="isFacingEnd(place, 'opposite') ? ui.oppositeEnd : ui.opposite"
        :style="{ order: getOrder(place, 'opposite') }"
      >
        <slot
          name="opposite"
          :item
        >
          <TimelineTime
            v-if="item.time"
            :datetime="item.time"
            :class="ui.time"
          >
            {{ formatTime(item.time) }}
          </TimelineTime>
        </slot>
      </div>

      <div
        data-slot="timeline-body"
        :class="isFacingEnd(place, 'body') ? ui.bodyEnd : ui.body"
        :style="{ order: getOrder(place, 'body') }"
      >
        <TimelineTitle :class="ui.title">
          <template #render="{ props: titleProps }">
            <component
              :is="titleTag"
              v-bind="titleProps"
            >
              <!-- The title element names the item (aria-labelledby), so richer heading content stays visual -->
              <template v-if="$slots.heading && item.title">
                <span class="sr-only">{{ item.title }}</span>
                <span aria-hidden="true">
                  <slot
                    name="heading"
                    :item
                  />
                </span>
              </template>
              <slot
                v-else
                name="heading"
                :item
              >
                {{ item.title }}
              </slot>
            </component>
          </template>
        </TimelineTitle>

        <TimelineTime
          v-if="item.time && !timeOpposite"
          :datetime="item.time"
          :class="ui.time"
        >
          {{ formatTime(item.time) }}
        </TimelineTime>

        <TimelineDescription
          v-if="item.status || item.description || $slots.content"
          :class="ui.description"
        >
          <span
            v-if="item.status"
            class="sr-only"
          >{{ getStatusText(item.status) }} </span>
          <slot
            name="content"
            :item
          >
            {{ item.description }}
          </slot>
        </TimelineDescription>

        <div
          v-if="$slots.actions"
          data-slot="timeline-actions"
          :class="ui.actions"
        >
          <slot
            name="actions"
            :item
          />
        </div>
      </div>
    </TimelineItem>
  </TimelineRoot>

  <Btn
    v-if="feed && hasMore"
    data-slot="timeline-load-more"
    :label="$t('general.loadMore')"
    :disabled="busy"
    :loading="busy"
    :class="ui.loadMore"
    outlined
    no-uppercase
    @click="emits('loadMore')"
  />
</template>
