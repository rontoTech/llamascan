# LlamaScan Architecture

## Vision

A comprehensive trust & security analysis system for DeFi protocols that answers:
**"Is this protocol safe to use?"**

---

## Analysis Layers

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            LLAMASCAN TRUST ENGINE                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    LAYER 1: SOURCE CODE ANALYSIS                     │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │   GitHub    │  │    Code     │  │  Dependency │  │   License   │ │   │
│  │  │  Activity   │  │   Quality   │  │   Audit     │  │   Check     │ │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  LAYER 2: CONTRACT VERIFICATION                      │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │  Etherscan  │  │   Sourcify  │  │  Bytecode   │  │  Multi-     │ │   │
│  │  │  Verified?  │  │  Verified?  │  │   Match     │  │  chain      │ │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                 LAYER 3: PRIVILEGE & ACCESS CONTROL                  │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │   Proxy     │  │   Admin     │  │  Timelock   │  │  Multisig   │ │   │
│  │  │  Detection  │  │  Functions  │  │   Check     │  │   Check     │ │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │   │
│  │                                                                       │   │
│  │  DANGEROUS FUNCTIONS DETECTED:                                        │   │
│  │  ├─ pause()           - Can freeze user funds                        │   │
│  │  ├─ blacklist()       - Can block specific addresses                 │   │
│  │  ├─ mint()            - Can inflate token supply                     │   │
│  │  ├─ burn()            - Can destroy user tokens                      │   │
│  │  ├─ setFee()          - Can change fees (potentially to 100%)        │   │
│  │  ├─ withdraw()        - Admin can drain funds                        │   │
│  │  ├─ upgradeTo()       - Can change contract logic entirely           │   │
│  │  └─ transferOwnership - Single point of failure                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                   LAYER 4: AI SECURITY ANALYSIS                      │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │ Reentrancy  │  │  Access     │  │   Known     │  │  Logic      │ │   │
│  │  │   Check     │  │  Control    │  │   Vulns     │  │   Bugs      │ │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │   │
│  │                                                                       │   │
│  │  AI Models:                                                           │   │
│  │  ├─ Pattern matching against known exploits                          │   │
│  │  ├─ Similarity to audited/exploited contracts                        │   │
│  │  ├─ Static analysis for common vulnerabilities                       │   │
│  │  └─ LLM-powered code review for complex logic                        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  LAYER 5: ON-CHAIN BEHAVIOR ANALYSIS                 │   │
│  │                                                                       │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │   Admin     │  │   Fund      │  │   Unusual   │  │   Contract  │ │   │
│  │  │  Actions    │  │   Flows     │  │  Patterns   │  │   Age       │ │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      TRUST SCORE AGGREGATION                         │   │
│  │                                                                       │   │
│  │   FINAL SCORE = weighted(                                            │   │
│  │     sourceCode      * 0.15,   // GitHub, code quality                │   │
│  │     verification    * 0.20,   // Contract verified, matches source   │   │
│  │     privileges      * 0.30,   // Admin powers, centralization        │   │
│  │     aiAudit         * 0.20,   // Automated vulnerability scan        │   │
│  │     onChainBehavior * 0.15    // Historical behavior                 │   │
│  │   )                                                                   │   │
│  │                                                                       │   │
│  │   RISK FLAGS:                                                         │   │
│  │   🔴 CRITICAL  - Immediate danger (unverified, admin can drain)      │   │
│  │   🟠 HIGH      - Significant risk (upgradeable, no timelock)         │   │
│  │   🟡 MEDIUM    - Moderate concern (centralized, single owner)        │   │
│  │   🟢 LOW       - Minor issues (no recent activity)                   │   │
│  │   ✅ NONE      - No issues detected                                   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Module Structure

```
llamascan/
├── src/
│   ├── types/
│   │   ├── index.ts              # Core types
│   │   ├── github.ts             # GitHub-specific types
│   │   ├── contracts.ts          # Contract analysis types
│   │   ├── privileges.ts         # Admin privilege types
│   │   ├── ai.ts                 # AI audit types
│   │   └── report.ts             # Final report types
│   │
│   ├── analyzers/                # Analysis modules
│   │   ├── index.ts              # Analyzer orchestrator
│   │   │
│   │   ├── source/               # LAYER 1: Source Code
│   │   │   ├── github.ts         # GitHub activity (DONE)
│   │   │   ├── codeQuality.ts    # Code quality metrics
│   │   │   └── dependencies.ts   # Dependency analysis
│   │   │
│   │   ├── verification/         # LAYER 2: Contract Verification
│   │   │   ├── etherscan.ts      # Etherscan verification check
│   │   │   ├── sourcify.ts       # Sourcify verification check
│   │   │   ├── bytecodeMatch.ts  # Compare deployed vs source
│   │   │   └── multichain.ts     # Cross-chain verification
│   │   │
│   │   ├── privileges/           # LAYER 3: Access Control
│   │   │   ├── proxyDetector.ts  # Detect proxy patterns
│   │   │   ├── adminFunctions.ts # Detect dangerous functions
│   │   │   ├── ownerAnalysis.ts  # Who owns the contract?
│   │   │   ├── timelockCheck.ts  # Is there a timelock?
│   │   │   └── multisigCheck.ts  # Is owner a multisig?
│   │   │
│   │   ├── ai/                   # LAYER 4: AI Analysis
│   │   │   ├── vulnerabilities.ts # Known vulnerability patterns
│   │   │   ├── codeReview.ts     # LLM-powered review
│   │   │   ├── similarity.ts     # Compare to known exploits
│   │   │   └── report.ts         # Generate AI audit report
│   │   │
│   │   └── onchain/              # LAYER 5: On-chain Analysis
│   │       ├── adminActions.ts   # Historical admin transactions
│   │       ├── fundFlows.ts      # Where do funds go?
│   │       ├── patterns.ts       # Detect unusual patterns
│   │       └── age.ts            # Contract deployment age
│   │
│   ├── scoring/
│   │   ├── trustScore.ts         # Main scoring algorithm
│   │   ├── weights.ts            # Configurable weights
│   │   └── flags.ts              # Risk flag detection
│   │
│   ├── data/
│   │   ├── knownExploits.ts      # Database of known exploits
│   │   ├── dangerousFunctions.ts # List of risky function signatures
│   │   ├── proxyPatterns.ts      # Known proxy implementations
│   │   └── auditedContracts.ts   # Reference audited contracts
│   │
│   ├── utils/
│   │   ├── abi.ts                # ABI parsing utilities
│   │   ├── bytecode.ts           # Bytecode analysis
│   │   ├── rpc.ts                # Blockchain RPC calls
│   │   └── cache.ts              # Caching layer
│   │
│   └── cli.ts                    # Command-line interface
│
├── data/
│   ├── reports/                  # Generated reports
│   ├── cache/                    # Cached API responses
│   └── reference/                # Reference data (exploits, patterns)
│
└── config/
    └── chains.ts                 # Supported chains & RPC endpoints
```

---

## Data Sources

### Free / Open Source
| Source | Data Provided | Rate Limit |
|--------|---------------|------------|
| GitHub API | Activity, contributors, code | 5000/hr (auth) |
| Etherscan API | Verification, ABI, source | 5/sec (free) |
| Sourcify | Verification, source | Unlimited |
| Public RPCs | Contract calls, bytecode | Varies |

### Optional / Paid
| Source | Data Provided | Cost |
|--------|---------------|------|
| Alchemy/Infura | Reliable RPC, traces | Free tier available |
| OpenAI/Anthropic | AI code review | ~$0.01-0.10/analysis |
| Dune Analytics | On-chain analytics | Free tier available |

---

## Dangerous Function Signatures

```solidity
// 🔴 CRITICAL - Can directly steal/freeze funds
function withdraw(address to, uint256 amount) external onlyOwner;
function emergencyWithdraw() external onlyOwner;
function drain() external onlyOwner;

// 🔴 CRITICAL - Can freeze user funds
function pause() external onlyOwner;
function freeze(address user) external onlyOwner;
function blacklist(address user) external onlyOwner;

// 🟠 HIGH - Can change contract logic
function upgradeTo(address newImplementation) external onlyOwner;
function setImplementation(address impl) external onlyOwner;

// 🟠 HIGH - Can inflate supply / dilute holders
function mint(address to, uint256 amount) external onlyOwner;
function burn(address from, uint256 amount) external onlyOwner;

// 🟡 MEDIUM - Can change economic parameters
function setFee(uint256 newFee) external onlyOwner;
function setTreasury(address newTreasury) external onlyOwner;
function setOracle(address newOracle) external onlyOwner;

// 🟡 MEDIUM - Centralization concerns
function transferOwnership(address newOwner) external onlyOwner;
function renounceOwnership() external onlyOwner;
```

---

## Proxy Pattern Detection

| Pattern | Detection Method | Risk Level |
|---------|------------------|------------|
| EIP-1967 (UUPS/Transparent) | Check storage slot `0x360...` | 🟠 HIGH |
| EIP-1167 (Clone) | Bytecode prefix check | 🟡 MEDIUM |
| Diamond (EIP-2535) | Check for `diamondCut` | 🟠 HIGH |
| Beacon Proxy | Check for beacon address | 🟠 HIGH |
| Custom Proxy | Delegatecall in fallback | 🟠 HIGH |

---

## Risk Scoring Matrix

### Privilege Risks
| Finding | Points Deducted | Risk Level |
|---------|-----------------|------------|
| Upgradeable proxy, no timelock | -40 | 🔴 CRITICAL |
| Admin can pause | -20 | 🟠 HIGH |
| Admin can blacklist | -25 | 🔴 CRITICAL |
| Admin can drain funds | -50 | 🔴 CRITICAL |
| Single owner (EOA) | -15 | 🟡 MEDIUM |
| No multisig | -10 | 🟡 MEDIUM |
| Timelock < 24h | -10 | 🟡 MEDIUM |
| Unverified contract | -30 | 🔴 CRITICAL |

### Mitigations (Points Added Back)
| Finding | Points Added | Effect |
|---------|--------------|--------|
| Timelock > 48h | +15 | Reduces upgrade risk |
| Multisig (3/5+) | +10 | Reduces centralization |
| Renounced ownership | +20 | Immutable |
| No admin functions | +25 | Fully decentralized |
| Battle-tested (>1yr, >$100M) | +15 | Proven track record |

---

## Implementation Priority

### Phase 1: Core Infrastructure ✅
- [x] Project structure
- [x] GitHub analyzer
- [x] Basic trust scoring
- [x] CLI tool

### Phase 2: Contract Verification (NEXT)
- [ ] Etherscan API integration
- [ ] Sourcify integration
- [ ] Contract verification check
- [ ] Multi-chain support (Ethereum, Arbitrum, Base, etc.)

### Phase 3: Privilege Analysis
- [ ] Proxy detection
- [ ] Admin function detection
- [ ] Owner analysis (EOA vs multisig)
- [ ] Timelock detection

### Phase 4: AI Analysis
- [ ] Static vulnerability patterns
- [ ] LLM-powered code review
- [ ] Similarity to known exploits
- [ ] Automated audit report

### Phase 5: On-chain Behavior
- [ ] Admin action history
- [ ] Fund flow analysis
- [ ] Unusual pattern detection
- [ ] Contract age verification

---

## Example Output

```json
{
  "protocol": "example-defi",
  "overallScore": 65,
  "grade": "C",
  "riskLevel": "MEDIUM",
  
  "layers": {
    "sourceCode": {
      "score": 85,
      "github": { "activity": 90, "maturity": 100, "community": 70 }
    },
    "verification": {
      "score": 100,
      "verified": true,
      "sourcify": true,
      "bytecodeMatch": true
    },
    "privileges": {
      "score": 35,
      "isProxy": true,
      "proxyType": "UUPS",
      "hasTimelock": false,
      "timelockDuration": 0,
      "ownerType": "EOA",
      "dangerousFunctions": [
        { "name": "pause", "risk": "HIGH" },
        { "name": "upgradeTo", "risk": "CRITICAL" },
        { "name": "setFee", "risk": "MEDIUM" }
      ]
    },
    "aiAudit": {
      "score": 70,
      "vulnerabilities": [],
      "warnings": ["Centralized oracle dependency"],
      "codeQuality": "GOOD"
    },
    "onChainBehavior": {
      "score": 80,
      "contractAge": 547,
      "adminActionsLast30d": 2,
      "suspiciousPatterns": []
    }
  },
  
  "flags": [
    {
      "level": "CRITICAL",
      "code": "UPGRADEABLE_NO_TIMELOCK",
      "message": "Contract is upgradeable with no timelock. Owner can change logic instantly."
    },
    {
      "level": "HIGH", 
      "code": "SINGLE_OWNER",
      "message": "Contract owned by single EOA, not multisig."
    },
    {
      "level": "HIGH",
      "code": "CAN_PAUSE",
      "message": "Admin can pause the contract, freezing user funds."
    }
  ],
  
  "recommendation": "USE WITH CAUTION - Significant centralization risks. Funds can be frozen or contract upgraded without warning."
}
```
