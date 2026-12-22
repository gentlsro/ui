import { shallowRef } from 'vue'

/**
 * This document is a frame whose embedder sizes it to its content and gives an open overlay room outside it. How small
 * it is says nothing about the device, so overlays go by the screen's size instead of the viewport's; and a press
 * outside a menu may land outside the frame, which only its blur tells.
 */
export const isContentSizedFrame = shallowRef(false)
