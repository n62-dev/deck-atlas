/** "1 device", "2 devices": a number with its noun in the right form. */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
