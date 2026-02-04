#!/usr/bin/env node
/**
 * LlamaScan CLI
 * Trust scoring system for DeFi protocols
 */

import { Command } from 'commander';
import { config } from 'dotenv';
import { fetchGitHubMetrics, checkRateLimit, parseGitHubIdentifier } from './fetchers/github.js';
import { fetchProtocol, searchProtocol, getProtocolStats } from './fetchers/defillama.js';
import { fetchContractVerification, getExplorerUrl } from './analyzers/verification/etherscan.js';
import { fetchContractFromSourcify, checkSourcifyVerification } from './analyzers/verification/sourcify.js';
import { analyzeContractPrivileges, analyzeDangerousFunctions, analyzeProxy } from './analyzers/privileges/index.js';
import { calculateTrustScore, generateScoreSummary } from './scoring/trustScore.js';
import type { LlamaScanReport } from './types/index.js';
import type { ChainId, ContractVerification, PrivilegeAnalysis } from './types/contracts.js';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
config();

const VERSION = '0.3.0';

const program = new Command();

program
  .name('llamascan')
  .description('Trust scoring system for DeFi protocols')
  .version(VERSION);

/**
 * Scan a protocol from DefiLlama
 */
program
  .command('scan <protocol>')
  .description('Scan a protocol from DefiLlama (looks up GitHub automatically)')
  .option('-o, --output <file>', 'Output file path (JSON)')
  .option('-t, --token <token>', 'GitHub API token (or set GITHUB_TOKEN env var)')
  .option('-c, --contracts <addresses>', 'Comma-separated contract addresses to analyze')
  .option('--chain <chain>', 'Chain for contract analysis (default: ethereum)', 'ethereum')
  .option('--json', 'Output as JSON')
  .option('--github-only', 'Treat input as GitHub org (skip DefiLlama lookup)')
  .option('--skip-contracts', 'Skip contract analysis')
  .action(async (protocol: string, options: { 
    output?: string; 
    token?: string; 
    json?: boolean; 
    githubOnly?: boolean;
    contracts?: string;
    chain?: string;
    skipContracts?: boolean;
  }) => {
    const token = options.token || process.env.GITHUB_TOKEN;
    
    console.log(`\n🦙 LlamaScan v${VERSION}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
    
    let githubOrgs: string[] = [];
    let protocolName = protocol;
    let protocolData: any = null;
    
    // Try to look up protocol in DefiLlama first (unless --github-only)
    if (!options.githubOnly) {
      console.log(`🔍 Looking up "${protocol}" on DefiLlama...`);
      protocolData = await fetchProtocol(protocol);
      
      if (protocolData) {
        protocolName = protocolData.name;
        
        if (protocolData.github && protocolData.github.length > 0) {
          githubOrgs = protocolData.github;
          console.log(`   Found: ${protocolData.name}`);
          console.log(`   GitHub: ${githubOrgs.join(', ')}`);
          if (protocolData.twitter) console.log(`   Twitter: @${protocolData.twitter}`);
          if (protocolData.tvl && !isNaN(protocolData.tvl)) {
            const tvlDisplay = protocolData.tvl >= 1e9 
              ? `$${(protocolData.tvl / 1e9).toFixed(2)}B`
              : `$${(protocolData.tvl / 1e6).toFixed(2)}M`;
            console.log(`   TVL: ${tvlDisplay}`);
          }
          console.log('');
        } else {
          console.log(`   ⚠️  Protocol "${protocolData.name}" has no GitHub link on DefiLlama`);
          console.log(`   Cannot perform trust analysis without GitHub.\n`);
          process.exit(1);
        }
      } else {
        // Not found in DefiLlama, try as GitHub org
        console.log(`   Not found on DefiLlama, treating as GitHub org...\n`);
        githubOrgs = [protocol];
      }
    } else {
      githubOrgs = [protocol];
    }
    
    const { owner, repo } = parseGitHubIdentifier(githubOrgs[0]);
    console.log(`📊 Scanning GitHub: ${githubOrgs.join(', ')}\n`);
    
    const startTime = Date.now();
    const chain = (options.chain || 'ethereum') as ChainId;
    const errors: string[] = [];
    
    try {
      // Fetch GitHub metrics for first org (TODO: merge multiple orgs)
      console.log('📊 Fetching GitHub metrics...');
      const githubMetrics = await fetchGitHubMetrics(githubOrgs[0], { token });
      
      console.log(`   Found ${githubMetrics.repos.length} repositories`);
      console.log(`   Total stars: ${githubMetrics.aggregated.totalStars}`);
      console.log(`   Contributors: ${githubMetrics.contributors?.totalContributors ?? 'N/A'}\n`);
      
      // Calculate trust score
      console.log('🔍 Calculating trust score...\n');
      const trustScore = calculateTrustScore(githubMetrics);
      
      // Contract analysis
      let contractAnalysis: Array<{
        address: string;
        chain: ChainId;
        verification: ContractVerification;
        privileges: PrivilegeAnalysis | null;
      }> = [];
      
      // Determine which contracts to analyze
      let contractsToAnalyze: string[] = [];
      
      if (options.contracts) {
        // User provided contracts manually
        contractsToAnalyze = options.contracts.split(',').map(c => c.trim());
      } else if (!options.skipContracts && protocolData?.address) {
        // Use token address from DefiLlama
        const addr = protocolData.address;
        // Handle formats like "ethereum:0x123" or just "0x123"
        if (addr.includes(':')) {
          const parts = addr.split(':');
          if (parts[1]) contractsToAnalyze.push(parts[1]);
        } else if (addr.startsWith('0x')) {
          contractsToAnalyze.push(addr);
        }
      }
      
      if (contractsToAnalyze.length > 0 && !options.skipContracts) {
        console.log(`🔐 Analyzing ${contractsToAnalyze.length} contract(s) on ${chain}...\n`);
        
        for (const address of contractsToAnalyze) {
          console.log(`   ${address.slice(0, 10)}...${address.slice(-8)}`);
          
          try {
            // Fetch verification status (Sourcify first, then Etherscan if API key available)
            let verification = await fetchContractFromSourcify(address, chain);
            if (!verification.isVerified && process.env.ETHERSCAN_API_KEY) {
              verification = await fetchContractVerification(address, chain);
            }
            
            const sourceLabel = verification.verificationSource === 'sourcify' ? ' (Sourcify)' : 
                               verification.verificationSource === 'etherscan' ? ' (Etherscan)' : '';
            console.log(`   ├─ Verified: ${verification.isVerified ? '✅ Yes' + sourceLabel : '❌ No'}`);
            if (verification.name) {
              console.log(`   ├─ Name: ${verification.name}`);
            }
            
            let privileges: PrivilegeAnalysis | null = null;
            
            if (verification.isVerified && verification.abi) {
              // Analyze privileges
              privileges = await analyzeContractPrivileges(
                address, 
                chain, 
                verification.abi
              );
              
              console.log(`   ├─ Proxy: ${privileges.proxy.isProxy ? `⚠️ Yes (${privileges.proxy.proxyType})` : '✅ No'}`);
              console.log(`   ├─ Dangerous functions: ${privileges.dangerousFunctions.length}`);
              if (privileges.counts.critical > 0) {
                console.log(`   │  └─ 🔴 ${privileges.counts.critical} critical`);
              }
              if (privileges.counts.high > 0) {
                console.log(`   │  └─ 🟠 ${privileges.counts.high} high risk`);
              }
              console.log(`   └─ Privilege Score: ${privileges.privilegeScore}/100`);
            } else if (!verification.isVerified) {
              console.log(`   └─ ⚠️ Cannot analyze unverified contract`);
            }
            
            contractAnalysis.push({
              address,
              chain,
              verification,
              privileges,
            });
            
            console.log('');
          } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Unknown error';
            console.log(`   └─ ❌ Error: ${errorMsg}\n`);
            errors.push(`Contract ${address}: ${errorMsg}`);
          }
        }
      }
      
      const scanDuration = Date.now() - startTime;
      
      // Build report
      const report: LlamaScanReport = {
        protocol: {
          id: protocolData?.id || githubOrgs[0],
          name: protocolName,
          defillamaSlug: protocolData ? protocol : undefined,
        },
        github: githubMetrics,
        trustScore,
        contracts: contractAnalysis.length > 0 ? contractAnalysis : undefined,
        meta: {
          scannedAt: new Date().toISOString(),
          version: VERSION,
          scanDurationMs: scanDuration,
          errors,
        },
      };
      
      // Output
      if (options.json) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(generateScoreSummary(trustScore));
        
        // Contract summary
        if (contractAnalysis.length > 0) {
          console.log('\n📜 Contract Analysis:');
          for (const c of contractAnalysis) {
            const shortAddr = `${c.address.slice(0, 6)}...${c.address.slice(-4)}`;
            const verified = c.verification.isVerified ? '✅' : '❌';
            const privScore = c.privileges ? `${c.privileges.privilegeScore}/100` : 'N/A';
            console.log(`   ${shortAddr} ${verified} Priv:${privScore}`);
            
            // Show critical issues
            if (c.privileges?.flags) {
              const criticalFlags = c.privileges.flags.filter(f => f.level === 'CRITICAL' || f.level === 'HIGH');
              for (const flag of criticalFlags.slice(0, 3)) {
                const icon = flag.level === 'CRITICAL' ? '🔴' : '🟠';
                console.log(`      ${icon} ${flag.message}`);
              }
            }
          }
        }
        
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`\nScan completed in ${scanDuration}ms`);
      }
      
      // Save to file if requested
      if (options.output) {
        const outputPath = path.resolve(options.output);
        fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
        console.log(`\n📁 Report saved to: ${outputPath}`);
      }
      
    } catch (error) {
      console.error(`\n❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

/**
 * Verify a contract directly
 */
program
  .command('verify <address>')
  .description('Check contract verification and analyze privileges')
  .option('--chain <chain>', 'Chain to check (default: ethereum)', 'ethereum')
  .option('--json', 'Output as JSON')
  .action(async (address: string, options: { chain?: string; json?: boolean }) => {
    const chain = (options.chain || 'ethereum') as ChainId;
    
    console.log(`\n🦙 LlamaScan v${VERSION}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
    console.log(`🔐 Analyzing contract on ${chain}:`);
    console.log(`   ${address}\n`);
    
    try {
      // Fetch verification status
      console.log('📋 Fetching verification status...');
      // Use Sourcify (free, no API key) as primary
      let verification = await fetchContractFromSourcify(address, chain);
      
      // If not on Sourcify and we have Etherscan API key, try Etherscan
      if (!verification.isVerified && process.env.ETHERSCAN_API_KEY) {
        console.log('   Checking Etherscan...');
        verification = await fetchContractVerification(address, chain);
      }
      
      console.log(`   Verified: ${verification.isVerified ? '✅ Yes' : '❌ No'}`);
      if (verification.name) console.log(`   Name: ${verification.name}`);
      if (verification.compiler) console.log(`   Compiler: ${verification.compiler}`);
      console.log(`   Explorer: ${getExplorerUrl(address, chain)}\n`);
      
      if (!verification.isVerified) {
        console.log('⚠️  Contract is not verified. Cannot perform privilege analysis.');
        console.log('   Unverified contracts are HIGH RISK.\n');
        
        if (options.json) {
          console.log(JSON.stringify({ address, chain, verification, privileges: null }, null, 2));
        }
        return;
      }
      
      if (!verification.abi || !Array.isArray(verification.abi) || verification.abi.length === 0) {
        console.log('⚠️  Contract is verified but ABI not available.');
        console.log('   Cannot perform detailed privilege analysis.\n');
        
        if (options.json) {
          console.log(JSON.stringify({ address, chain, verification, privileges: null }, null, 2));
        }
        return;
      }
      
      // Analyze privileges
      console.log('🔍 Analyzing privileges...\n');
      const privileges = await analyzeContractPrivileges(
        address,
        chain,
        verification.abi
      );
      
      // Output results
      if (options.json) {
        console.log(JSON.stringify({ address, chain, verification, privileges }, null, 2));
      } else {
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('PRIVILEGE ANALYSIS RESULTS');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        
        // Proxy status
        console.log(`📦 Proxy Status: ${privileges.proxy.isProxy ? '⚠️ YES' : '✅ NO'}`);
        if (privileges.proxy.isProxy) {
          console.log(`   Type: ${privileges.proxy.proxyType}`);
          console.log(`   Can Upgrade: ${privileges.proxy.canUpgrade ? '⚠️ Yes' : 'No'}`);
          if (privileges.proxy.upgradeFunction) {
            console.log(`   Upgrade Function: ${privileges.proxy.upgradeFunction}()`);
          }
        }
        console.log('');
        
        // Dangerous functions
        console.log(`⚠️  Dangerous Functions Found: ${privileges.dangerousFunctions.length}`);
        if (privileges.dangerousFunctions.length > 0) {
          const grouped = {
            critical: privileges.dangerousFunctions.filter(f => f.dangerLevel === 'CRITICAL'),
            high: privileges.dangerousFunctions.filter(f => f.dangerLevel === 'HIGH'),
            medium: privileges.dangerousFunctions.filter(f => f.dangerLevel === 'MEDIUM'),
            low: privileges.dangerousFunctions.filter(f => f.dangerLevel === 'LOW'),
          };
          
          if (grouped.critical.length > 0) {
            console.log(`\n   🔴 CRITICAL (${grouped.critical.length}):`);
            grouped.critical.forEach(f => console.log(`      - ${f.name}(): ${f.description}`));
          }
          if (grouped.high.length > 0) {
            console.log(`\n   🟠 HIGH (${grouped.high.length}):`);
            grouped.high.forEach(f => console.log(`      - ${f.name}(): ${f.description}`));
          }
          if (grouped.medium.length > 0) {
            console.log(`\n   🟡 MEDIUM (${grouped.medium.length}):`);
            grouped.medium.forEach(f => console.log(`      - ${f.name}(): ${f.description}`));
          }
          if (grouped.low.length > 0) {
            console.log(`\n   🔵 LOW (${grouped.low.length}):`);
            grouped.low.forEach(f => console.log(`      - ${f.name}()`));
          }
        }
        console.log('');
        
        // Risk flags
        if (privileges.flags.length > 0) {
          console.log('🚩 Risk Flags:');
          privileges.flags.forEach(f => {
            const icon = f.level === 'CRITICAL' ? '🔴' : f.level === 'HIGH' ? '🟠' : '🟡';
            console.log(`   ${icon} ${f.message}`);
            if (f.details) console.log(`      ${f.details}`);
          });
          console.log('');
        }
        
        // Final score
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`Privilege Score: ${privileges.privilegeScore}/100`);
        
        const riskLevel = privileges.privilegeScore >= 80 ? '✅ LOW RISK' :
                          privileges.privilegeScore >= 60 ? '🟡 MEDIUM RISK' :
                          privileges.privilegeScore >= 40 ? '🟠 HIGH RISK' :
                          '🔴 CRITICAL RISK';
        console.log(`Risk Assessment: ${riskLevel}`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      }
      
    } catch (error) {
      console.error(`\n❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

/**
 * Check GitHub API rate limit
 */
program
  .command('rate-limit')
  .description('Check GitHub API rate limit status')
  .option('-t, --token <token>', 'GitHub API token (or set GITHUB_TOKEN env var)')
  .action(async (options: { token?: string }) => {
    const token = options.token || process.env.GITHUB_TOKEN;
    
    try {
      const rateLimit = await checkRateLimit({ token });
      
      console.log('\n📊 GitHub API Rate Limit Status');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`Limit:     ${rateLimit.limit} requests/hour`);
      console.log(`Remaining: ${rateLimit.remaining}`);
      console.log(`Resets at: ${rateLimit.resetAt.toLocaleString()}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      
      if (!token) {
        console.log('💡 Tip: Set GITHUB_TOKEN env var for 5000 req/hr (vs 60)');
      }
    } catch (error) {
      console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      process.exit(1);
    }
  });

/**
 * Scan multiple protocols from DefiLlama
 */
program
  .command('scan-defillama')
  .description('Scan protocols from DefiLlama (requires protocols data)')
  .option('-l, --limit <number>', 'Limit number of protocols to scan', '10')
  .option('-o, --output <dir>', 'Output directory for reports', './data/reports')
  .option('-t, --token <token>', 'GitHub API token (or set GITHUB_TOKEN env var)')
  .action(async (options: { limit: string; output: string; token?: string }) => {
    const token = options.token || process.env.GITHUB_TOKEN;
    const limit = parseInt(options.limit, 10);
    
    console.log(`\n🦙 LlamaScan - DefiLlama Protocol Scanner`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
    
    // For now, use a sample list. In production, would fetch from DefiLlama API
    const sampleProtocols = [
      { id: 'aave', name: 'Aave', github: ['aave'] },
      { id: 'uniswap', name: 'Uniswap', github: ['Uniswap'] },
      { id: 'compound', name: 'Compound', github: ['compound-finance'] },
      { id: 'makerdao', name: 'MakerDAO', github: ['makerdao'] },
      { id: 'curve', name: 'Curve', github: ['curvefi'] },
      { id: 'lido', name: 'Lido', github: ['lidofinance'] },
      { id: 'sushiswap', name: 'SushiSwap', github: ['sushiswap'] },
      { id: 'yearn', name: 'Yearn', github: ['yearn'] },
      { id: 'balancer', name: 'Balancer', github: ['balancer'] },
      { id: 'synthetix', name: 'Synthetix', github: ['Synthetixio'] },
    ];
    
    const protocols = sampleProtocols.slice(0, limit);
    
    console.log(`Scanning ${protocols.length} protocols...\n`);
    
    // Ensure output directory exists
    const outputDir = path.resolve(options.output);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    const results: Array<{ name: string; score: number; grade: string }> = [];
    
    for (const protocol of protocols) {
      try {
        process.stdout.write(`  ${protocol.name}... `);
        
        const githubMetrics = await fetchGitHubMetrics(protocol.github[0], { token });
        const trustScore = calculateTrustScore(githubMetrics);
        
        const report: LlamaScanReport = {
          protocol: {
            id: protocol.id,
            name: protocol.name,
            defillamaSlug: protocol.id,
          },
          github: githubMetrics,
          trustScore,
          meta: {
            scannedAt: new Date().toISOString(),
            version: VERSION,
            scanDurationMs: 0,
            errors: [],
          },
        };
        
        // Save report
        const reportPath = path.join(outputDir, `${protocol.id}.json`);
        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
        
        results.push({
          name: protocol.name,
          score: trustScore.overall,
          grade: trustScore.grade,
        });
        
        console.log(`${trustScore.overall}/100 (${trustScore.grade})`);
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));
        
      } catch (error) {
        console.log(`❌ Error: ${error instanceof Error ? error.message : 'Unknown'}`);
        results.push({ name: protocol.name, score: 0, grade: 'N/A' });
      }
    }
    
    // Summary
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Summary:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    results.sort((a, b) => b.score - a.score);
    for (const r of results) {
      const bar = '█'.repeat(Math.floor(r.score / 5));
      console.log(`  ${r.name.padEnd(15)} ${r.score.toString().padStart(3)}/100 ${r.grade} ${bar}`);
    }
    
    console.log(`\n📁 Reports saved to: ${outputDir}`);
  });

// Parse and execute
program.parse();
