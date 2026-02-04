/**
 * Sourcify Contract Verification
 * Free, decentralized contract verification (no API key required)
 */

import type { ChainId, ContractVerification } from '../../types/contracts.js';

const SOURCIFY_API = 'https://sourcify.dev/server';

// Chain ID mapping
const CHAIN_IDS: Record<ChainId, number> = {
  ethereum: 1,
  arbitrum: 42161,
  optimism: 10,
  polygon: 137,
  base: 8453,
  bsc: 56,
  avalanche: 43114,
  fantom: 250,
  gnosis: 100,
};

interface SourcifyCheckResponse {
  address: string;
  chainIds: Array<{
    chainId: string;
    status: 'perfect' | 'partial' | null;
  }>;
}

interface SourcifyFilesResponse {
  status: string;
  files: Array<{
    name: string;
    path: string;
    content: string;
  }>;
}

/**
 * Check if contract is verified on Sourcify
 */
export async function checkSourcifyVerification(
  address: string,
  chain: ChainId
): Promise<{ verified: boolean; matchType: 'perfect' | 'partial' | 'none' }> {
  const chainId = CHAIN_IDS[chain];
  
  try {
    const response = await fetch(
      `${SOURCIFY_API}/check-all-by-addresses?addresses=${address}&chainIds=${chainId}`
    );
    
    if (!response.ok) {
      return { verified: false, matchType: 'none' };
    }
    
    const data = await response.json() as SourcifyCheckResponse[];
    
    if (!data[0]?.chainIds?.[0]) {
      return { verified: false, matchType: 'none' };
    }
    
    const status = data[0].chainIds[0].status;
    
    return {
      verified: status === 'perfect' || status === 'partial',
      matchType: status || 'none',
    };
  } catch (error) {
    console.error(`Sourcify check error for ${address}:`, error);
    return { verified: false, matchType: 'none' };
  }
}

/**
 * Fetch contract metadata from Sourcify
 */
export async function fetchSourcifyMetadata(
  address: string,
  chain: ChainId,
  matchType: 'full_match' | 'partial_match' = 'full_match'
): Promise<{ metadata: any; abi: any[] | null } | null> {
  const chainId = CHAIN_IDS[chain];
  
  try {
    const response = await fetch(
      `${SOURCIFY_API}/repository/contracts/${matchType}/${chainId}/${address}/metadata.json`
    );
    
    if (!response.ok) {
      // Try partial match if full match fails
      if (matchType === 'full_match') {
        return fetchSourcifyMetadata(address, chain, 'partial_match');
      }
      return null;
    }
    
    const metadata = await response.json();
    const abi = metadata?.output?.abi || null;
    
    return { metadata, abi };
  } catch (error) {
    console.error(`Sourcify metadata error for ${address}:`, error);
    return null;
  }
}

/**
 * Fetch contract verification from Sourcify (full check)
 */
export async function fetchContractFromSourcify(
  address: string,
  chain: ChainId
): Promise<ContractVerification> {
  // First check if verified
  const check = await checkSourcifyVerification(address, chain);
  
  if (!check.verified) {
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
  
  // Fetch metadata (contains ABI)
  const matchType = check.matchType === 'perfect' ? 'full_match' : 'partial_match';
  const result = await fetchSourcifyMetadata(address, chain, matchType);
  
  if (!result) {
    return {
      address,
      chain,
      isVerified: true,
      verificationSource: 'sourcify',
      name: null,
      compiler: null,
      optimizationUsed: false,
      runs: null,
      sourceCode: null,
      abi: null,
      verifiedAt: null,
    };
  }
  
  // Extract metadata
  const compiler = result.metadata?.compiler?.version || null;
  const optimizationUsed = result.metadata?.settings?.optimizer?.enabled || false;
  const runs = result.metadata?.settings?.optimizer?.runs || null;
  
  // Get contract name from metadata
  const compilationTarget = result.metadata?.settings?.compilationTarget;
  let name: string | null = null;
  if (compilationTarget) {
    const values = Object.values(compilationTarget);
    name = values[0] as string || null;
  }
  
  // Source code not fetched in this version (would need separate call)
  const sourceCode: string | null = null;
  
  return {
    address,
    chain,
    isVerified: true,
    verificationSource: 'sourcify',
    name,
    compiler,
    optimizationUsed,
    runs,
    sourceCode,
    abi: result.abi,
    verifiedAt: null,
  };
}
