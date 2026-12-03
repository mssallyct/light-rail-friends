const PIECES_PER_PUZZLE = 16;
const TITLES = ['輕鐵新星', '沿線探索員', '車型鑑賞家', '輕鐵收藏家', '輕鐵達人', '輕鐵傳奇'];
const RESERVED_PARTS = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isRewardKey(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*:[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)) return false;
  return value.split(':').every(part => !RESERVED_PARTS.has(part));
}

export function normalizeProgress(value) {
  const earnedKeys = [];
  const ledger = isRecord(value) ? Object.getOwnPropertyDescriptor(value, 'earnedKeys')?.value : null;
  if (!Array.isArray(ledger)) return {earnedKeys};

  const seen = new Set();
  for (const index of Object.keys(ledger)) {
    if (!/^(0|[1-9]\d*)$/.test(index)) continue;
    const key = Object.getOwnPropertyDescriptor(ledger, index)?.value;
    if (isRewardKey(key) && !seen.has(key)) {
      seen.add(key);
      earnedKeys.push(key);
    }
  }
  // Keep every awarded key: deleting old entries would allow rewards to be replayed.
  return {earnedKeys};
}

function membershipFor(totalPieces) {
  const completedPuzzles = Math.floor(totalPieces / PIECES_PER_PUZZLE);
  const level = completedPuzzles + 1;
  return {
    level,
    completedPuzzles,
    pieces: totalPieces % PIECES_PER_PUZZLE,
    totalPieces,
    title: TITLES[Math.min(level - 1, TITLES.length - 1)]
  };
}

export function getMembership(progress) {
  return membershipFor(normalizeProgress(progress).earnedKeys.length);
}

export function awardPiece(progress, rewardKey) {
  if (!isRecord(progress)) throw new TypeError('Invalid progress record');
  progress.earnedKeys = normalizeProgress(progress).earnedKeys;
  const previousLevel = membershipFor(progress.earnedKeys.length).level;
  const awarded = isRewardKey(rewardKey) && !progress.earnedKeys.includes(rewardKey);
  if (awarded) progress.earnedKeys.push(rewardKey);
  const membership = membershipFor(progress.earnedKeys.length);
  return {awarded, levelUp: membership.level > previousLevel, ...membership};
}
