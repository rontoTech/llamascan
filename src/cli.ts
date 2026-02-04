#!/usr/bin/env node
/**
 * LlamaScan CLI
 * Trust scoring system for DeFi protocols
 */

import { Command } from 'commander';
import { config } from 'dotenv';
import { fetchGitHubMetrics, checkRateLimit, parseGitHubIdentifier } from './fetchers/github.js';
import { fetchProtocol, searchProtocol, getProtocolStats } from './fetchers/defillama.js';
import { calculateTrustScore, generateScoreSummary } from './scoring/trustScore.js';
import type { LlamaScanReport } from './types/index.js';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
config();

const VERSION = '0.2.0';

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
  .option('--json', 'Output as JSON')
  .option('--github-only', 'Treat input as GitHub org (skip DefiLlama lookup)')
  .action(async (protocol: string, options: { output?: string; token?: string; json?: boolean; githubOnly?: boolean }) => {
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
        meta: {
          scannedAt: new Date().toISOString(),
          version: VERSION,
          scanDurationMs: scanDuration,
          errors: [],
        },
      };
      
      // Output
      if (options.json) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(generateScoreSummary(trustScore));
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
