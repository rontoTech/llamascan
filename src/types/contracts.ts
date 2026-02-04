/**
 * Contract Analysis Types
 * Types for smart contract verification and security analysis
 */

// ============================================
// Chain Configuration
// ============================================

export type ChainId = 
  | 'ethereum'
  | 'arbitrum'
  | 'optimism'
  | 'polygon'
  | 'base'
  | 'bsc'
  | 'avalanche'
  | 'fantom'
  | 'gnosis';

export interface ChainConfig {
  id: ChainId;
  name: string;
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  explorerApiUrl: string;
  explorerApiKey?: string;
}

// ============================================
// Contract Verification
// ============================================

export interface ContractVerification {
  address: string;
  chain: ChainId;
  
  // Verification status
  isVerified: boolean;
  verificationSource: 'etherscan' | 'sourcify' | 'both' | 'none';
  
  // Contract info
  name: string | null;
  compiler: string | null;
  optimizationUsed: boolean;
  runs: number | null;
  
  // Source code
  sourceCode: string | null;
  abi: any[] | null;
  
  // Verification timestamps
  verifiedAt: string | null;
}

export interface BytecodeMatch {
  matches: boolean;
  deployedBytecode: string;
  compiledBytecode: string | null;
  matchPercentage: number;
  differences: string[];
}

// ============================================
// Proxy Detection
// ============================================

export type ProxyType = 
  | 'none'
  | 'eip1967-transparent'   // TransparentUpgradeableProxy
  | 'eip1967-uups'          // UUPSUpgradeable
  | 'eip1167-clone'         // Minimal proxy (clone)
  | 'eip2535-diamond'       // Diamond proxy
  | 'beacon'                // Beacon proxy
  | 'custom'                // Unknown proxy pattern
  | 'unknown';

export interface ProxyInfo {
  isProxy: boolean;
  proxyType: ProxyType;
  implementationAddress: string | null;
  adminAddress: string | null;
  beaconAddress: string | null;  // For beacon proxies
  
  // Risk assessment
  canUpgrade: boolean;
  upgradeFunction: string | null;
}

// ============================================
// Dangerous Functions
// ============================================

export type DangerLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface DangerousFunction {
  // Function details
  name: string;
  signature: string;
  selector: string;  // 4-byte selector
  
  // Risk assessment
  dangerLevel: DangerLevel;
  category: DangerCategory;
  description: string;
  
  // Modifiers
  hasOnlyOwner: boolean;
  hasOnlyRole: boolean;
  role: string | null;
  
  // Mitigations
  hasTimelock: boolean;
  hasMultisig: boolean;
}

export type DangerCategory = 
  | 'fund_drain'         // Can withdraw/drain funds
  | 'fund_freeze'        // Can pause/freeze/blacklist
  | 'supply_control'     // Can mint/burn tokens
  | 'upgrade'            // Can upgrade contract logic
  | 'parameter_change'   // Can change fees/oracles/etc
  | 'ownership'          // Can transfer/renounce ownership
  | 'other';

// ============================================
// Owner Analysis
// ============================================

export type OwnerType = 
  | 'eoa'                // Externally owned account
  | 'multisig'           // Gnosis Safe or similar
  | 'timelock'           // Timelock controller
  | 'dao'                // DAO governance
  | 'renounced'          // Ownership renounced (0x0)
  | 'contract'           // Unknown contract
  | 'unknown';

export interface OwnerInfo {
  address: string;
  type: OwnerType;
  
  // Multisig details (if applicable)
  multisigInfo?: {
    type: 'gnosis-safe' | 'other';
    threshold: number;
    owners: string[];
    nonce: number;
  };
  
  // Timelock details (if applicable)
  timelockInfo?: {
    minDelay: number;      // in seconds
    proposers: string[];
    executors: string[];
  };
  
  // Risk assessment
  centralizationRisk: DangerLevel;
  canActUnilaterally: boolean;
}

// ============================================
// Privilege Analysis Result
// ============================================

export interface PrivilegeAnalysis {
  // Contract basics
  address: string;
  chain: ChainId;
  name: string | null;
  
  // Proxy analysis
  proxy: ProxyInfo;
  
  // Owner analysis
  owner: OwnerInfo | null;
  
  // Dangerous functions found
  dangerousFunctions: DangerousFunction[];
  
  // Summary counts
  counts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  
  // Overall privilege score (0-100, higher = safer)
  privilegeScore: number;
  
  // Risk flags
  flags: PrivilegeFlag[];
}

export interface PrivilegeFlag {
  code: string;
  level: DangerLevel;
  message: string;
  details?: string;
}

// ============================================
// Multi-chain Contract Set
// ============================================

export interface ProtocolContracts {
  protocol: string;
  
  // Contracts by chain
  contracts: Array<{
    chain: ChainId;
    address: string;
    name: string;
    type: 'core' | 'token' | 'governance' | 'peripheral' | 'unknown';
    verification: ContractVerification;
    privileges: PrivilegeAnalysis;
  }>;
  
  // Aggregated stats
  summary: {
    totalContracts: number;
    verifiedContracts: number;
    verificationRate: number;
    proxyContracts: number;
    criticalIssues: number;
    highIssues: number;
  };
}
