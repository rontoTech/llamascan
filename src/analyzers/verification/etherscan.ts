/**
 * Etherscan Contract Verification Analyzer
 * Checks if contracts are verified on Etherscan and compatible explorers
 */

import type { ChainId, ContractVerification } from '../../types/contracts.js';

// ============================================
// Chain Configuration
// ============================================

interface ExplorerConfig {
  apiUrl: string;
  apiKeyEnvVar: string;
  name: string;
}

const EXPLORER_CONFIGS: Record<ChainId, ExplorerConfig> = {
  ethereum: {
    apiUrl: 'https://api.etherscan.io/api',
    apiKeyEnvVar: 'ETHERSCAN_API_KEY',
    name: 'Etherscan',
  },
  arbitrum: {
    apiUrl: 'https://api.arbiscan.io/api',
    apiKeyEnvVar: 'ARBISCAN_API_KEY',
    name: 'Arbiscan',
  },
  optimism: {
    apiUrl: 'https://api-optimistic.etherscan.io/api',
    apiKeyEnvVar: 'OPTIMISM_API_KEY',
    name: 'Optimism Etherscan',
  },
  polygon: {
    apiUrl: 'https://api.polygonscan.com/api',
    apiKeyEnvVar: 'POLYGONSCAN_API_KEY',
    name: 'Polygonscan',
  },
  base: {
    apiUrl: 'https://api.basescan.org/api',
    apiKeyEnvVar: 'BASESCAN_API_KEY',
    name: 'Basescan',
  },
  bsc: {
    apiUrl: 'https://api.bscscan.com/api',
    apiKeyEnvVar: 'BSCSCAN_API_KEY',
    name: 'BscScan',
  },
  avalanche: {
    apiUrl: 'https://api.snowtrace.io/api',
    apiKeyEnvVar: 'SNOWTRACE_API_KEY',
    name: 'Snowtrace',
  },
  fantom: {
    apiUrl: 'https://api.ftmscan.com/api',
    apiKeyEnvVar: 'FTMSCAN_API_KEY',
    name: 'FTMScan',
  },
  gnosis: {
    apiUrl: 'https://api.gnosisscan.io/api',
    apiKeyEnvVar: 'GNOSISSCAN_API_KEY',
    name: 'Gnosisscan',
  },
};

// ============================================
// API Response Types
// ============================================

interface EtherscanSourceCodeResponse {
  status: string;
  message: string;
  result: Array<{
    SourceCode: string;
    ABI: string;
    ContractName: string;
    CompilerVersion: string;
    OptimizationUsed: string;
    Runs: string;
    ConstructorArguments: string;
    EVMVersion: string;
    Library: string;
    LicenseType: string;
    Proxy: string;
    Implementation: string;
    SwarmSource: string;
  }>;
}

interface EtherscanContractCreationResponse {
  status: string;
  message: string;
  result: Array<{
    contractAddress: string;
    contractCreator: string;
    txHash: string;
  }>;
}

// ============================================
// Fetch Functions
// ============================================

/**
 * Get API key for a chain
 */
function getApiKey(chain: ChainId): string | undefined {
  const config = EXPLORER_CONFIGS[chain];
  return process.env[config.apiKeyEnvVar];
}

/**
 * Fetch contract source code and verification status from Etherscan
 */
export async function fetchContractVerification(
  address: string,
  chain: ChainId
): Promise<ContractVerification> {
  const config = EXPLORER_CONFIGS[chain];
  const apiKey = getApiKey(chain);
  
  const params = new URLSearchParams({
    module: 'contract',
    action: 'getsourcecode',
    address: address,
    ...(apiKey && { apikey: apiKey }),
  });
  
  try {
    const response = await fetch(`${config.apiUrl}?${params}`);
    const data = await response.json() as EtherscanSourceCodeResponse;
    
    if (data.status !== '1' || !data.result?.[0]) {
      return {
        address,
        chain,
        isVerified: false,
        verificationSource: 'none',
        name: null,
        compiler: null,
        optimizationUsed: false,
        runs: null,
        sourceCode: null,
        abi: null,
        verifiedAt: null,
      };
    }
    
    const result = data.result[0];
    const isVerified = result.SourceCode !== '';
    
    let abi: any[] | null = null;
    if (result.ABI && result.ABI !== 'Contract source code not verified') {
      try {
        abi = JSON.parse(result.ABI);
      } catch {
        abi = null;
      }
    }
    
    return {
      address,
      chain,
      isVerified,
      verificationSource: isVerified ? 'etherscan' : 'none',
      name: result.ContractName || null,
      compiler: result.CompilerVersion || null,
      optimizationUsed: result.OptimizationUsed === '1',
      runs: result.Runs ? parseInt(result.Runs, 10) : null,
      sourceCode: result.SourceCode || null,
      abi,
      verifiedAt: null, // Etherscan doesn't provide this directly
    };
  } catch (error) {
    console.error(`Error fetching verification for ${address} on ${chain}:`, error);
    return {
      address,
      chain,
      isVerified: false,
      verificationSource: 'none',
      name: null,
      compiler: null,
      optimizationUsed: false,
      runs: null,
      sourceCode: null,
      abi: null,
      verifiedAt: null,
    };
  }
}

/**
 * Fetch contract creation transaction
 */
export async function fetchContractCreation(
  address: string,
  chain: ChainId
): Promise<{ creator: string; txHash: string; timestamp?: number } | null> {
  const config = EXPLORER_CONFIGS[chain];
  const apiKey = getApiKey(chain);
  
  const params = new URLSearchParams({
    module: 'contract',
    action: 'getcontractcreation',
    contractaddresses: address,
    ...(apiKey && { apikey: apiKey }),
  });
  
  try {
    const response = await fetch(`${config.apiUrl}?${params}`);
    const data = await response.json() as EtherscanContractCreationResponse;
    
    if (data.status !== '1' || !data.result?.[0]) {
      return null;
    }
    
    const result = data.result[0];
    return {
      creator: result.contractCreator,
      txHash: result.txHash,
    };
  } catch (error) {
    console.error(`Error fetching contract creation for ${address}:`, error);
    return null;
  }
}

/**
 * Fetch contract ABI only (lighter call)
 */
export async function fetchContractABI(
  address: string,
  chain: ChainId
): Promise<any[] | null> {
  const config = EXPLORER_CONFIGS[chain];
  const apiKey = getApiKey(chain);
  
  const params = new URLSearchParams({
    module: 'contract',
    action: 'getabi',
    address: address,
    ...(apiKey && { apikey: apiKey }),
  });
  
  try {
    const response = await fetch(`${config.apiUrl}?${params}`);
    const data = await response.json() as { status: string; result: string };
    
    if (data.status !== '1') {
      return null;
    }
    
    return JSON.parse(data.result);
  } catch (error) {
    console.error(`Error fetching ABI for ${address}:`, error);
    return null;
  }
}

/**
 * Check multiple contracts at once
 */
export async function batchCheckVerification(
  contracts: Array<{ address: string; chain: ChainId }>,
  delayMs: number = 250 // Rate limit protection
): Promise<Map<string, ContractVerification>> {
  const results = new Map<string, ContractVerification>();
  
  for (const { address, chain } of contracts) {
    const key = `${chain}:${address}`;
    const verification = await fetchContractVerification(address, chain);
    results.set(key, verification);
    
    // Respect rate limits
    if (delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  
  return results;
}

/**
 * Get explorer URL for a contract
 */
export function getExplorerUrl(address: string, chain: ChainId): string {
  const explorerUrls: Record<ChainId, string> = {
    ethereum: 'https://etherscan.io',
    arbitrum: 'https://arbiscan.io',
    optimism: 'https://optimistic.etherscan.io',
    polygon: 'https://polygonscan.com',
    base: 'https://basescan.org',
    bsc: 'https://bscscan.com',
    avalanche: 'https://snowtrace.io',
    fantom: 'https://ftmscan.com',
    gnosis: 'https://gnosisscan.io',
  };
  
  return `${explorerUrls[chain]}/address/${address}`;
}
