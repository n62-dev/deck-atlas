import type { Page } from '@playwright/test'

/* The filter window (et-45), shared by Atlas's and Chronicle's specs. */

export const filterWindow = (page: Page) => page.getByRole('dialog', { name: 'Filter' })
export const filterButton = (page: Page) => page.getByRole('button', { name: 'Filter', exact: true })
/** A chip in the open window, by its kind ("Player", "Table size") and its name ("Tobin", "Table of 3"). */
export const filterChip = (page: Page, kind: string, name: string) =>
  filterWindow(page).getByRole('group', { name: kind }).getByRole('button', { name, exact: true })
/** The window's main button, "Show 3 decks". */
export const showButton = (page: Page) => filterWindow(page).locator('.show')
/** The chosen filters on the page, with the count and the undo arrow. */
export const chosenFilters = (page: Page) => page.getByRole('group', { name: 'Chosen filters' })

/** Opens the window, taps these chips of a kind in turn and closes it: with its main button, or Close where nothing is found. */
export async function pickFilter(page: Page, kind: string, ...names: string[]) {
  await filterButton(page).click()
  for (const name of names) await filterChip(page, kind, name).click()
  if (await showButton(page).isEnabled()) await showButton(page).click()
  else await filterWindow(page).getByRole('button', { name: 'Close', exact: true }).click()
}

/** Lets go of every filter with the undo arrow on the page. */
export const clearFilters = (page: Page) => chosenFilters(page).getByRole('button', { name: 'Clear', exact: true }).click()
