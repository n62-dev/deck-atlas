/** What the app knows of the phones around (`src/nearby.svelte.ts` fills it in): types only, so that Settings needs nothing from the app. */
export interface Nearby {
  phones: number
  /** For the first seconds after the app started looking: until then "nobody found" would be too early. */
  searching: boolean
  outdated: boolean
  /** A phone was found, but the connection failed, and nobody is on the line since. */
  unreachable?: boolean
  /** This phone was taken off the list. */
  removed?: boolean
  /** The ids of the devices on the line now, not this phone's other tab. */
  online?: string[]
  /** Who was added to the group's list while this phone watched ("Tobin", a server as "Cleo, a server,"); Settings says so in a toast (`addedText`) and clears it. */
  added?: string[]
}
