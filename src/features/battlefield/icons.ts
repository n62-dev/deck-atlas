import { ArrowLeftRight, Building2, CirclePlus, Crosshair, Crown, Dices, DoorOpen, Droplet, Ellipsis, Eye, Gem, HeartMinus, HeartPulse, Moon, PencilLine, Pentagon, Radiation, Shield, Skull, Star, Sun, Trophy, X, Zap } from '@lucide/svelte'

/** The symbols of the player window, also used on the tiles. */
export const ICONS = {
  monarch: Crown,
  initiative: DoorOpen,
  ascend: Building2,
  poison: Droplet,
  tax: CirclePlus,
  energy: Zap,
  experience: Star,
  treasure: Gem,
  rad: Radiation,
  day: Sun,
  night: Moon,
  actions: Ellipsis,
  cantLose: Shield,
  stillIn: HeartPulse,
  out: Skull,
  win: Trophy,
  scry: Eye,
  mana: Pentagon,
  ping: HeartMinus,
  set: PencilLine,
  swap: ArrowLeftRight,
  target: Crosshair,
  random: Dices,
}
