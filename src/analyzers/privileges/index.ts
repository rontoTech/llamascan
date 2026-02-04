/**
 * Privilege Analyzer
 * Analyzes smart contracts for admin privileges and centralization risks
 */

import type {
  ChainId,
  PrivilegeAnalysis,
  DangerousFunction,
  ProxyInfo,
  OwnerInfo,
  OwnerType,
  PrivilegeFlag,
  DangerLevel,
} from '../../types/contracts.js';
import { 
  findDangerousFunctionsInABI, 
  checkFunctionDanger,
  DANGEROUS_FUNCTIONS 
} from '../../data/dangerousFunctions.js';
import {
  hasProxyFunctionsInABI,
  isMinimalProxy,
  getProxyRiskLevel,
  EIP1967_SLOTS,
} from '../../data/proxyPatterns.js';

// ============================================
// Owner Detection
// ============================================

/**
 * Common owner function names in ABIs
 */
const OWNER_FUNCTIONS = ['owner', 'getOwner', 'admin', 'getAdmin'];

/**
 * Gnosis Safe function selectors
 */
const GNOSIS_SAFE_SELECTORS = {
  getOwners: '0xa0e67e2b',
  getThreshold: '0xe75235b8',
  nonce: '0xaffed0e0',
};

/**
 * Check if an address is a Gnosis Safe multisig
 */
export async function checkIfMultisig(
  address: string,
  rpcUrl: string
): Promise<{ isMultisig: boolean; type?: string; threshold?: number; owners?: string[] }> {
  try {
    // Try to call getOwners() - Gnosis Safe specific
    const getOwnersCall = {
      to: address,
      data: GNOSIS_SAFE_SELECTORS.getOwners,
    };
    
    // This would need actual RPC call implementation
    // For now, return placeholder
    return { isMultisig: false };
  } catch {
    return { isMultisig: false };
  }
}

/**
 * Determine owner type from address and on-chain data
 */
export async function analyzeOwner(
  ownerAddress: string,
  chain: ChainId,
  rpcUrl?: string
): Promise<OwnerInfo> {
  // Check for renounced ownership
  if (ownerAddress === '0x0000000000000000000000000000000000000000') {
    return {
      address: ownerAddress,
      type: 'renounced',
      centralizationRisk: 'LOW',
      canActUnilaterally: false,
    };
  }
  
  // Check for dead address
  if (ownerAddress === '0x000000000000000000000000000000000000dEaD') {
    return {
      address: ownerAddress,
      type: 'renounced',
      centralizationRisk: 'LOW',
      canActUnilaterally: false,
    };
  }
  
  // TODO: Check if multisig (requires RPC call)
  // TODO: Check if timelock (requires RPC call)
  // TODO: Check if DAO (requires RPC call)
  
  // Default to EOA (worst case assumption)
  return {
    address: ownerAddress,
    type: 'eoa',
    centralizationRisk: 'HIGH',
    canActUnilaterally: true,
  };
}

// ============================================
// Proxy Detection
// ============================================

/**
 * Analyze contract for proxy patterns
 */
export function analyzeProxy(
  abi: any[],
  bytecode?: string
): ProxyInfo {
  // Check ABI for proxy functions
  const abiAnalysis = hasProxyFunctionsInABI(abi);
  
  // Check bytecode for minimal proxy
  let minimalProxyImpl: string | undefined;
  if (bytecode) {
    const minimalProxyCheck = isMinimalProxy(bytecode);
    if (minimalProxyCheck.isProxy) {
      return {
        isProxy: true,
        proxyType: 'eip1167-clone',
        implementationAddress: minimalProxyCheck.implementation || null,
        adminAddress: null,
        beaconAddress: null,
        canUpgrade: false, // Minimal proxies can't be upgraded
        upgradeFunction: null,
      };
    }
  }
  
  if (!abiAnalysis.hasProxyFunctions) {
    return {
      isProxy: false,
      proxyType: 'none',
      implementationAddress: null,
      adminAddress: null,
      beaconAddress: null,
      canUpgrade: false,
      upgradeFunction: null,
    };
  }
  
  return {
    isProxy: true,
    proxyType: abiAnalysis.likelyType,
    implementationAddress: null, // Would need storage read
    adminAddress: null,
    beaconAddress: null,
    canUpgrade: true,
    upgradeFunction: abiAnalysis.functions[0] || null,
  };
}

// ============================================
// Dangerous Function Analysis
// ============================================

/**
 * Analyze ABI for dangerous functions
 */
export function analyzeDangerousFunctions(abi: any[]): DangerousFunction[] {
  const dangerous: DangerousFunction[] = [];
  
  for (const item of abi) {
    if (item.type !== 'function') continue;
    
    const pattern = checkFunctionDanger(item.name);
    if (!pattern) continue;
    
    // Build function signature
    const inputs = item.inputs?.map((i: any) => i.type).join(',') || '';
    const signature = `${item.name}(${inputs})`;
    
    // Calculate selector (first 4 bytes of keccak256(signature))
    // Note: In production, use proper keccak256
    const selector = '0x' + Buffer.from(signature).toString('hex').slice(0, 8);
    
    dangerous.push({
      name: item.name,
      signature,
      selector,
      dangerLevel: pattern.dangerLevel,
      category: pattern.category,
      description: pattern.description,
      hasOnlyOwner: false, // Would need source code analysis
      hasOnlyRole: false,
      role: null,
      hasTimelock: false,
      hasMultisig: false,
    });
  }
  
  return dangerous;
}

// ============================================
// Privilege Score Calculation
// ============================================

/**
 * Calculate privilege score (0-100, higher = safer)
 */
export function calculatePrivilegeScore(
  proxy: ProxyInfo,
  owner: OwnerInfo | null,
  dangerousFunctions: DangerousFunction[]
): number {
  let score = 100;
  
  // Proxy penalties
  if (proxy.isProxy && proxy.canUpgrade) {
    score -= 25; // Upgradeable
    
    // Additional penalty if no timelock
    // (Would need timelock detection)
    score -= 10; // Assume no timelock for now
  }
  
  // Owner penalties
  if (owner) {
    switch (owner.type) {
      case 'eoa':
        score -= 20; // Single owner is risky
        break;
      case 'contract':
        score -= 10; // Unknown contract
        break;
      case 'multisig':
        score -= 5; // Multisig is better
        break;
      case 'timelock':
        score -= 3; // Timelock is good
        break;
      case 'dao':
        score -= 0; // DAO is best
        break;
      case 'renounced':
        score += 10; // Bonus for renounced
        break;
    }
  }
  
  // Dangerous function penalties
  for (const func of dangerousFunctions) {
    switch (func.dangerLevel) {
      case 'CRITICAL':
        score -= 15;
        break;
      case 'HIGH':
        score -= 10;
        break;
      case 'MEDIUM':
        score -= 5;
        break;
      case 'LOW':
        score -= 2;
        break;
    }
  }
  
  return Math.max(0, Math.min(100, score));
}

// ============================================
// Flag Generation
// ============================================

/**
 * Generate risk flags from analysis
 */
export function generatePrivilegeFlags(
  proxy: ProxyInfo,
  owner: OwnerInfo | null,
  dangerousFunctions: DangerousFunction[]
): PrivilegeFlag[] {
  const flags: PrivilegeFlag[] = [];
  
  // Proxy flags
  if (proxy.isProxy && proxy.canUpgrade) {
    flags.push({
      code: 'UPGRADEABLE_CONTRACT',
      level: 'HIGH',
      message: `Contract is upgradeable (${proxy.proxyType}). Logic can be changed by admin.`,
    });
  }
  
  // Owner flags
  if (owner) {
    if (owner.type === 'eoa') {
      flags.push({
        code: 'SINGLE_EOA_OWNER',
        level: 'HIGH',
        message: 'Contract is owned by a single wallet (EOA). Single point of failure.',
        details: `Owner: ${owner.address}`,
      });
    }
  }
  
  // Dangerous function flags
  const criticalFuncs = dangerousFunctions.filter(f => f.dangerLevel === 'CRITICAL');
  const highFuncs = dangerousFunctions.filter(f => f.dangerLevel === 'HIGH');
  
  if (criticalFuncs.length > 0) {
    for (const func of criticalFuncs) {
      flags.push({
        code: `CRITICAL_FUNCTION_${func.category.toUpperCase()}`,
        level: 'CRITICAL',
        message: func.description,
        details: `Function: ${func.name}()`,
      });
    }
  }
  
  if (highFuncs.length > 0) {
    for (const func of highFuncs) {
      flags.push({
        code: `HIGH_RISK_FUNCTION_${func.category.toUpperCase()}`,
        level: 'HIGH',
        message: func.description,
        details: `Function: ${func.name}()`,
      });
    }
  }
  
  return flags;
}

// ============================================
// Main Analysis Function
// ============================================

/**
 * Perform complete privilege analysis on a contract
 */
export async function analyzeContractPrivileges(
  address: string,
  chain: ChainId,
  abi: any[],
  bytecode?: string,
  rpcUrl?: string
): Promise<PrivilegeAnalysis> {
  // Analyze proxy
  const proxy = analyzeProxy(abi, bytecode);
  
  // Find dangerous functions
  const dangerousFunctions = analyzeDangerousFunctions(abi);
  
  // Try to find owner
  // In production, would call owner() on the contract
  let owner: OwnerInfo | null = null;
  
  // Calculate score
  const privilegeScore = calculatePrivilegeScore(proxy, owner, dangerousFunctions);
  
  // Generate flags
  const flags = generatePrivilegeFlags(proxy, owner, dangerousFunctions);
  
  // Count by severity
  const counts = {
    critical: dangerousFunctions.filter(f => f.dangerLevel === 'CRITICAL').length,
    high: dangerousFunctions.filter(f => f.dangerLevel === 'HIGH').length,
    medium: dangerousFunctions.filter(f => f.dangerLevel === 'MEDIUM').length,
    low: dangerousFunctions.filter(f => f.dangerLevel === 'LOW').length,
  };
  
  return {
    address,
    chain,
    name: null, // Would come from verification data
    proxy,
    owner,
    dangerousFunctions,
    counts,
    privilegeScore,
    flags,
  };
}
