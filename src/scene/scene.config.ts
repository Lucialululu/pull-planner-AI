/**
 * Every visual constant lives here. The dev-only panel changes this object in
 * place and bumps `configMeta.version`; frame loops read from it directly.
 * Lengths are metres in the room and arbitrary units for the ship.
 */
export type Vec3 = [number, number, number]

export const config = {
  lines: {
    // widths in CSS pixels at the near distance, from outer contours to rivets
    section: 2.8, // where a wall or hull is cut through
    contour: 1.75,
    edge: 1.35,
    detail: 1.0,
    hair: 0.7,
    // brightness of the same five classes
    sectionTone: 1,
    contourTone: 0.96,
    edgeTone: 0.8,
    detailTone: 0.56,
    hairTone: 0.36,
    silhouette: 1.65, // extra width where a surface turns away from the camera
    farWidth: 0.55, // width at the far distance, relative to near
    farTone: 0.2, // brightness at the far distance, relative to near
    color: '#f4f2ee',
  },
  cosmos: {
    deep: '#140a34',
    violet: '#4b2499',
    blue: '#1d3d96',
    rose: '#c9778a',
    gain: 1,
    scale: 1.35,
    warp: 0.9,
    contrast: 1.7,
    roseAmount: 0.7,
    grain: 0.8,
    grainSize: 0.9, // CSS pixels
    drift: 0.012,
    stars: 0.75,
  },
  ship: {
    near: 21, // where lines begin to fade
    far: 31, // where they are faintest
    lift: 0.036, // how far lines sit in front of their own surface
    fov: 30,
    cameraX: 0,
    cameraY: -1.0,
    cameraZ: 23.5,
    targetY: 0,
    offsetX: 0, // moves the ship across the screen, in units
    yaw: -0.42, // resting angle
    swing: 0.3, // slow turn to each side
    swingSpeed: 0.13,
    roll: 0.13,
    bob: 0.12,
    lean: 0.13, // towards the mouse
    haze: 0.9, // cosmos behind the ship
    hazeSize: 0.46,
    windows: 1.15,
    windowsAwake: 2.1,
    engines: 0.4,
    enginesAwake: 1.7,
    boost: 0.26, // extra line brightness when pointed at
  },
  observatory: {
    near: 9,
    far: 19.5,
    lift: 0.06,
    fov: 38,
    cameraX: 0.4,
    cameraY: 2.35,
    cameraZ: 12.4,
    targetX: -0.62,
    targetY: 2.6,
    targetZ: -1,
    glass: 1.05,
    glassAwake: 1.35,
    floor: 0.3, // cosmos on the floor
    floorAwake: 1.0,
    boost: 0.35,
  },
  motion: {
    driftX: 0.55, // camera movement with the mouse
    driftY: 0.28,
    damping: 2.6, // higher follows faster
    wake: 5, // how fast pointing at something brightens it
    crossfade: 0.9, // seconds
    drawIn: 1.6, // seconds for lines to draw themselves the first time
    magnet: 0.32,
    magnetReach: 44, // pixels
  },
}

export const configMeta = { version: 0 }
