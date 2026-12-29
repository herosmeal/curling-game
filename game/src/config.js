// Frostmere Curling Club — shared constants for the sheet, teams and match.
// World units are metres. The button (centre of the house) sits at x = 0,
// the throwing hack at x = HACK_X, and stones travel in the +x direction.

export const SHEET = {
  halfWidth: 2.375, // sheet is 4.75 m wide
  hackX: -22,
  hogX: -6.4, // far hog line, 6.4 m in front of the tee
  teeX: 0,
  backX: 1.83, // back line, tangent to the house
  endX: 3.4, // padded end boards behind the house
  startX: -24.5, // ice shown behind the hack
  houseR: 1.83, // 12-foot ring radius
  stoneR: 0.19, // slightly generous granite, readable from above
};

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6,
  freeGuardThrows: 4, // first four stones of an end: guards are protected
};

export const TEAMS = [
  { id: 0, name: 'You', club: 'Crimson', handle: '#c1272d', handleDark: '#7e161c', light: '#ff8a7a' },
  { id: 1, name: 'Maren', club: 'Gold', handle: '#e8a812', handleDark: '#9a6b05', light: '#ffd968' },
];

// Weight (release speed) range on the gauge, metres per second.
export const WEIGHT = { min: 3.4, max: 9.6, step: 0.05 };

// Ice physics tuning. A draw to the button needs about 5.2 m/s and takes
// roughly eight seconds; a firm take-out is 7.5 m/s and up.
export const ICE = {
  friction: 0.6, // m/s^2 of deceleration on unswept ice
  sweptFriction: 0.36, // while the brushes are down
  curl: 0.052, // lateral acceleration scale from the stone's turn
  sweptCurl: 0.42, // fraction of curl that survives sweeping
  restitution: 0.93, // stone-on-stone elasticity
  stopSpeed: 0.045, // below this a stone is at rest
};

export const VIEW = { width: 1280, height: 720, pxPerMetre: 80 };
