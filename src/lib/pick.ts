/** Ticks or unticks a shot, never ticking more than the guest may still upload. */
export const togglePick = <T>(picked: T[], key: T, max: number) =>
  picked.includes(key) ? picked.filter((k) => k !== key) : picked.length < max ? [...picked, key] : picked;
