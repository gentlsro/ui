export type IFileInputEmits = {
  (e: 'clear'): void
  (e: 'focus'): void
  (e: 'blur'): void
  (e: 'filesAdded', files: FileModel[]): void
  (e: 'filesRemoved', files: FileModel[]): void
}
