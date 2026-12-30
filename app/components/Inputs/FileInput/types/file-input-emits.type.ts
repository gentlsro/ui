export type IFileInputEmits = {
  (e: 'clear'): void
  (e: 'focus'): void
  (e: 'blur'): void
  (e: 'filesAdded', files: FileModel[]): void
  (e: 'filesRemoved', files: FileModel[]): void
  /** Picked or dropped files that were not added: their type is not in `accept`, or the input takes one file only */
  (e: 'filesRejected', files: File[]): void
}
