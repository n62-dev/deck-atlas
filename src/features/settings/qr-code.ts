import encodeQR from 'qr'

/**
 * The squares of a QR code for `text`, dark ones true, with the quiet zone of four that scanners need around it. Medium error
 * correction still reads on a scratched or dim screen.
 */
export function qrModules(text: string): boolean[][] {
  return encodeQR(text, 'raw', { ecc: 'medium', border: 4 })
}

/** The dark squares as one SVG path, one unit each. */
export function svgPath(modules: boolean[][]): string {
  return modules.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')
}
