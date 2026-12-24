/**
 * Without the camera allowed, browsers hide this phone's address in the Wi-Fi, and after the Wi-Fi went away and came back phones may find each other but never connect
 * (docs/data-and-sync.md, "After the trial"; seen on an S8+, 24 Dec 2026). Allowing the camera makes the browser give the address; the picture is not used.
 */

/** Whether the camera is allowed already. False too where the browser doesn't know the permission: then only asking tells. */
export async function cameraAllowed(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state === 'granted'
  } catch {
    return false
  }
}

/** Asks for the camera and turns it off at once. Whether it is allowed. */
export async function allowCamera(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true })
    stream.getTracks().forEach(track => track.stop())
    return true
  } catch {
    return false
  }
}
