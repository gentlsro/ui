import type { IUIConfig } from './types/ui-config.type'

// Constants
import { BUTTON_PRESET } from './components/Button/constants/button-preset.constant'
import { PIVOT_DEFAULT_PERFORMANCE } from './components/Pivot/constants/pivot-performance.constant'

export const defaultComponentsConfig = {
  // Anchored menu button
  anchoredMenuBtn: {
    props: {
      placement: 'bottom-start',
      size: undefined,
      btnProps: undefined,
      menuProps: undefined,
      title: undefined,
      btnHidden: undefined,
      noClose: undefined,
      noTransition: undefined,
      ui: {},
    },
    merge: ['ui', 'btnProps', 'menuProps'],
  },

  // Badge
  badge: {
    props: {
      color: undefined,
      counter: undefined,
      inline: undefined,
      ui: {},
    },
    merge: ['ui'],
  },

  // Banner
  banner: {
    props: {
      counter: undefined,
      dismissable: undefined,
      iconCenter: true,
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
      ui: {},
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
      noPressEffect: undefined,
      noTruncate: undefined,
      noUppercase: true,
      outlined: undefined,
      preset: undefined,
      replace: undefined,
      ripple: false,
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
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // CircleProgress
  circleProgress: {
    props: {
      color: 'stroke-primary-ink',
      noProgressText: undefined,
      progress: undefined,
      size: 48,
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
      ui: {},
      removeBtn: {
        size: 'auto',
        class: 'size-3! text-danger',
        icon: 'i-lucide:x',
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
      ui: {},
    },
    merge: ['ui'],
  },

  // ColorInput
  colorInput: {
    props: {
      required: undefined,
      errorVisible: true,
      errorTakesSpace: true,
      stackLabel: true,
      disallowedColors: [],
      size: 'md',
      noIcon: true,
      ui: {},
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
      btnProps: { size: 'sm' },
      labels: undefined,
      loading: undefined,
      btnConfirmationPosition: 'bottom',
      ui: {},
    },
    merge: ['ui', 'btnProps'],
  },

  // Crud edit button
  crudEditBtn: {
    props: {
      disabled: undefined,
      editing: undefined,
      btnProps: { size: 'sm' },
      ui: {},
    },
    merge: ['ui', 'btnProps'],
  },

  // CurrencyInput
  currencyInput: {
    props: {
      required: undefined,
      disabled: undefined,
      readonly: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      size: 'md',
      stackLabel: true,
      fractionDigits: 2,
      currencyPosition: 'prepend',
      ui: {},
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
      ui: {},
      utc: undefined,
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
      ui: {},
      utc: undefined,
    },
    merge: ['ui'],
  },

  // DatePicker
  datePicker: {
    props: {
      excludedDays: [],
      modelValue: undefined,
      utc: undefined,
      ui: {},
    },
    merge: ['ui'],
  },

  // EventCalendar
  eventCalendar: {
    props: {
      creatable: undefined,
      createEvent: undefined,
      date: undefined,
      days: 3,
      defaultDuration: 60,
      deletable: undefined,
      endHour: 24,
      excludedDays: [],
      hourFormat: undefined,
      hourHeight: 48,
      hourWidth: 64,
      label: undefined,
      maxDuration: undefined,
      minDuration: undefined,
      modelValue: undefined,
      monthEventLimit: 3,
      noHeader: undefined,
      noNowIndicator: undefined,
      orientation: 'vertical',
      overlap: true,
      readonly: undefined,
      resources: undefined,
      scrollToHour: undefined,
      startHour: 0,
      step: 15,
      timelineDays: 1,
      timeZone: undefined,
      utc: undefined,
      view: undefined,
      views: undefined,
      weekStartsOn: 1,
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Drawer
  drawer: {
    props: {
      absolute: undefined,
      absoluteBreakpoint: undefined,
      closeOnClickOutside: false,
      closeOnEscape: undefined,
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
      required: undefined,
      allowedUnits: ['minute', 'hour', 'day'],
      initialDurationUnit: 'hour',
      errorTakesSpace: true,
      errorVisible: true,
      readonly: undefined,
      size: 'md',
      stackLabel: true,
      ui: {},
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
      required: undefined,
      size: 'md',
      errorTakesSpace: true,
      errorVisible: true,
      noContent: undefined,
      hasContent: undefined,
      stackLabel: true,
      readonly: undefined,
      ui: {},
      inputProps: {},
    },
    merge: ['ui', 'inputProps'],
  },

  // FieldWithFormatter
  fieldWithFormatter: {
    props: {
      required: undefined,
      ui: {},
    },
  },

  // FileInput
  fileInput: {
    props: {
      required: undefined,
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
        box: 'bg-transparent',
        control: 'p-0',
      },
    },
    merge: ['ui'],
  },

  // FileInputSimple
  fileInputSimple: {
    props: {
      required: undefined,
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
      ui: {},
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
      icon: 'i-lucide:send',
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
      submitBtnProps: { size: 'sm' },
      cancelBtnProps: { size: 'sm' },
      editBtnProps: { size: 'sm' },
      errorsSectionProps: {
        ui: { base: 'order-first gap-y-2' },
      },
      submitDisabled: undefined,
      ui: {},
    },
    confirmationInit: { enabled: true, required: false, editable: true },
    merge: ['ui', 'errorsSectionProps', 'cancelBtnProps', 'submitBtnProps', 'editBtnProps'],
  },

  // Heading
  heading: {
    props: {
      filled: undefined,
      highlighted: false,
      level: 6,
      ui: {},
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
      ui: {},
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
      labelInlineWidth: '200px',
      ui: {},
    },
    merge: ['ui', 'labelHint'],
  },

  // InputWrapper
  inputWrapper: {
    props: {
      required: undefined,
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
      variant: 'outlined',
      ui: {},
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
      ui: {},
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
        checkboxProps: { class: 'mt-[2px]' },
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Menu confirmation
  menuConfirmation: {
    props: {
      confirmationText: undefined,
      confirmBtnProps: { size: 'sm' },
      focusConfirmButton: undefined,
      hasConfirmation: undefined,
      noConfirmBtn: undefined,

      // Menu props
      beforeHideFnc: undefined,
      cover: undefined,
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
      noOverlay: undefined,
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
      ui: {},
    },
    merge: ['ui', 'confirmBtnProps'],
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
      cover: undefined,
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
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Notifications
  notifications: {
    props: {
      placement: 'top-right',
      ui: {},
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
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // PageWrapper
  pageWrapper: {
    props: {
      breadcrumbs: true,
      moveContent: false,
      pad: true,
      ui: {},
    },
    merge: ['ui'],
  },

  // ProgressBar
  progressBar: {
    props: {
      color: 'primary',
      label: undefined,
      progress: undefined,
      min: 0,
      max: 100,
      size: 'lg',
      ui: {},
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
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // RangeInput
  rangeInput: {
    props: {
      bubble: 'active',
      disabled: undefined,
      markLabels: undefined,
      max: 100,
      min: 0,
      orientation: 'horizontal',
      readonly: undefined,
      required: undefined,
      showValue: undefined,
      size: 'md',
      step: 1,
      ui: {},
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
      orientation: 'both',
      type: 'hover',
      scrollHideDelay: 600,
      stickToEnd: false,
      ui: {},
    },
    merge: ['ui'],
  },

  // SearchInput
  searchInput: {
    props: {
      name: '_search',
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
      fieldset: undefined,
      ui: {},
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
        ui: { base: 'min-w-15' },
      },
      ui: {
        control: 'flex items-center',
      },
      listProps: {
        clearable: false,
        scrollerConfig: {
          ui: { row: 'pb-px' },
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
      decorative: undefined,
      inset: undefined,
      spaced: undefined,
      vertical: undefined,
      ui: {},
    },
    merge: ['ui'],
  },

  // Skeleton
  skeleton: {
    props: {
      animationSpeed: 1500,
      variant: 'wave',
      ui: {},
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
      shortcut: undefined,
      withAlt: undefined,
      withCtrl: undefined,
      withShift: undefined,
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Table
  table: {
    props: {
      bordered: false,
      allowComparatorsOfSameType: false,
      columnSelectionDrawerProps: {},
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
      loadData: {
        payloadKey: 'data',
        countKey: 'count',
        columnsKey: 'columns',
        layoutsKey: 'layouts',
        defaultLayoutKey: 'defaultLayout',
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
      ui: {},
      initialSchemaConfig: {},
      getFilterComponent: () => undefined,
      toLinkProps: {},
    },
    merge: [
      'autoFit',
      'columnSelectionDialogProps',
      'columnSelectionDrawerProps',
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
      ui: {},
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
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Timeline
  timeline: {
    props: {
      orientation: 'vertical',
      loop: true,
      feed: undefined,
      busy: undefined,
      hasMore: undefined,
      align: 'start',
      timePlacement: 'stacked',
      variant: 'outline',
      size: 'md',
      headingLevel: undefined,
      timeZone: undefined,
      relativeTo: undefined,
      formatTime: undefined,
      controller: undefined,
      ui: {},
    },
    merge: ['ui'],
  },

  // TimeInput
  timeInput: {
    props: {
      required: undefined,
      disabled: undefined,
      errorTakesSpace: true,
      errorVisible: true,
      size: 'md',
      readonly: undefined,
      stackLabel: true,
      ui: {},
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
      ui: {},
    },
    merge: ['ui'],
  },

  // Tooltip
  tooltip: {
    props: {
      delay: [300, 0],
      mode: 'hover',
      noArrow: undefined,
      noInheritFontStyle: true,
      offset: 8,
      placement: undefined,
      referenceTarget: undefined,
      ui: {},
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
        btnProps: { size: 'xs', noHoverEffect: true, class: 'mt-1.5 self-start text-muted' },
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
        checkboxProps: { size: 'sm', noHoverEffect: true, class: 'mt-[2px] -ml-2' },
      },
      dndConfig: { enabled: false, dropMode: 'parent' },
      ui: {},
      nodePadding: '1rem',
      scrollerConfig: {
        rowHeight: 36,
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
          btnProps: { size: 'xs', noHoverEffect: true, class: 'mt-1.5 self-start text-muted' },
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
          checkboxProps: { size: 'sm', noHoverEffect: true, class: 'mt-[2px] -ml-2' },
        },
        dndConfig: { enabled: false, dropMode: 'parent' },
        ui: {},
        nodePadding: '1rem',
        scrollerConfig: {
          rowHeight: 36,
        },
        actionsConfig: {
          enabled: true,
          btnProps: { size: 'xs' },
          autoLoadChildrenOnExpandAll: false,
        },
      },
      contextMenuConfig: { enabled: true },
      modifiers: undefined,
      dropZoneConfig: {
        enabled: undefined,
        fnc: undefined,
      },
      onError: undefined,
      ui: {},
    },
    merge: ['treeProps', 'contextMenuConfig', 'modifiers', 'dropZoneConfig', 'ui'],
  },

  // ValueFormatter
  valueFormatter: {
    props: {
      emptyValueString: '-',
    },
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
      ui: {},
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
      ui: {},
    },
    merge: ['virtualizerOptions', 'ui'],
  },

  // YearMonthSelector
  yearMonthSelector: {
    props: {
      required: undefined,
      stackLabel: true,
      valueFormat: 'timestamp' as const,
      ui: {},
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

export default defaultComponentsConfig
