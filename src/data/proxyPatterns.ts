/**
 * Proxy Pattern Detection
 * Detect various proxy implementations in smart contracts
 */

import type { ProxyType } from '../types/contracts.js';

// ============================================
// EIP-1967 Storage Slots
// ============================================

/**
 * EIP-1967 standardized storage slots
 * https://eips.ethereum.org/EIPS/eip-1967
 */
export const EIP1967_SLOTS = {
  // bytes32(uint256(keccak256('eip1967.proxy.implementation')) - 1)
  IMPLEMENTATION: '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',
  
  // bytes32(uint256(keccak256('eip1967.proxy.beacon')) - 1)
  BEACON: '0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50',
  
  // bytes32(uint256(keccak256('eip1967.proxy.admin')) - 1)
  ADMIN: '0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103',
};

// ============================================
// Bytecode Patterns
// ============================================

/**
 * EIP-1167 Minimal Proxy (Clone) bytecode prefix
 * https://eips.ethereum.org/EIPS/eip-1167
 */
export const EIP1167_PREFIX = '0x363d3d373d3d3d363d73';
export const EIP1167_SUFFIX = '5af43d82803e903d91602b57fd5bf3';

/**
 * Common proxy bytecode patterns
 */
export const PROXY_BYTECODE_PATTERNS: Array<{
  name: string;
  type: ProxyType;
  pattern: RegExp;
  description: string;
}> = [
  {
    name: 'EIP-1167 Minimal Proxy',
    type: 'eip1167-clone',
    pattern: /^0x363d3d373d3d3d363d73[a-fA-F0-9]{40}5af43d82803e903d91602b57fd5bf3$/,
    description: 'Minimal proxy that delegates all calls to implementation',
  },
  {
    name: 'OpenZeppelin Transparent Proxy',
    type: 'eip1967-transparent',
    // Contains delegatecall pattern
    pattern: /delegatecall/i,
    description: 'OpenZeppelin TransparentUpgradeableProxy',
  },
];

// ============================================
// Function Selectors for Proxy Detection
// ============================================

/**
 * Function selectors that indicate proxy contracts
 */
export const PROXY_FUNCTION_SELECTORS = {
  // EIP-1967 UUPS
  'upgradeTo(address)': '0x3659cfe6',
  'upgradeToAndCall(address,bytes)': '0x4f1ef286',
  
  // TransparentUpgradeableProxy
  'admin()': '0xf851a440',
  'implementation()': '0x5c60da1b',
  'changeAdmin(address)': '0x8f283970',
  
  // Beacon Proxy
  'beacon()': '0x59659e90',
  'setBeacon(address,bytes)': '0x6fbc15e9',
  
  // Diamond (EIP-2535)
  'diamondCut((address,uint8,bytes4[])[],address,bytes)': '0x1f931c1c',
  'facets()': '0x7a0ed627',
  'facetFunctionSelectors(address)': '0xadfca15e',
  'facetAddresses()': '0x52ef6b2c',
  'facetAddress(bytes4)': '0xcdffacc6',
};

/**
 * Common proxy admin function names
 */
export const PROXY_ADMIN_FUNCTIONS = [
  'upgradeTo',
  'upgradeToAndCall',
  'setImplementation',
  'changeAdmin',
  'diamondCut',
  'setBeacon',
  'updateCode',
];

// ============================================
// Proxy Detection Logic
// ============================================

export interface ProxyDetectionResult {
  isProxy: boolean;
  proxyType: ProxyType;
  confidence: 'high' | 'medium' | 'low';
  evidence: string[];
  implementationSlot?: string;
  adminSlot?: string;
}

/**
 * Check if bytecode matches EIP-1167 minimal proxy pattern
 */
export function isMinimalProxy(bytecode: string): { isProxy: boolean; implementation?: string } {
  const normalized = bytecode.toLowerCase();
  
  // EIP-1167 pattern: 0x363d3d373d3d3d363d73 + 20-byte address + 5af43d82803e903d91602b57fd5bf3
  if (normalized.startsWith('0x363d3d373d3d3d363d73') && 
      normalized.includes('5af43d82803e903d91602b57fd5bf3')) {
    const implementation = '0x' + normalized.slice(22, 62);
    return { isProxy: true, implementation };
  }
  
  return { isProxy: false };
}

/**
 * Check if ABI contains proxy upgrade functions
 */
export function hasProxyFunctionsInABI(abi: any[]): {
  hasProxyFunctions: boolean;
  functions: string[];
  likelyType: ProxyType;
} {
  const proxyFunctions: string[] = [];
  
  for (const item of abi) {
    if (item.type !== 'function') continue;
    
    if (PROXY_ADMIN_FUNCTIONS.includes(item.name)) {
      proxyFunctions.push(item.name);
    }
  }
  
  // Determine likely proxy type
  let likelyType: ProxyType = 'none';
  
  if (proxyFunctions.includes('diamondCut')) {
    likelyType = 'eip2535-diamond';
  } else if (proxyFunctions.includes('upgradeTo') || proxyFunctions.includes('upgradeToAndCall')) {
    // Could be UUPS or Transparent
    likelyType = 'eip1967-uups';
  } else if (proxyFunctions.includes('setBeacon')) {
    likelyType = 'beacon';
  } else if (proxyFunctions.includes('setImplementation')) {
    likelyType = 'custom';
  }
  
  return {
    hasProxyFunctions: proxyFunctions.length > 0,
    functions: proxyFunctions,
    likelyType,
  };
}

/**
 * Get risk level for proxy type
 */
export function getProxyRiskLevel(proxyType: ProxyType): {
  riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
  description: string;
} {
  switch (proxyType) {
    case 'none':
      return {
        riskLevel: 'NONE',
        description: 'Contract is not upgradeable',
      };
    
    case 'eip1167-clone':
      return {
        riskLevel: 'LOW',
        description: 'Minimal proxy - implementation is fixed and cannot be changed',
      };
    
    case 'eip1967-transparent':
    case 'eip1967-uups':
      return {
        riskLevel: 'HIGH',
        description: 'Upgradeable proxy - contract logic can be changed by admin',
      };
    
    case 'eip2535-diamond':
      return {
        riskLevel: 'HIGH',
        description: 'Diamond proxy - individual functions can be added/removed/replaced',
      };
    
    case 'beacon':
      return {
        riskLevel: 'HIGH',
        description: 'Beacon proxy - all proxies pointing to beacon can be upgraded at once',
      };
    
    case 'custom':
    case 'unknown':
      return {
        riskLevel: 'CRITICAL',
        description: 'Unknown/custom proxy pattern - behavior unpredictable',
      };
  }
}
