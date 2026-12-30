export const formSubmitKey: InjectionKey<(isConfirmed?: boolean, payload?: any) => void> = Symbol('__formSubmit')

/**
 * Resolves with nothing, or with a message that stops the submit. It is asked again after every wait, so it must
 * return `undefined` once there is nothing left to wait for
 */
export type IFormSubmitCheck = () => Promise<string | undefined> | undefined

/**
 * Registers work a submit waits for (e.g. images still uploading in a Wysiwyg): the submit button is busy meanwhile,
 * and a message shows in the form's errors until the next submit. Returns the function that removes it
 */
export const formBeforeSubmitKey: InjectionKey<(check: IFormSubmitCheck) => () => void> = Symbol('__formBeforeSubmit')
