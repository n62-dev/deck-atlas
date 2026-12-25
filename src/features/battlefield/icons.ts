import { Building2, CirclePlus, Crown, DoorOpen, Droplet, Ellipsis, Eye, Gem, HeartMinus, HeartPulse, Moon, Pentagon, Radiation, Shield, Skull, Star, Sun, Trophy, Zap } from '@lucide/svelte'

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
}
