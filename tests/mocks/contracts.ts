/**
 * Mock Contract ABIs for testing
 * Various patterns of safe and dangerous contracts
 */

// ============================================
// Mock: Safe Contract (No dangerous functions)
// ============================================

export const MOCK_SAFE_ABI = [
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'transfer',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'approve',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'totalSupply',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
];

// ============================================
// Mock: Dangerous Contract (Admin can drain)
// ============================================

export const MOCK_DANGEROUS_ABI = [
  // Normal functions
  {
    type: 'function',
    name: 'deposit',
    inputs: [{ name: 'amount', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  
  // 🔴 CRITICAL: Can drain funds
  {
    type: 'function',
    name: 'withdraw',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'emergencyWithdraw',
    inputs: [],
    outputs: [],
  },
  
  // 🔴 CRITICAL: Can freeze funds
  {
    type: 'function',
    name: 'pause',
    inputs: [],
    outputs: [],
  },
  {
    type: 'function',
    name: 'blacklist',
    inputs: [{ name: 'user', type: 'address' }],
    outputs: [],
  },
  
  // 🟠 HIGH: Can mint
  {
    type: 'function',
    name: 'mint',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [],
  },
  
  // 🟡 MEDIUM: Can change fees
  {
    type: 'function',
    name: 'setFee',
    inputs: [{ name: 'newFee', type: 'uint256' }],
    outputs: [],
  },
  
  // Ownership
  {
    type: 'function',
    name: 'owner',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'transferOwnership',
    inputs: [{ name: 'newOwner', type: 'address' }],
    outputs: [],
  },
];

// ============================================
// Mock: Upgradeable Proxy Contract
// ============================================

export const MOCK_PROXY_ABI = [
  // Standard proxy functions (UUPS)
  {
    type: 'function',
    name: 'upgradeTo',
    inputs: [{ name: 'newImplementation', type: 'address' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'upgradeToAndCall',
    inputs: [
      { name: 'newImplementation', type: 'address' },
      { name: 'data', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'implementation',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  
  // Admin
  {
    type: 'function',
    name: 'admin',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'changeAdmin',
    inputs: [{ name: 'newAdmin', type: 'address' }],
    outputs: [],
  },
];

// ============================================
// Mock: Diamond Proxy Contract
// ============================================

export const MOCK_DIAMOND_ABI = [
  {
    type: 'function',
    name: 'diamondCut',
    inputs: [
      {
        name: '_diamondCut',
        type: 'tuple[]',
        components: [
          { name: 'facetAddress', type: 'address' },
          { name: 'action', type: 'uint8' },
          { name: 'functionSelectors', type: 'bytes4[]' },
        ],
      },
      { name: '_init', type: 'address' },
      { name: '_calldata', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'facets',
    inputs: [],
    outputs: [
      {
        name: '',
        type: 'tuple[]',
        components: [
          { name: 'facetAddress', type: 'address' },
          { name: 'functionSelectors', type: 'bytes4[]' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'facetAddresses',
    inputs: [],
    outputs: [{ name: '', type: 'address[]' }],
  },
];

// ============================================
// Mock: Minimal Proxy Bytecode (EIP-1167)
// ============================================

// Points to implementation at 0x1234567890123456789012345678901234567890
export const MOCK_MINIMAL_PROXY_BYTECODE = 
  '0x363d3d373d3d3d363d731234567890123456789012345678901234567890' +
  '5af43d82803e903d91602b57fd5bf3';

// ============================================
// Mock: Contract with Renounced Ownership
// ============================================

export const MOCK_RENOUNCED_ABI = [
  {
    type: 'function',
    name: 'owner',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  // Note: No transferOwnership - immutable owner
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
];

// Return value for owner() when renounced
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
export const DEAD_ADDRESS = '0x000000000000000000000000000000000000dEaD';
