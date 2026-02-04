/**
 * DefiLlama API Fetcher
 * Fetches protocol data from DefiLlama's public API
 */

const DEFILLAMA_API_BASE = 'https://api.llama.fi';

// ============================================
// Types
// ============================================

export interface DefiLlamaProtocol {
  id: string;
  name: string;
  symbol: string;
  url: string;
  description: string;
  logo: string;
  
  // Social / Code
  github: string[] | null;
  twitter: string | null;
  
  // Token / Contract addresses
  address: string | null;          // Primary token address (usually on mainnet)
  chainAddresses: Record<string, string> | null; // Token addresses per chain
  
  // Chains
  chains: string[];
  
  // TVL
  tvl: number | null;
  
  // Category
  category: string;
  
  // Audit info
  audits: string | null;
  audit_links: string[] | null;
  
  // Other
  oracles: string[] | null;
  forkedFrom: string[] | null;
  listedAt: number | null;
  
  // Warning flags
  rugged?: boolean;
  deadUrl?: boolean;
}

export interface DefiLlamaProtocolList {
  protocols: Array<{
    id: string;
    name: string;
    symbol: string;
    slug: string;
    tvl: number;
    chains: string[];
    github: string[] | null;
  }>;
}

// ============================================
// Fetch Functions
// ============================================

/**
 * Fetch a single protocol by slug/name
 */
export async function fetchProtocol(slug: string): Promise<DefiLlamaProtocol | null> {
  try {
    const response = await fetch(`${DEFILLAMA_API_BASE}/protocol/${slug}`);
    
    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`DefiLlama API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Extract chain-specific addresses if available
    let chainAddresses: Record<string, string> | null = null;
    if (data.address && typeof data.address === 'string' && data.address.includes(':')) {
      // Format: "ethereum:0x123...,arbitrum:0x456..."
      chainAddresses = {};
      data.address.split(',').forEach((part: string) => {
        const [chain, addr] = part.split(':');
        if (chain && addr) chainAddresses![chain.trim()] = addr.trim();
      });
    }
    
    return {
      id: data.id || slug,
      name: data.name,
      symbol: data.symbol || '',
      url: data.url || '',
      description: data.description || '',
      logo: data.logo || '',
      github: data.github || null,
      twitter: data.twitter || null,
      address: data.address || null,
      chainAddresses,
      chains: data.chains || [],
      tvl: data.tvl || null,
      category: data.category || '',
      audits: data.audits || null,
      audit_links: data.audit_links || null,
      oracles: data.oracles || null,
      forkedFrom: data.forkedFrom || null,
      listedAt: data.listedAt || null,
      rugged: data.rugged || false,
      deadUrl: data.deadUrl || false,
    };
  } catch (error) {
    console.error(`Error fetching protocol ${slug}:`, error);
    return null;
  }
}

/**
 * Fetch all protocols (lightweight list)
 */
export async function fetchAllProtocols(): Promise<DefiLlamaProtocolList['protocols']> {
  try {
    const response = await fetch(`${DEFILLAMA_API_BASE}/protocols`);
    
    if (!response.ok) {
      throw new Error(`DefiLlama API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return data.map((p: any) => ({
      id: p.id,
      name: p.name,
      symbol: p.symbol || '',
      slug: p.slug,
      tvl: p.tvl || 0,
      chains: p.chains || [],
      github: p.github || null,
    }));
  } catch (error) {
    console.error('Error fetching protocols list:', error);
    return [];
  }
}

/**
 * Search for a protocol by name (fuzzy match)
 */
export async function searchProtocol(query: string): Promise<DefiLlamaProtocolList['protocols']> {
  const allProtocols = await fetchAllProtocols();
  const queryLower = query.toLowerCase();
  
  return allProtocols.filter(p => 
    p.name.toLowerCase().includes(queryLower) ||
    p.symbol.toLowerCase().includes(queryLower) ||
    p.slug?.toLowerCase().includes(queryLower)
  );
}

/**
 * Get protocols that have GitHub links
 */
export async function fetchProtocolsWithGitHub(): Promise<DefiLlamaProtocolList['protocols']> {
  const allProtocols = await fetchAllProtocols();
  return allProtocols.filter(p => p.github && p.github.length > 0);
}

/**
 * Get protocol count statistics
 */
export async function getProtocolStats(): Promise<{
  total: number;
  withGitHub: number;
  withoutGitHub: number;
  percentWithGitHub: number;
}> {
  const allProtocols = await fetchAllProtocols();
  const withGitHub = allProtocols.filter(p => p.github && p.github.length > 0);
  
  return {
    total: allProtocols.length,
    withGitHub: withGitHub.length,
    withoutGitHub: allProtocols.length - withGitHub.length,
    percentWithGitHub: Math.round((withGitHub.length / allProtocols.length) * 100),
  };
}
