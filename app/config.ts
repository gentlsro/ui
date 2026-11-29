// @unocss-include

import type { IUIConfig } from './types/ui-config.type'
import { extendUIConfig } from './utils/extend-ui-config'

// Constants
import { BUTTON_PRESET } from './components/Button/constants/button-preset.constant'
import { PIVOT_DEFAULT_PERFORMANCE } from './components/Pivot/constants/pivot-performance.constant'

const useUtc = import.meta.env.NUXT_PUBLIC_USE_UTC === 'true'

export const defaultComponentsConfig = {
  // Badge
  badge: {
    props: {
      counter: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Banner
  banner: {
    props: {
      counter: undefined,
      dismissable: undefined,
      iconCenter: undefined,
      label: undefined,
      modelValue: undefined,
      noTransition: undefined,
      outlined: undefined,
      variant: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        badgeClass: ({ defaults }) => defaults.all,
        dismissClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Burger
  burger: {
    props: {
      modelValue: undefined,
      size: 'md',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        burgerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Breadcrumbs
  breadcrumbs: {
    props: {
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        breadcrumbsClass: ({ defaults }) => defaults.all,
      },
    },
    home: {
      icon: 'i-lucide:home',
      path: '/' as string | (() => string),
      label: undefined as undefined | (() => string | undefined),
      component: undefined as any,
    },
    misc: { useLastBreadcrumbAsTitle: true },
    merge: ['ui'],
  },

  // Button
  button: {
    props: {
      align: 'center',
      disabled: undefined,
      disableStyle: 'filled' as 'filled' | 'flat',
      download: undefined,
      exact: undefined,
      external: undefined,
      icon: undefined,
      label: undefined,
      loaderVariant: 'block' as 'inline' | 'block',
      loading: undefined,
      navigateToOptions: undefined,
      noBold: undefined,
      noDim: undefined,
      noHoverEffect: undefined,
      noTruncate: undefined,
      outlined: undefined,
      preset: undefined,
      replace: undefined,
      ripple: true,
      round: undefined,
      rounded: true,
      size: 'md',
      stacked: undefined,
      to: undefined,
      tooltip: undefined,
      type: 'button',
      presets: BUTTON_PRESET,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        focusHelperClass: ({ defaults }) => defaults.all,
        loadingClass: ({ defaults }) => defaults.all,
        loaderClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui', 'presets'],
  },

  // ButtonGroup
  buttonGroup: {
    props: {
      buttons: undefined,
      disabled: undefined,
      modelValue: undefined,
      variant: 'pill',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        buttonClass: ({ defaults }) => defaults.all,
        activeClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Checkbox
  checkbox: {
    props: {
      checkValue: true,
      color: 'primary',
      readonly: undefined,
      comparatorFn: undefined,
      indeterminate: undefined,
      indeterminateValue: null,
      label: undefined,
      labelClass: undefined,
      modelValue: undefined,
      noHoverEffect: undefined,
      name: undefined,
      size: 'sm',
      uncheckValue: false,
      ui: {
        containerClass: ({ defaults }) => `${defaults.all} [&.is-disabled]:!op-70`,
        checkboxClass: ({ defaults }) => [
          defaults.all,
          'group-[.is-disabled.is-checked]/checkbox:(bg-primary border-primary)',
          'group-[.is-disabled.is-indeterminate]/checkbox:(bg-primary border-primary)',
        ],
        labelClass: ({ defaults }) => defaults.all,
        focusHelperClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // CircleProgress
  circleProgress: {
    props: {
      color: undefined,
      noProgressText: undefined,
      progress: undefined,
      size: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        svgClass: ({ defaults }) => defaults.all,
        circleBgClass: ({ defaults }) => defaults.all,
        circleClass: ({ defaults }) => defaults.all,
        textClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Chip
  chip: {
    props: {
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
      },
      removeBtn: {
        size: 'auto',
        class: '!w-3 !h-3 color-negative',
        icon: 'i-ion:close',
      },
    },
    merge: ['tooltip', 'removeBtn', 'ui'],
  },

  // Collapse
  collapse: {
    props: {
      icon: undefined,
      loading: undefined,
      modelValue: undefined,
      title: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        headerClass: ({ defaults }) => defaults.all,
        headerRightClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        subtitleClass: ({ defaults }) => defaults.all,
        expandIconClass: ({ defaults }) => defaults.all,
        textClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        contentInnerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // ColorInput
  colorInput: {
    props: {
      stackLabel: true,
      disallowedColors: [],
      size: 'md',
      noIcon: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Confirmation
  confirmation: {
    props: {
      confirmationText: undefined,
      delay: 500,
      noActions: undefined,
      visible: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        checkmarkClass: ({ defaults }) => defaults.all,
        textClass: ({ defaults }) => defaults.all,
        actionsClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Crud buttons
  crudBtns: {
    props: {
      actions: undefined,
      btnProps: undefined,
      labels: undefined,
      loading: undefined,
      btnConfirmationPosition: 'bottom',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui', 'btnProps'],
  },

  // Crud edit button
  crudEditBtn: {
    props: {
      disabled: undefined,
      editing: undefined,
      btnProps: {},
      ui: {
        wrapperClass: ({ defaults }) => defaults.all,
        btnClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui', 'btnProps'],
  },

  // CurrencyInput
  currencyInput: {
    props: {
      disabled: undefined,
      readonly: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      size: 'md',
      stackLabel: true,
      fractionDigits: 2,
      currencyPosition: 'prepend',
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // DateInput
  dateInput: {
    props: {
      autoClose: true,
      debounce: 0,
      disabled: undefined,
      readonly: undefined,
      emptyValue: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      immediate: true,
      required: undefined,
      size: 'md',
      stackLabel: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
      utc: useUtc,
    },
    merge: ['ui'],
  },

  // DateTimeFullInput
  dateTimeFullInput: {
    props: {
      autoClose: undefined,
      debounce: 0,
      disabled: undefined,
      emptyValue: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      immediate: true,
      noPickerIcon: undefined,
      readonly: undefined,
      required: undefined,
      size: 'md',
      stackLabel: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
      utc: useUtc,
    },
    merge: ['ui'],
  },

  // DatePicker
  datePicker: {
    props: {
      excludedDays: [],
      modelValue: undefined,
      utc: useUtc,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        daysGridClass: ({ defaults }) => defaults.all,
        dayClass: ({ defaults }) => defaults.all,
        dayNumberClass: ({ defaults }) => defaults.all,
        dayEdgeClass: ({ defaults }) => defaults.all,
        dayNumberWrapperClass: ({ defaults }) => defaults.all,
        dayEventsClass: ({ defaults }) => defaults.all,
        dayEventsContainerClass: ({ defaults }) => defaults.all,
        dayEventClass: ({ defaults }) => defaults.all,
        controlsClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Dialog
  dialog: {
    props: {
      dense: undefined,
      ignoreClickOutside: undefined,
      maxHeight: '95%',
      noClose: undefined,
      noOverlay: undefined,
      noTransition: undefined,
      position: 'center',
      persistent: undefined,
      title: undefined,
      transitionDuration: 250,
      ui: {
        backdropClass: ({ defaults }) => defaults.all,
        wrapperClass: ({ defaults }) => defaults.all,
        dialogClass: ({ defaults }) => defaults.all,
        headerClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Drawer
  drawer: {
    props: {
      absolute: undefined,
      absoluteBreakpoint: undefined,
      closeOnClickOutside: false,
      breakpoint: 'md',
      fullHeight: undefined,
      mode: 'fixed',
      modelValue: undefined,
      noTitle: undefined,
      noTransition: undefined,
      resizableConfig: { enabled: false },
      side: 'right',
      title: undefined,
      width: 480,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // DurationInput
  durationInput: {
    props: {
      allowedUnits: ['minute', 'hour', 'day'],
      initialDurationUnit: 'hour',
      errorTakesSpace: true,
      errorVisible: true,
      readonly: undefined,
      size: 'md',
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
      },
    },
    merge: ['ui'],
  },

  // // ElementMovement
  elementMovement: {
    props: {},
    merge: [],
  },

  // Field
  field: {
    props: {
      size: 'md',
      errorTakesSpace: true,
      errorVisible: true,
      noContent: undefined,
      hasContent: undefined,
      stackLabel: true,
      readonly: undefined,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
      },
      inputProps: {},
    },
    merge: ['ui', 'inputProps'],
  },

  // FieldWithFormatter
  fieldWithFormatter: {
    props: {
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
      },
    },
  },

  // FileInput
  fileInput: {
    props: {
      accept: undefined,
      downloadUrl: undefined,
      errorTakesSpace: true,
      readonly: undefined,
      multi: undefined,
      useScroller: undefined,
      maxChipsRows: undefined,
      noDownloadButton: undefined,
      noPreview: undefined,
      noBorder: true,
      ui: {
        focusInputOnLabelClick: false,
        borderRadius: 'var(--radius-custom,0.5rem)',
        inputContainerClass: () => '!bg-transparent',
        inputClass: () => '!p-0',
      },
    },
    merge: ['ui'],
  },

  // FileInputSimple
  fileInputSimple: {
    props: {
      accept: undefined,
      downloadUrl: undefined,
      errorTakesSpace: true,
      multi: undefined,
      readonly: undefined,
      useScroller: undefined,
      maxChipsRows: 3,
      noDownloadButton: undefined,
      noPreview: undefined,
      noBorder: undefined,
      size: 'md',
      stackLabel: true,
      ui: {
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Form
  form: {
    props: {
      bordered: undefined,
      editControls: false,
      editDisabled: false,
      errors: undefined,
      label: undefined,
      icon: 'i-iconamoon:send-bold',
      loading: undefined,
      focusFirstInput: true,
      isEditing: undefined,
      controlsOnTop: undefined,
      errorsOnTop: undefined,
      hasControls: undefined,
      labelForcedVisibility: true,
      noControls: undefined,
      contentElement: 'div',
      noEditControls: undefined,
      noShortcuts: undefined,
      noSubmit: undefined,
      noEnter: undefined,
      preventSubmitOnEnter: true,
      reset: undefined,
      submitConfirmation: undefined,
      submitConfirmationText: undefined,
      submitBtnProps: {},
      cancelBtnProps: {},
      editBtnProps: {},
      errorsSectionProps: {
        ui: { containerClass: ({ defaults }) => [defaults.all, 'gap-y-2 order-first'] },
      },
      submitDisabled: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        controlsClass: ({ defaults }) => defaults.all,
        submitWrapperClass: ({ defaults }) => defaults.all,
        submitClass: ({ defaults }) => defaults.all,
        cancelClass: ({ defaults }) => defaults.all,
      },
    },
    confirmationInit: { enabled: true, required: false, editable: true },
    merge: ['ui', 'errorsSectionProps', 'cancelBtnProps', 'submitBtnProps', 'editBtnProps'],
  },

  // Heading
  heading: {
    props: {
      filled: undefined,
      highlighted: false,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Icon input
  iconInput: {
    props: {
      debounce: 0,
      disabled: undefined,
      readonly: undefined,
      emptyValue: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      mask: { mask: /.*/ },
      required: undefined,
      size: 'md',
      stackLabel: true,
      minSearchLength: 1,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // InputLabel
  inputLabel: {
    props: {
      required: undefined,
      labelHint: {
        icon: 'i-lucide:info',
      },
      ui: {
        labelClass: ({ defaults }) => defaults.all,
        labelInlineWidth: '200px',
      },
    },
    merge: ['ui', 'labelHint'],
  },

  // InputWrapper
  inputWrapper: {
    props: {
      cursor: 'cursor-text',
      disabled: undefined,
      readonly: undefined,
      errors: undefined,
      errorVisible: undefined,
      hint: undefined,
      labelHint: undefined,
      layout: 'regular',
      loading: undefined,
      marker: undefined,
      noBorder: undefined,
      noHideFloating: undefined,
      originalValue: undefined,
      preferMargin: undefined,
      tooltip: undefined,
      variant: 'regular',
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        borderColor: {
          base: 'var(--color-border, #737373)',
          focus: 'var(--color-primary)',
        },
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
        inputContainerClass: ({ defaults }) => defaults.all,
        hintClass: ({ defaults }) => defaults.all,
        errorClass: ({ defaults }) => defaults.all,
        wrapperClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Item
  item: {
    props: {
      disabled: undefined,
      noHoverEffect: undefined,
      readonly: undefined,
      tag: 'div',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        focusHelperClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // List
  list: {
    props: {
      rowComponent: 'div',
      itemKey: 'id',
      itemLabel: 'label',
      clearable: true,
      ui: {
        rowStyle: ({ groupsCount }) => ({ paddingLeft: `${(groupsCount || 1) * 8}px` }),
        rowGroupStyle: ({ level }) => ({ paddingLeft: `${level * 8}px` }),
        containerClass: ({ defaults }) => defaults.all,
        searchClass: ({ defaults }) => defaults.all,
        moveHandleClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        rowClass: ({ defaults }) => defaults.all,
        rowContentClass: ({ defaults }) => defaults.all,
        noDataClass: ({ defaults }) => defaults.all,
        loadingClass: ({ defaults }) => defaults.all,
        rowGroupClass: ({ defaults }) => defaults.all,
        moveHandleIconClass: ({ defaults }) => defaults.all,
      },
      search: '',
      searchConfig: {
        enabled: true,
        fuseSearchToken: "'",
        focusFirstOnSearch: 'when-focused',
        inputProps: {
          autofocus: true,
        },
      },
      sortingConfig: {
        enabled: true,
        sortBy: undefined,
      },
      scrollerConfig: { rowHeight: 36 },
      selection: undefined,
      selectionConfig: {
        enabled: false,
        multi: false,
        checkboxProps: { class: 'm-t-2px' },
      },
      loadData: {
        fnc: undefined,
        payloadKey: 'data',
        countKey: 'count',
      },
      addConfig: {
        enabled: false,
        noLocalAdd: false,
        transformAddedItem: undefined,
      },
      modifiers: {},
    },
    merge: [
      'ui',
      'sortingConfig',
      'selectionConfig',
      'loadData',
      'addConfig',
      'searchConfig',
      'modifiers',
      'scrollerConfig',
    ],
  },

  // Loader
  loader: {
    props: {
      variant: 'block',
    },
  },

  // Marquee
  marquee: {
    props: {
      duration: '40s',
      gap: '1rem',
      pauseOnHover: undefined,
      repeat: 4,
      reverse: undefined,
      vertical: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Menu
  menu: {
    props: {
      boundary: undefined,
      fallbackPlacements: undefined,
      beforeHideFnc: undefined,
      ignoreClickOutside: undefined,
      manual: undefined,
      modelValue: undefined,
      noBounce: undefined,
      noClose: undefined,
      noTransition: undefined,
      referenceTarget: undefined,
      target: undefined,
      trigger: 'click',
      cover: undefined,
      fit: true,
      maxHeight: '95%',
      matchHeight: false,
      matchWidth: undefined,
      noArrow: true,
      noMove: undefined,
      noOverlay: true,
      noUplift: undefined,
      offset: 8,
      placement: undefined,
      persistent: undefined,
      title: undefined,
      transitionDuration: 180,
      ui: {
        menuClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        headerClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        overlayClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Menu confirmation
  menuConfirmation: {
    props: {
      confirmationText: undefined,
      focusConfirmButton: undefined,
      hasConfirmation: undefined,
      noConfirmBtn: undefined,

      // Menu props
      beforeHideFnc: undefined,
      boundary: undefined,
      cover: undefined,
      fallbackPlacements: undefined,
      fit: false,
      ignoreClickOutside: undefined,
      manual: undefined,
      matchHeight: false,
      matchWidth: undefined,
      maxHeight: '95%',
      modelValue: undefined,
      noArrow: false,
      noBounce: undefined,
      noClose: undefined,
      noMove: undefined,
      noOverlay: true,
      noTransition: undefined,
      noUplift: undefined,
      offset: 8,
      persistent: undefined,
      placement: undefined,
      referenceTarget: undefined,
      target: undefined,
      title: undefined,
      transitionDuration: 250,
      trigger: 'click',
      ui: {
        confirmBtnClass: ({ defaults }) => defaults.all,
        confirmationTextClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Menu proxy
  menuProxy: {
    props: {
      breakpoint: 'sm',
      ignoreClickOutside: undefined,
      maxHeight: '95%',
      noOverlay: undefined,
      noTransition: undefined,
      persistent: undefined,
      title: undefined,
      transitionDuration: 250,

      // Menu props
      beforeHideFnc: undefined,
      boundary: undefined,
      cover: undefined,
      fallbackPlacements: undefined,
      fit: true,
      manual: undefined,
      matchHeight: false,
      matchWidth: undefined,
      modelValue: undefined,
      noArrow: true,
      noBounce: undefined,
      noClose: undefined,
      noMove: undefined,
      noUplift: undefined,
      offset: 8,
      placement: undefined,
      referenceTarget: undefined,
      target: undefined,
      trigger: 'click',

      // Dialog props
      position: 'center',
    },
    merge: ['ui'],
  },

  // MiniCard
  miniCard: {
    props: {
      previousValue: undefined,
      emptyValueString: '-',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        iconContainerClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        valueClass: ({ defaults }) => defaults.all,
        previousValueClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // MonthSelector
  monthSelector: {
    props: {
      modelValue: undefined,
      referenceTarget: undefined,
      utc: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        previousBtnClass: ({ defaults }) => defaults.all,
        currentBtnClass: ({ defaults }) => defaults.all,
        nextBtnClass: ({ defaults }) => defaults.all,
        gridContainerClass: ({ defaults }) => defaults.all,
        monthBtnClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // MonthSelectorGrid
  monthSelectorGrid: {
    props: {
      modelValue: undefined,
      utc: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        monthBtnClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Navigation
  navigation: {
    props: {
      noToolbar: undefined,
      noShadow: undefined,
      noHide: undefined,
      sticky: undefined,
      ui: {
        headerClass: ({ defaults }) => defaults.all,
        navigationClass: ({ defaults }) => defaults.all,
      },
    },
    defaultNavigationHeight: 48,
    merge: ['ui'],
  },

  // NotificationRow
  notificationRow: {
    props: {
      notification: undefined,
      noClose: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        titleRowClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        titleTextClass: ({ defaults }) => defaults.all,
        subtitleClass: ({ defaults }) => defaults.all,
        subtitleItemClass: ({ defaults }) => defaults.all,
        counterClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Notifications
  notifications: {
    props: {
      placement: 'top-right',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // NumberInput
  numberInput: {
    props: {
      debounce: 0,
      disabled: undefined,
      readonly: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      fractionDigits: 2,
      required: undefined,
      size: 'md',
      stackLabel: true,
      min: Number.NEGATIVE_INFINITY,
      max: Number.POSITIVE_INFINITY,
      step: 'auto',
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        appendClass: ({ defaults }) => defaults.all,
        focusInputOnLabelClick: false,
      },
    },
    merge: ['ui'],
  },

  // PageDrawer
  pageDrawer: {
    props: {
      absoluteBreakpoint: 'md',
      closeOnClickOutside: false,
      absoluteFullWidthBreakpoint: 'md',
      fullHeight: undefined,
      mini: undefined,
      miniWidth: 64,
      modelValue: undefined,
      noBottom: undefined,
      resizableConfig: { enabled: false },
      side: 'left',
      width: 280,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        bottomClass: ({ defaults }) => defaults.all,
        fillerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // PageTitle
  pageTitle: {
    props: {
      title: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        pageTitleClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // PageWrapper
  pageWrapper: {
    props: {
      breadcrumbs: true,
      moveContent: false,
      pad: true,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // ProgressBar
  progressBar: {
    props: {
      label: undefined,
      progress: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        innerClass: ({ defaults }) => defaults.all,
        colorClass: ({ defaults }) => defaults.all,
        whiteBgClass: ({ defaults }) => defaults.all,
        blackBgClass: ({ defaults }) => defaults.all,
        textClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Pivot
  pivot: {
    props: {
      config: { useEmptyRow: false, valuesOnRows: false },
      collapseConfig: { expandedLevelOnInit: 0 },
      loadData: undefined,
      loading: undefined,
      minimumColumnWidth: 80,
      performance: { ...PIVOT_DEFAULT_PERFORMANCE },
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        topClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        rowItemClass: ({ defaults }) => defaults.all,
        rowItemCellClass: ({ defaults }) => defaults.all,
        headerClass: ({ defaults }) => defaults.all,
        rowHeaderClass: ({ defaults }) => defaults.all,
        rowHeaderCellClass: ({ defaults }) => defaults.all,
        valueHeaderClass: ({ defaults }) => defaults.all,
        valueHeaderCellClass: ({ defaults }) => defaults.all,
        valueItemClass: ({ defaults }) => defaults.all,
        valueItemCellClass: ({ defaults }) => defaults.all,
        valuesScrollerClass: ({ defaults }) => defaults.all,
        rowsScrollerClass: ({ defaults }) => defaults.all,
        rowsWrapperClass: ({ defaults }) => defaults.all,
        loadingClass: ({ defaults }) => defaults.all,
        columnFiltersClass: ({ defaults }) => defaults.all,
        filtersClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui', 'loadData', 'collapseConfig', 'config', 'performance'],
  },

  // Query builder
  queryBuilder: {
    props: {
      allowNegation: false,
      maxLevel: Number.POSITIVE_INFINITY,
      showColumnFilters: true,
    },
  },

  // Radio
  radio: {
    props: {
      color: 'primary',
      comparatorFn: undefined,
      disabled: undefined,
      label: undefined,
      modelValue: undefined,
      noHoverEffect: undefined,
      name: undefined,
      size: 'sm',
      val: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        radioClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        focusHelperClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // HorizontalScroller
  horizontalScroller: {
    props: {
      arrows: 'inside',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        arrowClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // VerticalScroller
  verticalScroller: {
    props: {
      arrows: 'inside',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        arrowClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // ScrollArea
  scrollArea: {
    props: {
      options: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // SearchInput
  searchInput: {
    props: {
      clearable: true,
      debounce: 0,
      readonly: undefined,
      disabled: undefined,
      required: undefined,
      errorVisible: true,
      errorTakesSpace: true,
      emptyValue: '',
      ui: {},
    },
    merge: ['ui'],
  },

  // Section
  section: {
    props: {
      bordered: undefined,
      dense: undefined,
      title: undefined,
      subtitle: undefined,
      titleElement: undefined,
      headingProps: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        subtitleClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        loadingClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Selector
  selector: {
    props: {
      addedItems: [],
      loading: false,
      preferMargin: true,
      disabled: undefined,
      optionKey: 'id',
      optionLabel: 'label',
      noMenuMatchWidth: undefined,
      clearSearchOnHide: true,
      clearOptionsOnMenuHide: false,
      stackLabel: true,
      errorTakesSpace: true,
      required: undefined,
      hasContent: undefined,
      chipProps: {
        ui: {
          containerClass: ({ defaults }) => `${defaults.all} min-w-15`,
        },
      },
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        inputClass: ({ defaults }) => `${defaults.all} flex items-center`,
        appendClass: ({ defaults }) => defaults.all,
        innerClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        inputContainerClass: ({ defaults }) => defaults.all,
        inputInnerContainerClass: ({ defaults }) => defaults.all,
      },
      listProps: {
        clearable: false,
        ui: {
          contentClass: ({ defaults }) => defaults.all,
          searchClass: ({ defaults }) => defaults.all,
        },
        scrollerConfig: {
          ui: {
            rowClass: ({ defaults }) => `${defaults.all} p-b-px`,
          },
        },
      },
      loadData: {
        onSearch: 300,
      },
      menuProps: {
        position: 'top',
        fit: false,
        dense: true,
        manual: true,
        noUplift: true,
        matchWidth: true,
        noArrow: true,
        offset: 0,
      },
    },
    merge: ['ui', 'loadData', 'listProps', 'menuProps', 'chipProps'],
  },

  // Separator
  separator: {
    props: {
      inset: undefined,
      spaced: undefined,
      vertical: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Skeleton
  skeleton: {
    props: {
      animationSpeed: 1500,
      variant: 'wave',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // MainBar
  mainBar: {
    props: {
      actions: undefined,
      loading: undefined,
      noBreadcrumbs: undefined,
      subtitle: undefined,
      title: undefined,
      titleTruncate: undefined,
      headingProps: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        titleWrapperClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        subtitleClass: ({ defaults }) => defaults.all,
        actionsClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui', 'headingProps'],
  },

  // KeyboardShortcut
  keyboardShortcut: {
    props: {
      char: undefined,
      forceVisibility: undefined,
      icon: undefined,
      noPlus: undefined,
      withAlt: undefined,
      withCtrl: undefined,
      withShift: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        wrapperClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // // Tab
  tab: {
    props: {
      name: undefined,
      keepAlive: undefined,
      btnProps: () => ({ noDim: true, noUppercase: true }),
    },
    merge: ['btnProps'],
  },

  // Step
  step: {
    props: {
      name: undefined,
      label: undefined,
      description: undefined,
      icon: undefined,
      disabled: undefined,
      error: undefined,
    },
  },

  // Stepper
  stepper: {
    props: {
      completedIcon: 'lucide:check',
      disabled: undefined,
      errorIcon: 'lucide:x',
      labelPlacement: 'end',
      linear: undefined,
      modelValue: undefined,
      orientation: 'horizontal',
      size: 'md',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        navigationClass: ({ defaults }) => defaults.all,
        itemClass: ({ defaults }) => defaults.all,
        triggerClass: ({ defaults }) => defaults.all,
        indicatorClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        separatorClass: ({ defaults }) => defaults.all,
        textClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        descriptionClass: ({ defaults }) => defaults.all,
        panelsClass: ({ defaults }) => defaults.all,
        stepClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Table
  table: {
    props: {
      bordered: false,
      allowComparatorsOfSameType: false,
      columnSelectionDialogProps: {
        position: 'top',
      },
      minimumColumnWidth: 80,
      breakpoint: 600,
      editable: false,
      autoFit: {
        onInit: true,
        mode: 'fit-with-header',
        maxColumnWidthChars: 100,
        rowsLimit: 100,
      },
      rowsLimit: 1000,
      emptyValue: null,
      rowKey: 'id',
      separator: 'horizontal',
      splitRows: [
        { breakpoint: 600, count: 2 },
        { breakpoint: 800, count: 3 },
        { breakpoint: 1000, count: 1 },
      ],
      modifiers: {
        caseInsensitive: true,
        useUrl: true,
      },
      paginationConfig: {
        enabled: false,
        pageSize: 25,
        options: [10, 25, 50, 100],
      },
      loadMetaData: {
        columnsKey: 'columns',
        layoutsKey: 'layouts',
        defaultLayoutKey: 'defaultLayout',
      },
      loadData: {
        payloadKey: 'data',
        countKey: 'count',
      },
      queryBuilderProps: {
        allowComparatorsOfSameType: false,
        showColumnFilters: true,
        editable: true,
      },
      selectionConfig: {
        multi: true,
      },
      scrollerConfig: {},
      features: ['export', 'queryBuilder', 'queryBuilderDialog', 'filterChips', 'search', 'sorting', 'autofit', 'columnSelection', 'layouts'],
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        headerClass: ({ defaults }) => defaults.all,
        toolbarClass: ({ defaults }) => defaults.all,
        topClass: ({ defaults }) => defaults.all,
        headerCellClass: ({ defaults }) => defaults.all,
        headerCellInnerClass: ({ defaults }) => defaults.all,
        cellClass: ({ defaults }) => defaults.all,
        cellInnerClass: ({ defaults }) => defaults.all,
        alternateRowClass: ({ defaults }) => defaults.all,
        rowClass: ({ defaults }) => defaults.all,
        rowActionsClass: ({ defaults }) => defaults.all,
        rowActionsHeaderClass: ({ defaults }) => defaults.all,
        totalsCellClass: ({ defaults }) => defaults.all,
        bottomClass: ({ defaults }) => defaults.all,
      },
      initialSchemaConfig: {},
      getFilterComponent: () => undefined,
      toLinkProps: {},
    },
    merge: [
      'autoFit',
      'columnSelectionDialogProps',
      'loadMetaData',
      'modifiers',
      'selectionConfig',
      'queryBuilderProps',
      'ui',
      'paginationConfig',
      'loadData',
      'initialSchemaConfig',
      'scrollerConfig',
      'toLinkProps',
    ],
  },

  // Tabs
  tabs: {
    props: {
      noNav: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        navigationClass: ({ defaults }) => defaults.all,
        navigationContentClass: ({ defaults }) => defaults.all,
        tabClass: ({ defaults }) => defaults.all,
        tabNavBtnClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // TextArea
  textArea: {
    props: {
      autogrow: false,
      debounce: 0,
      disabled: undefined,
      readonly: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      mask: { mask: /.*/ },
      required: undefined,
      size: 'md',
      stackLabel: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // TextInput
  textInput: {
    props: {
      allowIncompleteMaskValue: false,
      debounce: 0,
      disabled: undefined,
      readonly: undefined,
      emptyValue: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      labelHint: undefined,
      mask: { mask: /.*/ },
      required: undefined,
      size: 'md',
      stackLabel: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // TimeInput
  timeInput: {
    props: {
      disabled: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      size: 'md',
      readonly: undefined,
      stackLabel: true,
      ui: {
        borderRadius: 'var(--radius-custom,0.5rem)',
        focusInputOnLabelClick: false,
        appendClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Toggle
  toggle: {
    props: {
      allowString: undefined,
      checkValue: true,
      contained: true,
      disabled: undefined,
      noHoverEffect: undefined,
      allowIndeterminate: undefined,
      indeterminateValue: null,
      label: undefined,
      modelValue: undefined,
      readonly: undefined,
      size: 'sm',
      uncheckValue: false,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        toggleClass: ({ defaults }) => defaults.all,
        bulletClass: ({ defaults }) => defaults.all,
        labelClass: ({ defaults }) => defaults.all,
        iconClass: ({ defaults }) => defaults.all,
        focusHelperClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Tooltip
  tooltip: {
    props: {
      // `withDefaults` takes an array default as a factory, which the config's prop type cannot express
      delay: (() => [300, 0]) as unknown as [number, number],
      mode: 'hover',
      noArrow: undefined,
      noInheritFontStyle: true,
      offset: 8,
      placement: undefined,
      referenceTarget: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        titleClass: ({ defaults }) => defaults.all,
        descriptionClass: ({ defaults }) => defaults.all,
        arrowClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Tree
  tree: {
    props: {
      collapseConfig: {
        expandedLevelOnInit: 0,
        showCollapsedWhenSearched: true,
        btnTakesSpace: true,
        btnProps: { size: 'xs', noHoverEffect: true, class: 'self-start m-t-1.5 color-ca' },
      },
      connectors: true,
      loadChildrenConfig: undefined,
      maxLevel: Number.MAX_SAFE_INTEGER,
      meta: undefined,
      modelValue: [],
      search: '',
      childrenKey: 'children',
      parentKey: 'parentId',
      searchConfig: {
        enabled: true,
        keepParents: true,
        includeInSearch: true,
        fnc: undefined,
      },
      selection: undefined,
      selectionConfig: {
        multi: false,
        emitKey: false,
        checkboxProps: { size: 'sm', noHoverEffect: true, class: 'm-t-2px m-l--2' },
      },
      dndConfig: { enabled: false, dropMode: 'parent' },
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
        nodeClass: ({ defaults }) => defaults.all,
        nodeContentClass: ({ defaults }) => defaults.base,
        noDataClass: ({ defaults }) => defaults.all,
        actionsClass: ({ defaults }) => defaults.all,
        searchClass: ({ defaults }) => defaults.all,
        nodePadding: '1rem',
      },
      scrollerConfig: {
        rowHeight: 36,
        ui: { rowClass: ({ defaults }) => defaults.all },
      },
      actionsConfig: {
        enabled: true,
        btnProps: { size: 'sm' },
        autoLoadChildrenOnExpandAll: false,
      },
    },
    merge: [
      'collapseConfig',
      'searchConfig',
      'selectionConfig',
      'dndConfig',
      'ui',
      'scrollerConfig',
      'actionsConfig',
      'loadChildrenConfig',
      'sortingConfig',
    ],
  },

  // TreeDms
  treeDms: {
    props: {
      modelValue: undefined,
      label: undefined,
      fileKey: 'file',
      folderKey: 'folder',
      treeProps: {
        collapseConfig: {
          expandedLevelOnInit: 0,
          showCollapsedWhenSearched: true,
          btnTakesSpace: true,
          btnProps: { size: 'xs', noHoverEffect: true, class: 'self-start m-t-1.5 color-ca' },
        },
        connectors: true,
        loadChildrenConfig: undefined,
        maxLevel: Number.MAX_SAFE_INTEGER,
        meta: undefined,
        modelValue: [],
        search: '',
        childrenKey: 'children',
        parentKey: 'parentId',
        searchConfig: {
          enabled: true,
          keepParents: true,
          includeInSearch: false,
          fnc: undefined,
        },
        selection: undefined,
        selectionConfig: {
          multi: false,
          emitKey: false,
          checkboxProps: { size: 'sm', noHoverEffect: true, class: 'm-t-2px m-l--2' },
        },
        dndConfig: { enabled: false, dropMode: 'parent' },
        ui: {
          containerClass: ({ defaults }) => defaults.all,
          contentClass: ({ defaults }) => defaults.all,
          nodeClass: ({ defaults }) => defaults.all,
          nodeContentClass: ({ defaults }) => defaults.base,
          noDataClass: ({ defaults }) => defaults.all,
          actionsClass: ({ defaults }) => defaults.all,
          searchClass: ({ defaults }) => defaults.all,
          nodePadding: '1rem',
        },
        scrollerConfig: {
          rowHeight: 36,
          ui: { rowClass: ({ defaults }) => defaults.all },
        },
        actionsConfig: {
          enabled: true,
          btnProps: { size: 'sm' },
          autoLoadChildrenOnExpandAll: false,
        },
      },
      contextMenuConfig: { enabled: true },
      modifiers: undefined,
      dropZoneConfig: {
        enabled: undefined,
        fnc: undefined,
      },
      ui: {
        labelClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['treeProps', 'contextMenuConfig', 'modifiers', 'dropZoneConfig', 'ui'],
  },

  // ValueFormatter
  valueFormatter: {
    props: {
      emptyValueString: '-',
      ui: {
        containerClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // VirtualScroller
  virtualScroller: {
    props: {
      initialRowsRenderCount: undefined,
      fetchMore: undefined,
      noScrollEmit: undefined,
      overscan: undefined,
      rows: undefined,
      rowHeight: 36,
      rowKey: 'id' as any,
      threshold: 80,
      watchWidth: undefined,
      ui: {
        rowClass: ({ defaults }) => defaults.all,
        containerClass: ({ defaults }) => defaults.all,
        contentClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // VirtualScrollerVertical
  virtualScrollerVertical: {
    props: {
      rows: undefined,
      rowHeight: 36,
      rowKey: 'id' as any,
      stickyIndices: undefined,
      virtualizerOptions: {
        overscan: 5,
      },
      ui: {
        rowClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['virtualizerOptions', 'ui'],
  },

  // YearMonthSelector
  yearMonthSelector: {
    props: {
      stackLabel: true,
      valueFormat: 'timestamp' as const,
      ui: {
        appendClass: ({ defaults }) => defaults.all,
        pickerIconClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // YearSelector
  yearSelector: {
    props: {
      modelValue: undefined,
      referenceTarget: undefined,
      ui: {
        containerClass: ({ defaults }) => defaults.all,
        previousBtnClass: ({ defaults }) => defaults.all,
        nextBtnClass: ({ defaults }) => defaults.all,
        menuContainerClass: ({ defaults }) => defaults.all,
        yearBtnClass: ({ defaults }) => defaults.all,
      },
    },
    merge: ['ui'],
  },

  // Misc
  misc: {
    uiState: {
      general: {
        keyboardShortcuts: false,
      },
      table: {
        fit: 'fit-with-header',
        autoSaveSchema: true,
      },
    },
  },
} satisfies IUIConfig

export default extendUIConfig(defaultComponentsConfig)
