import type { ComputedRef, InjectionKey, Ref } from 'vue'

// Types
import type { IEventCalendarProps } from '../types/event-calendar-props.type'
import type {
  EventCalendarAction,
  EventCalendarReason,
  EventCalendarView,
  IEventCalendarChange,
  IEventCalendarEvent,
  IEventCalendarRange,
  IEventCalendarResource,
} from '../types/event-calendar-event.type'
import type { IEventCalendarUi } from '../event-calendar.theme'

// Theme
import { colorStyle, colorVariant, controlColors } from '../../../theme/control'
import { eventCalendarTheme } from '../event-calendar.theme'

/** An event read in the calendar's zone */
export type EventCalendarItem = {
  id: string
  event: IEventCalendarEvent
  start: Temporal.ZonedDateTime
  end: Temporal.ZonedDateTime
  allDay: boolean

  /** The first day it takes */
  firstDay: Temporal.PlainDate

  /** The last day it takes (inclusive): an event that ends at midnight doesn't take the next day */
  lastDay: Temporal.PlainDate

  /** All-day, or runs past midnight: drawn as a bar over its days, not in the hours */
  bar: boolean

  /** `readonly`, or the event is `disabled` */
  locked: boolean
}

/** What a label describes: the event (or a drawn one) at the place a span shows it now */
export type EventCalendarLabelParts = {
  title?: string
  firstDay: Temporal.PlainDate
  lastDay: Temporal.PlainDate

  /** Minutes from `firstDay`'s midnight to the start, and from `lastDay`'s midnight to the end; none for all-day */
  startMinute?: number
  endMinute?: number
  resource?: IEventCalendarResource
}

/** What a view's spans (`useEventCalendarSpans`) do with a press */
type SpansPress = {
  api: {
    spanPointerdown: (event: PointerEvent, id: string) => void
    trackPointerdown: (event: PointerEvent, track: string) => void
  }
  createAt: (event: PointerEvent, track: string, el: HTMLElement) => void
}

type ChangeDetails = { action: EventCalendarAction, reason: EventCalendarReason }

export type EventCalendarContext = ReturnType<typeof createEventCalendarContext>

const EVENT_CALENDAR_KEY: InjectionKey<EventCalendarContext> = Symbol('eventCalendar')

type ContextOptions = {
  props: IEventCalendarProps & Required<Pick<IEventCalendarProps, 'step' | 'startHour' | 'endHour'>>
  model: Ref<IEventCalendarEvent[] | undefined>
  dateModel: Ref<Datetime>
  view: Ref<EventCalendarView>
  ui: ComputedRef<IEventCalendarUi | undefined>
  emit: {
    change: (payload: IEventCalendarChange) => void
    eventClick: (event: IEventCalendarEvent, nativeEvent: Event) => void
  }
}

/**
 * The state the EventCalendar's views share: the events read in the calendar's zone, the formatting, the labels and
 * the changes. The shell creates it and the views inject it, so each view only maps events to its own spans
 */
export function createEventCalendarContext(options: ContextOptions) {
  const { props, model, dateModel, view, ui, emit } = options

  const { currentLocaleCode } = useLocale()
  const { localeUses24HourTime } = useDateUtils()
  const uid = useId()

  // The server's zone while hydrating its text, then the browser's
  const displayTimeZone = useDisplayTimeZone()

  const timeZone = computed(() => {
    return props.timeZone ?? (props.utc ? 'UTC' : displayTimeZone.value ?? localTimeZone())
  })

  const isEditable = computed(() => !props.readonly)
  const isCreatable = computed(() => isEditable.value && !!props.creatable)
  const anchor = computed(() => toPlainDate(dateModel.value, { timeZone: timeZone.value }) ?? today(timeZone.value))
  const todayKey = computed(() => today(timeZone.value).toString())

  // Formatting ~ every string uses plain spaces: ICU versions differ in the spaces they write (narrow no-break before
  // AM / PM, thin around dashes), so the server's and the browser's text could differ and break hydration
  const is12h = computed(() => (props.hourFormat ? props.hourFormat === '12h' : !localeUses24HourTime()))

  function plainSpaces(text: string) {
    return text.replace(/[\xA0\u2009\u202F]/g, ' ')
  }

  /** A calendar day as a `Date` at UTC midnight, formatted in UTC, so no zone moves it to another day */
  function utcDate(day: Temporal.PlainDate) {
    return new Date(Date.UTC(day.year, day.month - 1, day.day))
  }

  function formatDay(day: Temporal.PlainDate, format: Intl.DateTimeFormatOptions) {
    return plainSpaces(
      new Intl.DateTimeFormat(currentLocaleCode.value, { ...format, timeZone: 'UTC' }).format(utcDate(day)),
    )
  }

  function formatMinutes(minutes: number, withMinutes = true) {
    const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60))

    return plainSpaces(new Intl.DateTimeFormat(currentLocaleCode.value, {
      hour: 'numeric',
      minute: withMinutes || !is12h.value ? '2-digit' : undefined,
      hour12: is12h.value,
      timeZone: 'UTC',
    }).format(date))
  }

  function formatTimeRange(startMinute: number, endMinute: number) {
    const start = formatMinutes(startMinute)
    const end = formatMinutes(endMinute)
    const period = is12h.value && endMinute < 1440 ? / [AP]M$/.exec(end)?.[0] : undefined

    // (`8:00–9:00 AM`: the half of the day once, when both times share it)
    return `${period && start.endsWith(period) ? start.slice(0, -period.length) : start}–${end}`
  }

  function dayLabel(day: Temporal.PlainDate) {
    return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
  }

  /** `Standup, Monday, March 9, 09:00–09:30`; over days `Trip, Monday, March 9 – Wednesday, March 11` */
  function describe(parts: EventCalendarLabelParts) {
    const title = parts.title ?? $t('eventCalendar.newEvent')
    const resource = parts.resource ? `, ${parts.resource.label}` : ''
    const timed = !isNil(parts.startMinute) && !isNil(parts.endMinute)

    if (parts.firstDay.equals(parts.lastDay)) {
      const when = timed ? formatTimeRange(parts.startMinute!, parts.endMinute!) : $t('eventCalendar.allDay')

      return `${title}, ${dayLabel(parts.firstDay)}, ${when}${resource}`
    }

    const from = timed ? `${dayLabel(parts.firstDay)} ${formatMinutes(parts.startMinute!)}` : dayLabel(parts.firstDay)
    const to = timed ? `${dayLabel(parts.lastDay)} ${formatMinutes(parts.endMinute!)}` : dayLabel(parts.lastDay)

    return `${title}, ${from} – ${to}${resource}`
  }

  function spansMessage({ type, label }: { type: string, label: string }) {
    switch (type) {
      case 'draw':
        return $t('eventCalendar.added', { label })
      case 'delete':
        return $t('eventCalendar.deleted', { label })
      case 'cancel':
        return $t('eventCalendar.putBack', { label })
      default:
        return `${label}.`
    }
  }

  // Events
  const resourcesById = computed(() => {
    return new Map((props.resources ?? []).map(resource => [String(resource.id), resource]))
  })

  function read(event: IEventCalendarEvent): EventCalendarItem | undefined {
    const zone = timeZone.value

    if (event.allDay) {
      const firstDay = toPlainDate(event.start, { timeZone: zone })

      if (!firstDay) {
        return
      }

      const endDay = toPlainDate(event.end, { timeZone: zone })
      const afterLast = endDay && Temporal.PlainDate.compare(endDay, firstDay) > 0 ? endDay : firstDay.add({ days: 1 })

      return {
        id: String(event.id),
        event,
        start: firstDay.toZonedDateTime(zone),
        end: afterLast.toZonedDateTime(zone),
        allDay: true,
        firstDay,
        lastDay: afterLast.subtract({ days: 1 }),
        bar: true,
        locked: !isEditable.value || !!event.disabled,
      }
    }

    const start = toZonedDateTime(event.start, { timeZone: zone })
    const end = toZonedDateTime(event.end, { timeZone: zone })

    if (!start || !end || Temporal.ZonedDateTime.compare(end, start) <= 0) {
      return
    }

    const firstDay = start.toPlainDate()
    const endsAtMidnight = end.hour === 0 && end.minute === 0 && end.second === 0
    const lastDay = endsAtMidnight ? end.toPlainDate().subtract({ days: 1 }) : end.toPlainDate()
    const last = Temporal.PlainDate.compare(lastDay, firstDay) < 0 ? firstDay : lastDay

    return {
      id: String(event.id),
      event,
      start,
      end,
      allDay: false,
      firstDay,
      lastDay: last,
      bar: !last.equals(firstDay),
      locked: !isEditable.value || !!event.disabled,
    }
  }

  const items = computed(() => (model.value ?? []).flatMap(event => read(event) ?? []))

  /** Events that take a day in `[from, to]` */
  function itemsBetween(from: Temporal.PlainDate, to: Temporal.PlainDate) {
    return items.value.filter(item => {
      return Temporal.PlainDate.compare(item.lastDay, from) >= 0 && Temporal.PlainDate.compare(item.firstDay, to) <= 0
    })
  }

  /** Minutes of timed events between two instants, for the `bookedMinutes` slot prop */
  function bookedMinutes(from: Temporal.ZonedDateTime, to: Temporal.ZonedDateTime) {
    return items.value.reduce((sum, item) => {
      if (item.allDay) {
        return sum
      }

      const start = Temporal.ZonedDateTime.compare(item.start, from) > 0 ? item.start : from
      const end = Temporal.ZonedDateTime.compare(item.end, to) < 0 ? item.end : to

      return Temporal.ZonedDateTime.compare(end, start) > 0
        ? sum + end.since(start).total({ unit: 'minute' })
        : sum
    }, 0)
  }

  // Changes
  function commit(previous: IEventCalendarEvent, next: IEventCalendarEvent, details: ChangeDetails) {
    model.value = (model.value ?? []).map(event => (event === previous ? next : event))
    emit.change({ ...details, event: next, previous })

    return true
  }

  /** Moves or resizes an event to whole days: an all-day event keeps `PlainDate`s, a timed one keeps its times */
  function setDays(item: EventCalendarItem, days: { firstDay: Temporal.PlainDate, lastDay: Temporal.PlainDate }, details: ChangeDetails) {
    if (item.locked) {
      return false
    }

    if (item.allDay) {
      return commit(item.event, {
        ...item.event,
        start: days.firstDay,
        end: days.lastDay.add({ days: 1 }),
      }, details)
    }

    const startShift = days.firstDay.since(item.firstDay).days
    const endShift = days.lastDay.since(item.lastDay).days
    const shift = (date: Temporal.ZonedDateTime, by: number) => {
      return date.toPlainDateTime().add({ days: by }).toZonedDateTime(timeZone.value)
    }
    const start = shift(item.start, startShift)
    const end = shift(item.end, endShift)

    if (Temporal.ZonedDateTime.compare(end, start) <= 0) {
      return false
    }

    return commit(item.event, { ...item.event, start, end }, details)
  }

  /** Moves or resizes a timed event to new instants, and to another resource */
  function setTimes(
    item: EventCalendarItem,
    range: { start: Temporal.ZonedDateTime, end: Temporal.ZonedDateTime, resourceId?: string | number },
    details: ChangeDetails,
  ) {
    if (item.locked || Temporal.ZonedDateTime.compare(range.end, range.start) <= 0) {
      return false
    }

    const next: IEventCalendarEvent = { ...item.event, start: range.start, end: range.end }

    if (!isNil(range.resourceId)) {
      next.resourceId = range.resourceId
    }

    return commit(item.event, next, details)
  }

  function create(range: IEventCalendarRange, reason: EventCalendarReason) {
    if (!isCreatable.value) {
      return undefined
    }

    const fallback: IEventCalendarEvent = range.allDay
      ? { id: range.id, title: $t('eventCalendar.newEvent'), allDay: true, start: range.start.toPlainDate(), end: range.end.toPlainDate() }
      : { id: range.id, title: $t('eventCalendar.newEvent'), start: range.start, end: range.end }

    if (!isNil(range.resourceId)) {
      fallback.resourceId = range.resourceId
    }

    const created = props.createEvent ? props.createEvent(range) : fallback

    if (!created) {
      return undefined
    }

    model.value = [...(model.value ?? []), created]
    emit.change({ action: 'draw', reason, event: created })

    return created
  }

  function remove(item: EventCalendarItem, reason: EventCalendarReason) {
    if (item.locked || !props.deletable) {
      return false
    }

    model.value = (model.value ?? []).filter(event => event !== item.event)
    emit.change({ action: 'delete', reason, event: item.event, previous: item.event })

    return true
  }

  // Interaction shared by the views ~ a press that moved a span is not a click
  let dragged = false

  function markDragged() {
    dragged = true
  }

  // Drag preview ~ the spans snap to the step grid; the dragged event follows the pointer pixel by pixel instead, while a
  // ghost in its span shows where it lands. `dragStyle` holds the offset the event draws with, measured each frame
  // against its span's element, so autoscroll and moves to another track keep it under the pointer
  const dragStyle = shallowRef<{ id: string, style: Record<string, string> }>()
  let press: {
    x: number
    y: number
    rect: DOMRect
    edge?: string

    /** The event's distance from its span's edges (the span's padding) */
    inset: { left: number, top: number, right: number, bottom: number }
  } | undefined
  let pointer = { x: 0, y: 0 }
  let active: {
    id: string
    action: 'move' | 'resize'
    axis: 'x' | 'y'
    root: HTMLElement

    /** The scroller's content size before the drag: measured later, it would count the dragged event's own overflow */
    content: { width: number, height: number }
  } | undefined
  let frame = 0

  function pointerdown(event?: PointerEvent) {
    dragged = false

    const el = event?.currentTarget as HTMLElement | null

    if (!event || !el?.parentElement || active) {
      return
    }

    const rect = el.getBoundingClientRect()
    const span = el.parentElement.getBoundingClientRect()

    press = {
      x: event.clientX,
      y: event.clientY,
      rect,
      edge: (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-span-edge]')?.dataset.spanEdge,
      inset: {
        left: rect.left - span.left,
        top: rect.top - span.top,
        right: span.right - rect.right,
        bottom: span.bottom - rect.bottom,
      },
    }
    pointer = { x: event.clientX, y: event.clientY }
  }

  // Touch ~ a swipe scrolls wherever it starts, so a finger or a pen has to rest first: on an event to pick it up, on
  // empty time to add one there
  const HOLD_MS = 400
  const HOLD_SLOP = 8
  const heldId = shallowRef<string>()
  let holding: { isHeld: boolean, stop: () => void } | undefined

  function isTouch(event: PointerEvent) {
    return event.pointerType === 'touch' || event.pointerType === 'pen'
  }

  /** Runs `start` at once for a mouse, and once the finger has rested in place for a touch */
  function hold(event: PointerEvent, start: () => void, spanId?: string) {
    if (!isTouch(event)) {
      start()

      return
    }

    holding?.stop()

    const listeners = new AbortController()
    const { signal } = listeners
    const current = {
      isHeld: false,
      stop() {
        clearTimeout(timer)
        listeners.abort()
        heldId.value = undefined
        holding = undefined
      },
    }
    const timer = setTimeout(() => {
      current.isHeld = true
      heldId.value = spanId
      globalThis.navigator.vibrate?.(10)
      start()
    }, HOLD_MS)

    holding = current

    window.addEventListener('pointermove', move => {
      const isSwipe = Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) > HOLD_SLOP

      if (!current.isHeld && isSwipe) {
        current.stop()
      }
    }, { capture: true, passive: true, signal })
    globalThis.addEventListener('pointerup', current.stop, { capture: true, signal })
    globalThis.addEventListener('pointercancel', current.stop, { capture: true, signal })
    // (an event dragged to another day gets a new element: its touch stays with the old one, off the page)
    event.target?.addEventListener('touchmove', keepHold, { passive: false, signal })
  }

  /** A press on an event: moves it or pulls its edge */
  function pressSpan(event: PointerEvent, span: { id: string }, isLocked: boolean, spans: SpansPress) {
    pointerdown(event)

    if (!isLocked) {
      hold(event, () => spans.api.spanPointerdown(event, span.id), span.id)
    }
  }

  /** A press on empty time: a mouse draws an event or clicks one, a held touch adds one of the default size */
  function pressTrack(event: PointerEvent, track: string, spans: SpansPress) {
    // (the events' own presses pass through here as well, and those of a crowded hour)
    if (!isCreatable.value || (event.target as HTMLElement | null)?.closest('[data-span-id], [data-slot=crowded-hour]')) {
      return
    }

    const el = event.currentTarget as HTMLElement

    hold(event, () => isTouch(event) ? spans.createAt(event, track, el) : spans.api.trackPointerdown(event, track))
  }

  /** Once held, the finger moves the event, not the page, and opens no context menu */
  function keepHold(event: Event) {
    if (holding?.isHeld && event.cancelable) {
      event.preventDefault()
    }
  }

  function blockTouchMenu(event: Event) {
    if (holding) {
      event.preventDefault()
    }
  }

  function trackPointer(event: PointerEvent) {
    pointer = { x: event.clientX, y: event.clientY }
  }

  function measure() {
    frame = requestAnimationFrame(measure)
    place()
  }

  /** Sets the dragged event's offset from where its span is now */
  function place() {
    const span = active && press
      ? active.root.querySelector<HTMLElement>(`[data-span-id="${CSS.escape(active.id)}"]`)
      : undefined

    if (!active || !press || !span) {
      return
    }

    const box = span.getBoundingClientRect()
    const { inset, rect, edge } = press
    const left = box.left + inset.left
    const top = box.top + inset.top
    const width = box.width - inset.left - inset.right
    const height = box.height - inset.top - inset.bottom
    const dx = pointer.x - press.x
    const dy = pointer.y - press.y
    const MIN = 8

    // The scroller's content: the event stays inside it, so a drag past its edge never makes it overflow
    const scroller = active.root
    const frameBox = scroller.getBoundingClientRect()
    const minX = frameBox.left + scroller.clientLeft - scroller.scrollLeft
    const minY = frameBox.top + scroller.clientTop - scroller.scrollTop
    const maxX = minX + active.content.width
    const maxY = minY + active.content.height
    const clamp = (value: number, lo: number, hi: number) => Math.min(Math.max(value, lo), Math.max(lo, hi))
    let style: Record<string, string>

    if (active.action === 'move') {
      const x = clamp(rect.left + dx, minX, maxX - width)
      const y = clamp(rect.top + dy, minY, maxY - height)

      style = { transform: `translate(${x - left}px, ${y - top}px)` }
    } else if (active.axis === 'y') {
      if (edge === 'start') {
        const at = clamp(rect.top + dy, minY, top + height - MIN)

        style = { transform: `translateY(${at - top}px)`, height: `${top + height - at}px` }
      } else {
        style = { height: `${clamp(rect.bottom + dy, top + MIN, maxY) - top}px` }
      }
    } else if (edge === 'start') {
      const at = clamp(rect.left + dx, minX, left + width - MIN)

      style = { transform: `translateX(${at - left}px)`, width: `${left + width - at}px` }
    } else {
      style = { width: `${clamp(rect.right + dx, left + MIN, maxX) - left}px` }
    }

    dragStyle.value = { id: active.id, style }
  }

  /** A view reports its spans' drag, so the dragged event can follow the pointer */
  function dragging(draft: { id: string, action: string } | null | undefined, options: { axis: 'x' | 'y', root?: HTMLElement | null }) {
    if (draft) {
      markDragged()
    }

    const follows = draft && options.root && press && (draft.action === 'move' || draft.action === 'resize')

    if (follows && !active) {
      const root = options.root!

      active = {
        id: draft.id,
        action: draft.action as 'move' | 'resize',
        axis: options.axis,
        root,
        content: { width: root.scrollWidth, height: root.scrollHeight },
      }
      // (capture on the window: it hears the pointer before the spans move their draft)
      globalThis.addEventListener('pointermove', trackPointer, { capture: true, passive: true })
      frame = requestAnimationFrame(measure)

      return
    }

    if (!draft && active?.axis === options.axis) {
      stopDragging()

      return
    }

    // The span moves (another day, a snapped step) when its draft changes: place the event again right after that
    // render, not a frame later, or it shows one frame at its old offset from the new place
    if (draft && active?.axis === options.axis) {
      nextTick(place)
    }
  }

  function stopDragging() {
    if (!active) {
      return
    }

    cancelAnimationFrame(frame)
    globalThis.removeEventListener('pointermove', trackPointer, { capture: true })
    active = undefined
    press = undefined
    dragStyle.value = undefined
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      holding?.stop()
      stopDragging()
    })
  }

  function dragStyleOf(spanId: string | undefined) {
    return spanId && dragStyle.value?.id === spanId ? dragStyle.value.style : undefined
  }

  function click(nativeEvent: Event, item: EventCalendarItem | undefined) {
    if (dragged) {
      dragged = false

      return
    }

    if (item) {
      emit.eventClick(item.event, nativeEvent)
    }
  }

  /**
   * The keys every view handles the same: Enter and Space open the event, Delete and Backspace only with `deletable`.
   * Returns whether the spans should see the key
   */
  function keydown(nativeEvent: KeyboardEvent, item: EventCalendarItem | undefined) {
    if ((nativeEvent.key === 'Enter' || nativeEvent.key === ' ') && item) {
      nativeEvent.preventDefault()
      emit.eventClick(item.event, nativeEvent)

      return false
    }

    if ((nativeEvent.key === 'Delete' || nativeEvent.key === 'Backspace') && !props.deletable) {
      return false
    }

    return true
  }

  /** Day numbers and "+N more" open the day, when the day view is offered */
  const canOpenDay = computed(() => !props.views || props.views.includes('day'))

  function openDay(day: Temporal.PlainDate) {
    if (!canOpenDay.value) {
      return
    }

    dateModel.value = day
    view.value = 'day'
  }

  // Styles
  function eventClass(item: EventCalendarItem | undefined, extra?: string) {
    const resource = item?.event.resourceId === undefined ? undefined : resourcesById.value.get(String(item.event.resourceId))
    const color = item?.event.color ?? resource?.color

    return eventCalendarTheme({
      color: colorVariant(color),
      variant: item?.event.variant ?? 'soft',
    }).event({ class: [extra, ui.value?.event] })
  }

  /** The dragged event's place: a dashed outline in its colour */
  function ghostClass(item: EventCalendarItem | undefined, extra?: string) {
    const resource = item?.event.resourceId === undefined ? undefined : resourcesById.value.get(String(item.event.resourceId))

    return eventCalendarTheme().ghost({
      class: [controlColors[colorVariant(item?.event.color ?? resource?.color) ?? 'primary'], extra, ui.value?.ghost],
    })
  }

  function eventStyle(item: EventCalendarItem | undefined) {
    const resource = item?.event.resourceId === undefined ? undefined : resourcesById.value.get(String(item.event.resourceId))

    return colorStyle(item?.event.color ?? resource?.color)
  }

  return {
    props,
    view,
    ui,
    uid,
    timeZone,
    anchor,
    todayKey,
    isEditable,
    isCreatable,
    is12h,
    items,
    resourcesById,
    itemsBetween,
    bookedMinutes,
    formatDay,
    formatMinutes,
    formatTimeRange,
    dayLabel,
    describe,
    spansMessage,
    setDays,
    setTimes,
    create,
    remove,
    markDragged,
    heldId,
    pressSpan,
    pressTrack,
    keepHold,
    blockTouchMenu,
    dragging,
    dragStyleOf,
    click,
    keydown,
    canOpenDay,
    openDay,
    eventClass,
    ghostClass,
    eventStyle,
  }
}

export function provideEventCalendarContext(context: EventCalendarContext) {
  provide(EVENT_CALENDAR_KEY, context)
}

export function useEventCalendarContext() {
  const context = inject(EVENT_CALENDAR_KEY)

  if (!context) {
    throw new Error('EventCalendar views must be rendered inside EventCalendar')
  }

  return context
}

/**
 * Binds elements rendered in a `v-for` to the spans through function refs, so each track and span joins the drag as
 * it mounts and leaves as it unmounts. A span that moves to another track may mount its new element before the old
 * one lets go, so a `null` unbinds only once the patch is done and the bound element has really left the page
 */
export function useSpanBindings() {
  const bound = new Map<string, { el: Element, cleanup: () => void }>()

  function bind(key: string, el: unknown, join: (el: HTMLElement) => () => void) {
    const current = bound.get(key)

    if (current?.el === el) {
      return
    }

    if (!el) {
      nextTick(() => {
        const latest = bound.get(key)

        if (latest && !latest.el.isConnected) {
          latest.cleanup()
          bound.delete(key)
        }
      })

      return
    }

    current?.cleanup()

    if (el instanceof HTMLElement) {
      bound.set(key, { el, cleanup: join(el) })
    } else {
      bound.delete(key)
    }
  }

  onBeforeUnmount(() => {
    bound.forEach(({ cleanup }) => cleanup())
    bound.clear()
  })

  return { bind }
}
