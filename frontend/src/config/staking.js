// Staking JOOB (StandardStaking audite SpyWolf, owner = Safe JoobEscrow).
// La page /staking s'ouvre d'elle-meme quand le Safe a appele notifyRewardAmount
// (periodFinish > 0) : aucune date codee en dur.
// Pas d'APR ni de rendement affiche tant que l'utilisateur ne l'a pas decide.

export const STAKING = {
  token: '0x4bf3D2a4d88109bBb6340f3f1B88bD0Aa17c10E2',
  symbol: 'JOOB',
  decimals: 18,
};

// Deux paliers, meme code audite (StandardStaking), seul le delai de retrait change.
// Un pool sans adresse reste masque : renseigner l'adresse une fois le contrat 30 jours deploye
// et sa propriete transferee au Safe.
export const STAKING_POOLS = [
  { id: 'flex', label: 'Flexible', address: '0x7949528182876027b1F4B2e43E3a46eb2dADD32b' },
  { id: 'locked', label: 'Locked', address: '0x5C7c715754537c109E57b396A2Db0f449CD6dc9c' },
];

export const STAKING_ABI = [
  'function totalStaked() view returns (uint256)',
  'function totalPendingWithdrawals() view returns (uint256)',
  'function periodFinish() view returns (uint256)',
  'function rewardsDuration() view returns (uint256)',
  'function withdrawCooldown() view returns (uint256)',
  'function getRewardForDuration() view returns (uint256)',
  'function paused() view returns (bool)',
  'function balanceOf(address) view returns (uint256)',
  'function earned(address) view returns (uint256)',
  'function pendingWithdrawal(address) view returns (uint256)',
  'function withdrawReadyAt(address) view returns (uint256)',
  'function deposit(uint256 amount)',
  'function requestWithdraw(uint256 amount)',
  'function completeWithdraw()',
  'function claim()',
];

export const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];
