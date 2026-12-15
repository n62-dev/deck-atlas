// The atlas device and its portals: a stack of pictures from device-flat/, written by make.mjs there. Looks are in device.css.
// .scale and .gear turn, .pointer swings to the player, .swirl turns inside a portal.
const part = (file, name = '') => `<img class="${name}" src="device-flat/${file}.svg" alt="" draggable="false">`
const deviceHtml = ({ pointer = false } = {}) => `<span class="device">${part('base')}${part('ring', 'scale')}${part('gear', 'gear')}${pointer ? part('pointer', 'pointer') : ''}</span>`
const portalHtml = icon => `<span class="ring">${part('portal-light', 'swirl')}${part('portal')}${icon}</span>`
