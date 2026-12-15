import { PLAYER_COLORS, type CommanderCard, type PartnerMode, type PlayerConfig } from '../core/types'
import { normalizePlayerName, normalizeScryfallImageUrl } from '../core/security'

export const POD_STORAGE_KEY = 'forty-life-last-pod'
export const POD_STORAGE_VERSION = 1

const MIN_PLAYERS = 2
const MAX_PLAYERS = 6
const MAX_TRACKED_VALUE = 9999
const MAX_CARD_NAME_LENGTH = 200
const PARTNER_MODES: PartnerMode[] = [
  null,
  'partner',
  'partner-with',
  'background',
  'friends-forever',
  'doctors-companion',
  'time-lord-doctor',
]

type StorageReader = Pick<Storage, 'getItem'>
type StorageWriter = Pick<Storage, 'setItem'>

export interface SavedPod {
  players: PlayerConfig[]
  startingLife: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function boundedInteger(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(MAX_TRACKED_VALUE, Math.max(min, Math.trunc(value)))
}

function parseCommander(value: unknown): CommanderCard | null {
  if (!isRecord(value) || typeof value.name !== 'string') return null
  const imageUrl = normalizeScryfallImageUrl(value.imageUrl)
  if (!imageUrl) return null

  const partnerMode = PARTNER_MODES.includes(value.partnerMode as PartnerMode)
    ? (value.partnerMode as PartnerMode)
    : null
  const partnerWithName =
    typeof value.partnerWithName === 'string'
      ? value.partnerWithName.slice(0, MAX_CARD_NAME_LENGTH).trim() || null
      : null

  return {
    name: value.name.slice(0, MAX_CARD_NAME_LENGTH).trim(),
    imageUrl,
    partnerMode,
    partnerWithName,
  }
}

function parsePlayerConfig(value: unknown, index: number): PlayerConfig | null {
  if (!isRecord(value)) return null

  const commanders = Array.isArray(value.commanders)
    ? value.commanders.slice(0, 2).map(parseCommander).filter((card): card is CommanderCard => card !== null)
    : []
  const color = typeof value.color === 'string' && PLAYER_COLORS.includes(value.color)
    ? value.color
    : PLAYER_COLORS[index % PLAYER_COLORS.length]

  return {
    name: normalizePlayerName(value.name, `Player ${index + 1}`),
    color,
    commanders,
  }
}

export function parseSavedPod(raw: string | null): SavedPod | null {
  if (!raw) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== POD_STORAGE_VERSION) return null
    if (!Array.isArray(parsed.players) || parsed.players.length < MIN_PLAYERS || parsed.players.length > MAX_PLAYERS) {
      return null
    }

    const players = parsed.players.map(parsePlayerConfig)
    if (players.some(player => player === null)) return null

    return {
      players: players as PlayerConfig[],
      startingLife: boundedInteger(parsed.startingLife, 40, 1),
    }
  } catch {
    return null
  }
}

export function loadSavedPod(storage: StorageReader = localStorage): SavedPod | null {
  try {
    return parseSavedPod(storage.getItem(POD_STORAGE_KEY))
  } catch {
    return null
  }
}

export function saveSavedPod(pod: SavedPod, storage: StorageWriter = localStorage): boolean {
  try {
    storage.setItem(POD_STORAGE_KEY, JSON.stringify({ version: POD_STORAGE_VERSION, ...pod }))
    return true
  } catch {
    return false
  }
}
