/**
 * Rich market metadata extraction — mirrors voter-dapp's getVoteMetaData logic.
 *
 * For Polymarket / Predict.Fun / Probable votes:
 *   The L1 ancillary data is just a hash + pointer to L2 (Polygon).
 *   We fetch the real ancillary data from the L2 OracleSpoke contract
 *   and extract title:/description: from it.
 *
 * For UMIPs (Admin*): title comes from the identifier itself.
 * For OSnap assertions: title from identifier, description from parsed fields.
 * For approved identifiers: from approvedIdentifiersTable.json.
 */

import { ethers } from "ethers";
import approvedIdentifiersRaw from "@/data/approvedIdentifiersTable.json";

// ─── Types ────────────────────────────────────────────────────────────────────

export type VoteOrigin =
  | "Polymarket"
  | "Predict.Fun"
  | "Probable"
  | "Across"
  | "OSnap"
  | "UMA";

export type MarketData = {
  title: string;
  description: string;
  origin: VoteOrigin;
  umipLink?: string;
  umipNumber?: string;
  isGovernance: boolean;
  polymarketQuestionId?: string;
};

// ─── ABI / topics ─────────────────────────────────────────────────────────────

// event PriceRequestBridged(address indexed requester, bytes32 identifier,
//   uint256 time, bytes ancillaryData,
//   bytes32 indexed childRequestId, bytes32 indexed parentRequestId)
const BRIDGE_IFACE = new ethers.utils.Interface([
  "event PriceRequestBridged(address indexed requester, bytes32 identifier, uint256 time, bytes ancillaryData, bytes32 indexed childRequestId, bytes32 indexed parentRequestId)",
]);
const BRIDGE_TOPIC0 = BRIDGE_IFACE.getEventTopic("PriceRequestBridged");

// ─── RPC helpers (direct fetch, no ethers provider) ──────────────────────────

let _id = 1;

async function rpcFetch(
  rpc: string,
  method: string,
  params: unknown[]
): Promise<unknown> {
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: _id++, method, params }),
    cache: "no-store",
  });
  const json = (await res.json()) as {
    result?: unknown;
    error?: { message: string };
  };
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

// Try multiple Polygon RPCs in order — Tenderly has archive history, others may not
const POLYGON_RPCS = [
  "https://gateway.tenderly.co/public/polygon",
  "https://polygon.publicnode.com",
  "https://1rpc.io/matic",
];

async function polygonGetLogs(params: {
  address: string;
  topics: (string | null)[];
  fromBlock: string;
  toBlock: string;
}): Promise<{ topics: string[]; data: string }[]> {
  let lastError: Error | null = null;
  for (const rpc of POLYGON_RPCS) {
    try {
      const result = (await rpcFetch(rpc, "eth_getLogs", [params])) as {
        topics: string[];
        data: string;
      }[];
      if (Array.isArray(result)) return result;
    } catch (e) {
      lastError = e as Error;
      // try next RPC
    }
  }
  throw lastError ?? new Error("All Polygon RPCs failed");
}

// ─── L2 ancillary data resolution ─────────────────────────────────────────────

const L2_PATTERN =
  /ancillaryDataHash:(\w+),childBlockNumber:(\d+),childOracle:(\w+),childRequester:(\w+),childChainId:(\d+)/;

function parseL2Fields(decodedAncillaryData: string) {
  const m = decodedAncillaryData.match(L2_PATTERN);
  if (!m) return null;
  return {
    ancillaryDataHash: m[1],
    childBlockNumber: parseInt(m[2], 10),
    childOracle: `0x${m[3]}`,
    childChainId: parseInt(m[5], 10),
  };
}

async function resolveL2AncillaryData(
  identifier: string, // bytes32 hex
  time: number,
  rawAncillaryHex: string, // hex bytes as-is from chain
  decodedAncillaryStr: string // UTF-8 decoded string
): Promise<string> {
  const l2 = parseL2Fields(decodedAncillaryStr);
  if (!l2) return decodedAncillaryStr; // not an L2-bridged request

  // Compute parentRequestId = keccak256(abi.encode(identifier, time, ancillaryData))
  const parentRequestId = ethers.utils.keccak256(
    ethers.utils.defaultAbiCoder.encode(
      ["bytes32", "uint256", "bytes"],
      [identifier, time, rawAncillaryHex]
    )
  );

  const fromBlock = Math.max(0, l2.childBlockNumber - 1);

  const logs = await polygonGetLogs({
    address: l2.childOracle,
    topics: [BRIDGE_TOPIC0, null, null, parentRequestId],
    fromBlock: "0x" + fromBlock.toString(16),
    toBlock: "0x" + (l2.childBlockNumber + 1).toString(16),
  });

  if (!logs.length) throw new Error("PriceRequestBridged event not found");

  const parsed = BRIDGE_IFACE.parseLog(logs[0]);
  const l2AncillaryHex = parsed.args.ancillaryData as string;

  // Decode the L2 ancillary bytes to a UTF-8 string
  return hexToString(l2AncillaryHex);
}

// ─── Title / description extraction ──────────────────────────────────────────

export function getTitleFromAncillaryData(s: string): string | undefined {
  const start = s.indexOf("title:");
  if (start === -1) return undefined;
  const descStart = s.indexOf("description:", start);
  const end = descStart === -1 ? s.length : descStart;
  const title = s.substring(start + "title:".length, end).trim();
  return title.endsWith(",") ? title.slice(0, -1) : title || undefined;
}

export function getDescriptionFromAncillaryData(s: string): string | undefined {
  const start = s.indexOf("description:");
  if (start === -1) return undefined;
  return s.substring(start + "description:".length).trim() || undefined;
}

function hexToString(hex: string): string {
  if (!hex || hex === "0x") return "";
  try {
    const raw = hex.startsWith("0x") ? hex.slice(2) : hex;
    return Buffer.from(raw, "hex").toString("utf8").replace(/\0/g, "").trim();
  } catch {
    return hex;
  }
}

function bytes32ToString(hex: string): string {
  try {
    return ethers.utils.parseBytes32String(hex);
  } catch {
    return hexToString(hex);
  }
}

// ─── Polymarket question ID ───────────────────────────────────────────────────

/**
 * Strips ooRequester, childRequester, childChainId fields from resolved L2
 * ancillary data — matches voter-dapp sanitizeAncillaryData exactly.
 */
function sanitizeAncillaryData(decodedAncillaryData: string): string {
  return decodedAncillaryData.replace(
    /(?:,\s*)?(ooRequester|childChainId|childRequester):[^,]+/g,
    ""
  );
}

function computePolymarketQuestionId(resolvedAncillaryData: string): string {
  return ethers.utils.solidityKeccak256(
    ["string"],
    [sanitizeAncillaryData(resolvedAncillaryData)]
  );
}

// ─── Origin detection ─────────────────────────────────────────────────────────

const POLYMARKET_SOURCES = [
  "Polymarket",
  "polymarket",
  "poly_market_maker:",
];
const PREDICT_FUN_SOURCES = ["predict.fun", "Predict.fun", "predict_fun"];
const PROBABLE_SOURCES = ["probable.com", "Probable.com"];

function detectOrigin(
  decodedIdentifier: string,
  decodedAncillaryData: string
): VoteOrigin {
  if (
    POLYMARKET_SOURCES.some((s) => decodedAncillaryData.includes(s)) ||
    (decodedIdentifier === "YES_OR_NO_QUERY" &&
      decodedAncillaryData.includes("res_data:"))
  )
    return "Polymarket";
  if (PREDICT_FUN_SOURCES.some((s) => decodedAncillaryData.includes(s)))
    return "Predict.Fun";
  if (PROBABLE_SOURCES.some((s) => decodedAncillaryData.includes(s)))
    return "Probable";
  if (decodedIdentifier === "ACROSS-V2") return "Across";
  if (
    decodedAncillaryData.includes("assertionId:") &&
    decodedAncillaryData.includes("ooAsserter:")
  )
    return "OSnap";
  return "UMA";
}

// ─── UMIP lookup ──────────────────────────────────────────────────────────────

const IDENTIFIER_TO_UMIP: Record<string, number> = {
  ASSERT_TRUTH: 170,
  ASSERT_TRUTH2: 191,
  "ACROSS-V2": 157,
  YES_OR_NO_QUERY: 107,
  MULTIPLE_CHOICE_QUERY: 181,
  MULTIPLE_VALUES: 183,
};

function getUmipInfo(decodedIdentifier: string) {
  const n = IDENTIFIER_TO_UMIP[decodedIdentifier];
  if (!n) return {};
  return {
    umipNumber: `UMIP-${n}`,
    umipLink: `https://github.com/UMAprotocol/UMIPs/blob/master/UMIPs/umip-${n}.md`,
  };
}

// ─── Main entry point ─────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const approvedIdentifiers = approvedIdentifiersRaw as Record<string, any>;

export async function getMarketData(
  identifierHex: string, // bytes32 hex from chain
  time: number,
  rawAncillaryHex: string, // hex bytes from chain
  decodedAncillaryStr: string // already UTF-8 decoded
): Promise<MarketData> {
  const decodedIdentifier = bytes32ToString(identifierHex);
  const isAdmin = decodedIdentifier.includes("Admin");

  // ── 1. UMIP / governance ────────────────────────────────────────────────────
  if (isAdmin) {
    return {
      title: decodedIdentifier,
      description: "UMA governance proposal.",
      origin: "UMA",
      isGovernance: true,
      ...getUmipInfo(decodedIdentifier),
    };
  }

  // ── 2. OSnap assertion ──────────────────────────────────────────────────────
  if (
    decodedAncillaryStr.includes("assertionId:") &&
    decodedAncillaryStr.includes("ooAsserter:")
  ) {
    return {
      title: `OSnap: ${decodedIdentifier}`,
      description: decodedAncillaryStr,
      origin: "OSnap",
      isGovernance: false,
    };
  }

  // ── 3. L2-bridged (Polymarket et al.) — resolve real ancillary data ─────────
  if (L2_PATTERN.test(decodedAncillaryStr)) {
    try {
      const resolved = await resolveL2AncillaryData(
        identifierHex,
        time,
        rawAncillaryHex,
        decodedAncillaryStr
      );
      const title =
        getTitleFromAncillaryData(resolved) ?? decodedIdentifier;
      const description =
        getDescriptionFromAncillaryData(resolved) ??
        "No description found.";
      const origin = detectOrigin(decodedIdentifier, resolved);
      const polymarketQuestionId =
        origin === "Polymarket"
          ? computePolymarketQuestionId(resolved)
          : undefined;
      return {
        title,
        description,
        origin,
        isGovernance: false,
        polymarketQuestionId,
        ...getUmipInfo(decodedIdentifier),
      };
    } catch (err) {
      console.warn("L2 resolution failed:", (err as Error).message);
      // Fall through to best-effort below
    }
  }

  // ── 4. Ancillary data contains title/description directly ───────────────────
  const directTitle = getTitleFromAncillaryData(decodedAncillaryStr);
  const directDescription = getDescriptionFromAncillaryData(decodedAncillaryStr);
  if (directTitle) {
    const directOrigin = detectOrigin(decodedIdentifier, decodedAncillaryStr);
    const directQuestionId =
      directOrigin === "Polymarket"
        ? computePolymarketQuestionId(decodedAncillaryStr)
        : undefined;
    return {
      title: directTitle,
      description: directDescription ?? "No description found.",
      origin: directOrigin,
      isGovernance: false,
      polymarketQuestionId: directQuestionId,
      ...getUmipInfo(decodedIdentifier),
    };
  }

  // ── 5. Approved identifiers table ───────────────────────────────────────────
  const entry = approvedIdentifiers[decodedIdentifier];
  if (entry) {
    const umipLink =
      typeof entry.umipLink === "string"
        ? entry.umipLink
        : entry.umipLink?.url ?? "";
    const rawNum = String(entry.umipLink?.number ?? "");
    const umipNumber =
      typeof entry.umipLink === "object" && rawNum
        ? rawNum.startsWith("UMIP-") ? rawNum : `UMIP-${rawNum}`
        : undefined;
    return {
      title: entry.identifier ?? decodedIdentifier,
      description: entry.summary ?? entry.description ?? "",
      origin: "UMA",
      isGovernance: false,
      umipLink: umipLink || undefined,
      umipNumber: umipNumber || undefined,
    };
  }

  // ── 6. Fallback ──────────────────────────────────────────────────────────────
  return {
    title: decodedIdentifier,
    description: decodedAncillaryStr || "No description found.",
    origin: detectOrigin(decodedIdentifier, decodedAncillaryStr),
    isGovernance: false,
  };
}
