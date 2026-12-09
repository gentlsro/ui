import { tv } from '../../theme/tv'

/**
 * The DraggableContainer look. The `ui` prop merges over these slots: a class that conflicts with a default replaces
 * it, the rest stays. While dragging, the dragged item carries `data-dragged` (covered by a primary fill, so the place
 * it will land in shows), and a container that takes no drop carries `data-no-drop`
 */
export const dragAndDropTheme = tv({
  slots: {
    base: 'relative flex touch-auto overflow-x-hidden overflow-y-auto [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] data-[no-drop]:opacity-25',
    item: 'data-[dragged]:relative data-[dragged]:after:absolute data-[dragged]:after:inset-0 data-[dragged]:after:rounded-custom data-[dragged]:after:bg-primary',
  },
  variants: {
    direction: {
      vertical: { base: 'flex-col' },
      horizontal: { base: 'flex-row' },
    },
  },
  defaultVariants: { direction: 'vertical' },
})

/** Classes for the DraggableContainer's parts, merged over `dragAndDropTheme` */
export type IDragAndDropUi = Partial<Record<keyof typeof dragAndDropTheme.slots, string>>
