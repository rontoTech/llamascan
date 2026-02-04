/**
 * Integration Tests: GitHub API
 * These tests hit the real GitHub API - use sparingly!
 * 
 * Run with: npm run test:integration
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { 
  fetchGitHubMetrics, 
  checkRateLimit,
  parseGitHubIdentifier 
} from '../../src/fetchers/github.js';

// Skip integration tests by default (run with specific flag)
const SKIP_INTEGRATION = process.env.RUN_INTEGRATION !== 'true';

describe.skipIf(SKIP_INTEGRATION)('GitHub API Integration', () => {
  
  beforeAll(async () => {
    // Check rate limit before running tests
    const rateLimit = await checkRateLimit();
    console.log(`GitHub Rate Limit: ${rateLimit.remaining}/${rateLimit.limit}`);
    
    if (rateLimit.remaining < 10) {
      throw new Error('Insufficient GitHub API rate limit for tests');
    }
  });
  
  describe('parseGitHubIdentifier', () => {
    it('should parse org name', () => {
      const result = parseGitHubIdentifier('aave');
      expect(result.owner).toBe('aave');
      expect(result.repo).toBeUndefined();
    });
    
    it('should parse owner/repo format', () => {
      const result = parseGitHubIdentifier('uniswap/v3-core');
      expect(result.owner).toBe('uniswap');
      expect(result.repo).toBe('v3-core');
    });
    
    it('should parse full GitHub URL', () => {
      const result = parseGitHubIdentifier('https://github.com/compound-finance/compound-protocol');
      expect(result.owner).toBe('compound-finance');
      expect(result.repo).toBe('compound-protocol');
    });
    
    it('should handle trailing slashes', () => {
      const result = parseGitHubIdentifier('https://github.com/makerdao/');
      expect(result.owner).toBe('makerdao');
    });
  });
  
  describe('Real API Calls', () => {
    
    it('should fetch Aave metrics', async () => {
      const metrics = await fetchGitHubMetrics('aave');
      
      expect(metrics.repos.length).toBeGreaterThan(0);
      expect(metrics.aggregated.totalStars).toBeGreaterThan(1000);
      expect(metrics.aggregated.primaryLanguage).toBe('Solidity');
    }, 30000);
    
    it('should fetch specific repo metrics', async () => {
      const metrics = await fetchGitHubMetrics('uniswap/v3-core');
      
      expect(metrics.repos.length).toBe(1);
      expect(metrics.repos[0].name).toBe('v3-core');
      expect(metrics.repos[0].stars).toBeGreaterThan(3000);
    }, 30000);
    
    it('should handle non-existent org gracefully', async () => {
      await expect(
        fetchGitHubMetrics('this-org-definitely-does-not-exist-12345')
      ).rejects.toThrow();
    }, 30000);
  });
});

// These tests run without API calls
describe('GitHub URL Parsing (No API)', () => {
  
  it('should parse various URL formats', () => {
    const testCases = [
      { input: 'aave', expected: { owner: 'aave' } },
      { input: 'Uniswap', expected: { owner: 'Uniswap' } },
      { input: 'compound-finance', expected: { owner: 'compound-finance' } },
      { input: 'aave/aave-v3-core', expected: { owner: 'aave', repo: 'aave-v3-core' } },
      { input: 'https://github.com/aave', expected: { owner: 'aave' } },
      { input: 'https://github.com/aave/aave-v3-core', expected: { owner: 'aave', repo: 'aave-v3-core' } },
      { input: 'https://github.com/aave/aave-v3-core.git', expected: { owner: 'aave', repo: 'aave-v3-core' } },
    ];
    
    for (const { input, expected } of testCases) {
      const result = parseGitHubIdentifier(input);
      expect(result.owner).toBe(expected.owner);
      if (expected.repo) {
        expect(result.repo).toBe(expected.repo);
      }
    }
  });
});
