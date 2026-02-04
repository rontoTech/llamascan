/**
 * Unit Tests: Privilege Analysis
 * Tests dangerous function detection and proxy analysis
 */

import { describe, it, expect } from 'vitest';
import { 
  checkFunctionDanger, 
  findDangerousFunctionsInABI 
} from '../../src/data/dangerousFunctions.js';
import { 
  isMinimalProxy, 
  hasProxyFunctionsInABI,
  getProxyRiskLevel 
} from '../../src/data/proxyPatterns.js';
import {
  analyzeProxy,
  analyzeDangerousFunctions,
  calculatePrivilegeScore,
} from '../../src/analyzers/privileges/index.js';
import {
  MOCK_SAFE_ABI,
  MOCK_DANGEROUS_ABI,
  MOCK_PROXY_ABI,
  MOCK_DIAMOND_ABI,
  MOCK_MINIMAL_PROXY_BYTECODE,
} from '../mocks/contracts.js';

describe('Dangerous Function Detection', () => {
  
  describe('Individual Function Checks', () => {
    it('should detect pause() as CRITICAL', () => {
      const result = checkFunctionDanger('pause');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('CRITICAL');
      expect(result?.category).toBe('fund_freeze');
    });
    
    it('should detect blacklist() as CRITICAL', () => {
      const result = checkFunctionDanger('blacklist');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('CRITICAL');
      expect(result?.category).toBe('fund_freeze');
    });
    
    it('should detect withdraw() as CRITICAL', () => {
      const result = checkFunctionDanger('withdraw');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('CRITICAL');
      expect(result?.category).toBe('fund_drain');
    });
    
    it('should detect emergencyWithdraw() as CRITICAL', () => {
      const result = checkFunctionDanger('emergencyWithdraw');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('CRITICAL');
    });
    
    it('should detect upgradeTo() as HIGH', () => {
      const result = checkFunctionDanger('upgradeTo');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('HIGH');
      expect(result?.category).toBe('upgrade');
    });
    
    it('should detect mint() as HIGH', () => {
      const result = checkFunctionDanger('mint');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('HIGH');
      expect(result?.category).toBe('supply_control');
    });
    
    it('should detect setFee() as MEDIUM', () => {
      const result = checkFunctionDanger('setFee');
      expect(result).not.toBeNull();
      expect(result?.dangerLevel).toBe('MEDIUM');
      expect(result?.category).toBe('parameter_change');
    });
    
    it('should NOT flag safe functions', () => {
      expect(checkFunctionDanger('balanceOf')).toBeNull();
      expect(checkFunctionDanger('transfer')).toBeNull();
      expect(checkFunctionDanger('approve')).toBeNull();
      expect(checkFunctionDanger('totalSupply')).toBeNull();
    });
  });
  
  describe('ABI Analysis', () => {
    it('should find no dangerous functions in safe ABI', () => {
      const results = findDangerousFunctionsInABI(MOCK_SAFE_ABI);
      expect(results).toHaveLength(0);
    });
    
    it('should find all dangerous functions in dangerous ABI', () => {
      const results = findDangerousFunctionsInABI(MOCK_DANGEROUS_ABI);
      
      // Should find: withdraw, emergencyWithdraw, pause, blacklist, mint, setFee, transferOwnership
      expect(results.length).toBeGreaterThanOrEqual(7);
      
      const functionNames = results.map(r => r.name);
      expect(functionNames).toContain('withdraw');
      expect(functionNames).toContain('pause');
      expect(functionNames).toContain('blacklist');
      expect(functionNames).toContain('mint');
      expect(functionNames).toContain('setFee');
    });
  });
});

describe('Proxy Detection', () => {
  
  describe('Minimal Proxy (EIP-1167)', () => {
    it('should detect minimal proxy bytecode', () => {
      const result = isMinimalProxy(MOCK_MINIMAL_PROXY_BYTECODE);
      
      expect(result.isProxy).toBe(true);
      expect(result.implementation).toBe('0x1234567890123456789012345678901234567890');
    });
    
    it('should not detect regular bytecode as proxy', () => {
      const regularBytecode = '0x6080604052348015600f57600080fd5b50';
      const result = isMinimalProxy(regularBytecode);
      
      expect(result.isProxy).toBe(false);
    });
  });
  
  describe('ABI-based Proxy Detection', () => {
    it('should detect UUPS proxy from ABI', () => {
      const result = hasProxyFunctionsInABI(MOCK_PROXY_ABI);
      
      expect(result.hasProxyFunctions).toBe(true);
      expect(result.functions).toContain('upgradeTo');
      expect(result.likelyType).toBe('eip1967-uups');
    });
    
    it('should detect Diamond proxy from ABI', () => {
      const result = hasProxyFunctionsInABI(MOCK_DIAMOND_ABI);
      
      expect(result.hasProxyFunctions).toBe(true);
      expect(result.functions).toContain('diamondCut');
      expect(result.likelyType).toBe('eip2535-diamond');
    });
    
    it('should not detect proxy in safe ABI', () => {
      const result = hasProxyFunctionsInABI(MOCK_SAFE_ABI);
      
      expect(result.hasProxyFunctions).toBe(false);
      expect(result.likelyType).toBe('none');
    });
  });
  
  describe('Proxy Risk Levels', () => {
    it('should rate non-proxy as NONE risk', () => {
      const result = getProxyRiskLevel('none');
      expect(result.riskLevel).toBe('NONE');
    });
    
    it('should rate minimal proxy as LOW risk', () => {
      const result = getProxyRiskLevel('eip1167-clone');
      expect(result.riskLevel).toBe('LOW');
    });
    
    it('should rate UUPS as HIGH risk', () => {
      const result = getProxyRiskLevel('eip1967-uups');
      expect(result.riskLevel).toBe('HIGH');
    });
    
    it('should rate Diamond as HIGH risk', () => {
      const result = getProxyRiskLevel('eip2535-diamond');
      expect(result.riskLevel).toBe('HIGH');
    });
    
    it('should rate unknown proxy as CRITICAL risk', () => {
      const result = getProxyRiskLevel('unknown');
      expect(result.riskLevel).toBe('CRITICAL');
    });
  });
});

describe('Privilege Score Calculation', () => {
  
  it('should give high score to safe contract', () => {
    const proxy = analyzeProxy(MOCK_SAFE_ABI);
    const dangerous = analyzeDangerousFunctions(MOCK_SAFE_ABI);
    const score = calculatePrivilegeScore(proxy, null, dangerous);
    
    expect(score).toBeGreaterThanOrEqual(80);
  });
  
  it('should give low score to dangerous contract', () => {
    const proxy = analyzeProxy(MOCK_DANGEROUS_ABI);
    const dangerous = analyzeDangerousFunctions(MOCK_DANGEROUS_ABI);
    const score = calculatePrivilegeScore(proxy, null, dangerous);
    
    expect(score).toBeLessThan(50);
  });
  
  it('should penalize upgradeable proxy', () => {
    const proxy = analyzeProxy(MOCK_PROXY_ABI);
    const dangerous = analyzeDangerousFunctions(MOCK_PROXY_ABI);
    const score = calculatePrivilegeScore(proxy, null, dangerous);
    
    // Proxy penalty should reduce score
    expect(score).toBeLessThan(70);
  });
});
