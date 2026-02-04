/**
 * Dangerous Function Signatures Database
 * Functions that indicate centralization or security risks
 */

import type { DangerLevel, DangerCategory } from '../types/contracts.js';

export interface DangerousFunctionPattern {
  // Pattern matching
  namePatterns: RegExp[];      // Function name patterns
  selectorPatterns?: string[]; // 4-byte selectors
  
  // Risk classification
  dangerLevel: DangerLevel;
  category: DangerCategory;
  description: string;
  
  // Mitigations that reduce risk
  mitigatedBy: string[];
}

/**
 * Database of dangerous function patterns
 * Organized by risk category
 */
export const DANGEROUS_FUNCTIONS: DangerousFunctionPattern[] = [
  // ============================================
  // 🔴 CRITICAL - Fund Drain
  // ============================================
  {
    namePatterns: [
      /^withdraw$/i,
      /^withdrawAll$/i,
      /^emergencyWithdraw$/i,
      /^drain$/i,
      /^rescue$/i,
      /^sweep$/i,
      /^recoverERC20$/i,
      /^recoverETH$/i,
      /^transferToken$/i,
    ],
    dangerLevel: 'CRITICAL',
    category: 'fund_drain',
    description: 'Admin can withdraw/drain funds from the contract',
    mitigatedBy: ['timelock', 'multisig', 'dao_governance'],
  },
  
  // ============================================
  // 🔴 CRITICAL - Fund Freeze
  // ============================================
  {
    namePatterns: [
      /^pause$/i,
      /^unpause$/i,
      /^freeze$/i,
      /^unfreeze$/i,
      /^blacklist$/i,
      /^blacklistAddress$/i,
      /^addToBlacklist$/i,
      /^removeFromBlacklist$/i,
      /^ban$/i,
      /^block$/i,
    ],
    dangerLevel: 'CRITICAL',
    category: 'fund_freeze',
    description: 'Admin can freeze funds or blacklist addresses',
    mitigatedBy: ['timelock', 'multisig', 'dao_governance'],
  },
  
  // ============================================
  // 🟠 HIGH - Contract Upgrade
  // ============================================
  {
    namePatterns: [
      /^upgradeTo$/i,
      /^upgradeToAndCall$/i,
      /^setImplementation$/i,
      /^_setImplementation$/i,
      /^updateCode$/i,
      /^diamondCut$/i,
      /^setBeacon$/i,
    ],
    dangerLevel: 'HIGH',
    category: 'upgrade',
    description: 'Contract logic can be changed via upgrade',
    mitigatedBy: ['timelock_48h+', 'multisig_3_of_5+', 'dao_vote'],
  },
  
  // ============================================
  // 🟠 HIGH - Supply Control
  // ============================================
  {
    namePatterns: [
      /^mint$/i,
      /^mintTo$/i,
      /^_mint$/i,
      /^burn$/i,
      /^burnFrom$/i,
      /^_burn$/i,
      /^inflationMint$/i,
    ],
    dangerLevel: 'HIGH',
    category: 'supply_control',
    description: 'Admin can mint new tokens or burn existing tokens',
    mitigatedBy: ['capped_supply', 'timelock', 'dao_governance'],
  },
  
  // ============================================
  // 🟡 MEDIUM - Parameter Changes
  // ============================================
  {
    namePatterns: [
      /^setFee$/i,
      /^updateFee$/i,
      /^setFees$/i,
      /^setTradingFee$/i,
      /^setWithdrawalFee$/i,
      /^setPerformanceFee$/i,
      /^setManagementFee$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'parameter_change',
    description: 'Admin can change fee parameters',
    mitigatedBy: ['fee_cap', 'timelock', 'dao_governance'],
  },
  {
    namePatterns: [
      /^setOracle$/i,
      /^updateOracle$/i,
      /^setPriceFeed$/i,
      /^setChainlinkFeed$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'parameter_change',
    description: 'Admin can change price oracle, potentially manipulating prices',
    mitigatedBy: ['oracle_validation', 'timelock', 'multisig'],
  },
  {
    namePatterns: [
      /^setTreasury$/i,
      /^updateTreasury$/i,
      /^setCollector$/i,
      /^setFeeRecipient$/i,
      /^setRewardDistributor$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'parameter_change',
    description: 'Admin can change where fees/rewards are sent',
    mitigatedBy: ['timelock', 'multisig'],
  },
  {
    namePatterns: [
      /^setRouter$/i,
      /^setSwapRouter$/i,
      /^setExchange$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'parameter_change',
    description: 'Admin can change swap router, potentially routing to malicious contract',
    mitigatedBy: ['whitelist', 'timelock'],
  },
  
  // ============================================
  // 🟡 MEDIUM - Ownership
  // ============================================
  {
    namePatterns: [
      /^transferOwnership$/i,
      /^setOwner$/i,
      /^changeOwner$/i,
      /^nominateNewOwner$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'ownership',
    description: 'Ownership can be transferred to another address',
    mitigatedBy: ['two_step_transfer', 'timelock'],
  },
  {
    namePatterns: [
      /^renounceOwnership$/i,
    ],
    dangerLevel: 'LOW',
    category: 'ownership',
    description: 'Ownership can be renounced (usually positive)',
    mitigatedBy: [],
  },
  
  // ============================================
  // 🟡 MEDIUM - Access Control
  // ============================================
  {
    namePatterns: [
      /^grantRole$/i,
      /^revokeRole$/i,
      /^setAdmin$/i,
      /^addAdmin$/i,
      /^removeAdmin$/i,
      /^setMinter$/i,
      /^addMinter$/i,
      /^setOperator$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'ownership',
    description: 'Admin can grant/revoke privileged roles',
    mitigatedBy: ['role_admin_separation', 'timelock'],
  },
  
  // ============================================
  // 🟡 MEDIUM - Emergency Functions
  // ============================================
  {
    namePatterns: [
      /^emergencyPause$/i,
      /^emergencyStop$/i,
      /^kill$/i,
      /^shutdown$/i,
    ],
    dangerLevel: 'MEDIUM',
    category: 'fund_freeze',
    description: 'Contract has emergency shutdown capability',
    mitigatedBy: ['timelock', 'multisig', 'limited_duration'],
  },
  
  // ============================================
  // 🟢 LOW - Configuration
  // ============================================
  {
    namePatterns: [
      /^setSlippage$/i,
      /^setMaxSlippage$/i,
      /^setMinAmount$/i,
      /^setMaxAmount$/i,
      /^setLimit$/i,
    ],
    dangerLevel: 'LOW',
    category: 'parameter_change',
    description: 'Admin can change operational parameters',
    mitigatedBy: ['reasonable_bounds'],
  },
  {
    namePatterns: [
      /^setWhitelist$/i,
      /^addToWhitelist$/i,
      /^removeFromWhitelist$/i,
      /^setAllowlist$/i,
    ],
    dangerLevel: 'LOW',
    category: 'parameter_change',
    description: 'Admin can modify whitelist',
    mitigatedBy: ['timelock'],
  },
];

/**
 * Check if a function name matches any dangerous pattern
 */
export function checkFunctionDanger(functionName: string): DangerousFunctionPattern | null {
  for (const pattern of DANGEROUS_FUNCTIONS) {
    for (const regex of pattern.namePatterns) {
      if (regex.test(functionName)) {
        return pattern;
      }
    }
  }
  return null;
}

/**
 * Get all dangerous functions from an ABI
 */
export function findDangerousFunctionsInABI(abi: any[]): Array<{
  name: string;
  pattern: DangerousFunctionPattern;
}> {
  const results: Array<{ name: string; pattern: DangerousFunctionPattern }> = [];
  
  for (const item of abi) {
    if (item.type !== 'function') continue;
    
    const pattern = checkFunctionDanger(item.name);
    if (pattern) {
      results.push({ name: item.name, pattern });
    }
  }
  
  return results;
}

/**
 * Common modifiers that indicate access control
 */
export const ACCESS_MODIFIERS = [
  'onlyOwner',
  'onlyAdmin',
  'onlyRole',
  'onlyMinter',
  'onlyOperator',
  'onlyGovernance',
  'onlyGuardian',
  'onlyKeeper',
  'onlyManager',
  'auth',
  'requiresAuth',
];

/**
 * Patterns that indicate timelock protection
 */
export const TIMELOCK_PATTERNS = [
  /timelock/i,
  /TimelockController/i,
  /delay/i,
  /queueTransaction/i,
  /executeTransaction/i,
  /eta/i,  // "estimated time of arrival" for execution
];

/**
 * Patterns that indicate multisig
 */
export const MULTISIG_PATTERNS = [
  /gnosis/i,
  /safe/i,
  /multisig/i,
  /multiSig/i,
  /threshold/i,
  /confirmTransaction/i,
  /submitTransaction/i,
];
