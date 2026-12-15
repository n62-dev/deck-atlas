import {
  appendHistory,
  applyCommanderDamageDelta,
  applyCommanderTaxDelta,
  applyLifeDelta,
  applyPoisonDelta,
  createPlayers,
  renamePlayer,
  resetPlayers,
  undoHistoryEntry,
  updatePlayerCommanders,
  type PlayerConfig,
  type PlayerUpdate,
} from '../../core/game'
import type { CommanderCard, HistoryEntry, Player } from '../../core/types'
import {
  clearSavedState,
  loadSavedPod,
  loadSavedState,
  saveSavedPod,
  saveSavedState,
  type SavedPod,
} from '../../db/storage'
import { requestHaptic } from './feedback'

const HISTORY_LABELS: Record<HistoryEntry['type'], string> = {
  life: 'life',
  poison: 'poison',
  commanderDamage: 'commander damage',
  commanderTax: 'commander tax',
}

/** The game on the table: its state and everything a player can do to it. The rules are in core/game.ts. */
export class RunningGame {
  running = $state(false)
  players = $state<Player[]>([])
  startingLife = $state(40)
  monarchId = $state<number | null>(null)
  initiativeId = $state<number | null>(null)
  dayNight = $state<'day' | 'night'>('day')
  lastPod = $state<SavedPod | null>(null)
  /** The latest change in words, for screen readers. */
  announcement = $state('')
  private history = $state<HistoryEntry[]>([])

  constructor() {
    this.lastPod = loadSavedPod()
    const saved = loadSavedState()
    if (!saved) return
    this.players = saved.players
    this.startingLife = saved.startingLife
    this.monarchId = saved.monarchId
    this.initiativeId = saved.initiativeId
    this.dayNight = saved.dayNight
    this.running = true
  }

  get canUndo(): boolean {
    return this.history.length > 0
  }

  save(): void {
    const { players, startingLife, monarchId, initiativeId, dayNight } = this
    saveSavedState({ players, startingLife, monarchId, initiativeId, dayNight })
  }

  start(configs: PlayerConfig[], life: number): void {
    this.lastPod = {
      players: configs.map(config => ({
        ...config,
        commanders: config.commanders.map(commander => ({ ...commander })),
      })),
      startingLife: life,
    }
    saveSavedPod(this.lastPod)
    this.startingLife = life
    this.players = createPlayers(configs, life)
    this.clearTable()
    this.running = true
  }

  /** Back to the starting life totals with the same players. */
  reset(): void {
    this.players = resetPlayers(this.players, this.startingLife)
    this.clearTable()
    this.announcement = 'Game reset.'
    requestHaptic(16)
  }

  end(): void {
    clearSavedState()
    this.players = []
    this.clearTable()
    this.announcement = ''
    this.running = false
  }

  changeLife(id: number, delta: number): void {
    this.apply(applyLifeDelta(this.players, id, delta), applied => {
      const player = this.player(id)
      this.announcement = `${player?.name} ${applied > 0 ? 'gained' : 'lost'} ${Math.abs(applied)} life. ${player?.life} life remaining.`
      return { type: 'life', playerId: id, delta: applied }
    })
  }

  changePoison(id: number, delta: number): void {
    this.apply(applyPoisonDelta(this.players, id, delta), applied => {
      const player = this.player(id)
      this.announcement = `${player?.name} has ${player?.poison} poison counters.`
      return { type: 'poison', playerId: id, delta: applied }
    })
  }

  changeCommanderDamage(id: number, opponentId: number, delta: number): void {
    this.apply(applyCommanderDamageDelta(this.players, id, opponentId, delta), applied => {
      const player = this.player(id)
      const damage = player?.commanderDamage[opponentId] ?? 0
      this.announcement = `${player?.name} has ${damage} commander damage from ${this.player(opponentId)?.name}.`
      return { type: 'commanderDamage', playerId: id, opponentId, delta: applied }
    })
  }

  changeCommanderTax(id: number, commanderIndex: number, delta: number): void {
    this.apply(applyCommanderTaxDelta(this.players, id, commanderIndex, delta), applied => {
      const player = this.player(id)
      const commander = player?.commanders[commanderIndex]?.name ?? 'Commander'
      this.announcement = `${player?.name}, ${commander} commander tax is ${player?.commanderTax[commanderIndex] ?? 0}.`
      return { type: 'commanderTax', playerId: id, commanderIndex, delta: applied }
    })
  }

  undo(): void {
    const entry = this.history.at(-1)
    if (!entry) return
    this.history = this.history.slice(0, -1)
    this.players = undoHistoryEntry(this.players, entry)
    this.announcement = `Undid the last ${HISTORY_LABELS[entry.type]} change for ${this.player(entry.playerId)?.name}.`
    requestHaptic()
  }

  rename(id: number, name: string): void {
    this.players = renamePlayer(this.players, id, name)
  }

  setCommanders(id: number, commanders: CommanderCard[]): void {
    this.players = updatePlayerCommanders(this.players, id, commanders)
  }

  toggleMonarch(id: number): void {
    const taking = this.monarchId !== id
    this.monarchId = taking ? id : null
    this.announcement = `${this.player(id)?.name} is ${taking ? 'the monarch' : 'no longer the monarch'}.`
    requestHaptic()
  }

  toggleInitiative(id: number): void {
    const taking = this.initiativeId !== id
    this.initiativeId = taking ? id : null
    this.announcement = `${this.player(id)?.name} ${taking ? 'has' : 'no longer has'} the initiative.`
    requestHaptic()
  }

  toggleDayNight(): void {
    this.dayNight = this.dayNight === 'day' ? 'night' : 'day'
    this.announcement = `It is now ${this.dayNight}.`
    requestHaptic()
  }

  private player(id: number): Player | undefined {
    return this.players.find(player => player.id === id)
  }

  private clearTable(): void {
    this.history = []
    this.monarchId = null
    this.initiativeId = null
    this.dayNight = 'day'
  }

  /** Takes over a change. If it did anything, `describe` announces it and returns its undo entry. */
  private apply(update: PlayerUpdate, describe: (appliedDelta: number) => HistoryEntry): void {
    this.players = update.players
    if (update.appliedDelta === 0) return
    this.history = appendHistory(this.history, describe(update.appliedDelta))
    requestHaptic()
  }
}
