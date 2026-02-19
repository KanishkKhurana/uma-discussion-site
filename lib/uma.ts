import { ethers } from "ethers";
import { gql, request as gqlRequest } from "graphql-request";
import { getMarketData } from "./marketData";
import pastVotesV1Raw from "@/data/pastVotesV1.json";

// ─── Types ────────────────────────────────────────────────────────────────────

export type VotePhase = "commit" | "reveal" | "upcoming" | "resolved";

export type Vote = {
  voteId: string;       // "{identifier_hex}-{unix_timestamp}"
  identifier: string;  // bytes32 hex
  time: number;         // unix timestamp
  ancillaryData: string;
  title: string;
  description: string;
  origin: string;
  isGovernance: boolean;
  umipLink?: string;
  umipNumber?: string;
  polymarketQuestionId?: string;
  phase: VotePhase;
  phaseEndsAt: number | null;
};

// ─── ABI interfaces (encoding/decoding only, no provider) ────────────────────

const pendingIface = new ethers.utils.Interface([
  "function getPendingRequests() external view returns (tuple(uint32 lastVotingRound, bool isGovernance, uint64 time, uint32 rollCount, bytes32 identifier, bytes ancillaryData)[])",
]);

const roundIface = new ethers.utils.Interface([
  "function getCurrentRoundId() external view returns (uint32)",
]);

const eventIface = new ethers.utils.Interface([
  "event RequestAdded(address indexed requester, uint32 indexed roundId, bytes32 indexed identifier, uint256 time, bytes ancillaryData, bool isGovernance)",
]);

const VOTING_ADDRESS =
  process.env.NEXT_PUBLIC_VOTING_CONTRACT_ADDRESS ??
  "0x004395edb43EFca9885CEdad51EC9fAf93Bd34ac";

const PHASE_LENGTH = 86400;
const ROUND_LENGTH = PHASE_LENGTH * 2;

// ─── Direct fetch JSON-RPC (bypasses Next.js fetch cache issues) ──────────────

let _rpcId = 1;

async function rpcCall(method: string, params: unknown[]): Promise<unknown> {
  const rpc =
    process.env.NEXT_PUBLIC_PROVIDER_V3_1 ?? "https://ethereum.publicnode.com";
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: _rpcId++, method, params }),
    cache: "no-store",
  });
  const json = (await res.json()) as {
    result?: unknown;
    error?: { message: string };
  };
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

async function ethCall(data: string): Promise<string> {
  return (await rpcCall("eth_call", [
    { to: VOTING_ADDRESS, data },
    "latest",
  ])) as string;
}

async function getBlockNumber(): Promise<number> {
  const hex = (await rpcCall("eth_blockNumber", [])) as string;
  return parseInt(hex, 16);
}

async function getLogs(params: {
  address: string;
  topics: (string | null)[];
  fromBlock: string;
  toBlock: string;
}): Promise<{ topics: string[]; data: string }[]> {
  return (await rpcCall("eth_getLogs", [params])) as {
    topics: string[];
    data: string;
  }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeVoteId(identifier: string, time: number): string {
  return `${identifier}-${time}`;
}

function hexBytesToString(hex: string): string {
  if (!hex || hex === "0x") return "";
  try {
    const raw = hex.startsWith("0x") ? hex.slice(2) : hex;
    return Buffer.from(raw, "hex").toString("utf8").replace(/\0/g, "").trim();
  } catch {
    return hex;
  }
}

function getCurrentPhase(): {
  phase: "commit" | "reveal";
  phaseEndsAt: number;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const phaseIndex = Math.floor(nowSec / PHASE_LENGTH) % 2;
  const roundId = Math.floor(nowSec / ROUND_LENGTH);
  const roundStart = roundId * ROUND_LENGTH;
  return phaseIndex === 0
    ? { phase: "commit", phaseEndsAt: roundStart + PHASE_LENGTH }
    : { phase: "reveal", phaseEndsAt: roundStart + ROUND_LENGTH };
}

// ─── Enrich a raw request with market data ────────────────────────────────────

async function enrichVote(
  identifier: string,
  time: number,
  rawAncillaryHex: string,
  phase: VotePhase,
  phaseEndsAt: number | null
): Promise<Vote> {
  const ancillaryData = hexBytesToString(rawAncillaryHex);
  const market = await getMarketData(
    identifier,
    time,
    rawAncillaryHex,
    ancillaryData
  );
  return {
    voteId: makeVoteId(identifier, time),
    identifier,
    time,
    ancillaryData,
    title: market.title,
    description: market.description,
    origin: market.origin,
    isGovernance: market.isGovernance,
    umipLink: market.umipLink,
    umipNumber: market.umipNumber,
    polymarketQuestionId: market.polymarketQuestionId,
    phase,
    phaseEndsAt,
  };
}

// ─── Active Votes ─────────────────────────────────────────────────────────────

export async function getActiveVotes(): Promise<Vote[]> {
  const calldata = pendingIface.encodeFunctionData("getPendingRequests", []);
  const raw = await ethCall(calldata);
  const decoded = pendingIface.decodeFunctionResult("getPendingRequests", raw);

  const requests = decoded[0] as {
    time: ethers.BigNumber;
    identifier: string;
    ancillaryData: string;
  }[];

  const { phase, phaseEndsAt } = getCurrentPhase();

  // Enrich all in parallel
  return Promise.all(
    requests.map((req) =>
      enrichVote(
        req.identifier,
        req.time.toNumber(),
        req.ancillaryData,
        phase,
        phaseEndsAt
      )
    )
  );
}

// ─── Upcoming Votes ───────────────────────────────────────────────────────────

export async function getUpcomingVotes(): Promise<Vote[]> {
  const roundRaw = await ethCall(
    roundIface.encodeFunctionData("getCurrentRoundId", [])
  );
  const [currentRoundId] = roundIface.decodeFunctionResult(
    "getCurrentRoundId",
    roundRaw
  );
  const currentRoundNum =
    typeof currentRoundId === "number"
      ? currentRoundId
      : (currentRoundId as ethers.BigNumber).toNumber();

  const currentBlock = await getBlockNumber();
  const fromBlock = Math.max(0, currentBlock - 30000);
  const topic0 = eventIface.getEventTopic(eventIface.getEvent("RequestAdded"));

  const logs = await getLogs({
    address: VOTING_ADDRESS,
    topics: [topic0, null, null, null],
    fromBlock: "0x" + fromBlock.toString(16),
    toBlock: "latest",
  });

  const upcoming: { identifier: string; time: number; ancillaryHex: string }[] =
    [];

  for (const log of logs) {
    const parsed = eventIface.parseLog(log);
    const roundIdRaw = parsed.args.roundId;
    const roundId =
      typeof roundIdRaw === "number"
        ? roundIdRaw
        : (roundIdRaw as ethers.BigNumber).toNumber();
    if (roundId <= currentRoundNum) continue;

    upcoming.push({
      identifier: parsed.args.identifier as string,
      time: (parsed.args.time as ethers.BigNumber).toNumber(),
      ancillaryHex: parsed.args.ancillaryData as string,
    });
  }

  return Promise.all(
    upcoming.map((u) =>
      enrichVote(u.identifier, u.time, u.ancillaryHex, "upcoming", null)
    )
  );
}

// ─── Past Votes (V1 static JSON) ──────────────────────────────────────────────

type V1PriceRequest = {
  identifier: { id: string };
  time: string;
  ancillaryData: string;
};

function getPastVotesFromV1Static(): Vote[] {
  const data = pastVotesV1Raw as { priceRequests: V1PriceRequest[] };
  return (data.priceRequests ?? []).map((req) => {
    let identifier: string;
    try {
      identifier = ethers.utils.formatBytes32String(req.identifier.id);
    } catch {
      identifier = req.identifier.id;
    }
    const time = Number(req.time);
    const ancillaryData = hexBytesToString(req.ancillaryData);
    // Past votes: use identifier string as title (no async enrichment for 300+ items)
    return {
      voteId: makeVoteId(identifier, time),
      identifier,
      time,
      ancillaryData,
      title: req.identifier.id, // human-readable string like "Admin 190"
      description: "",
      origin: req.identifier.id.includes("Admin") ? "UMA" : "UMA",
      isGovernance: req.identifier.id.includes("Admin"),
      phase: "resolved" as VotePhase,
      phaseEndsAt: null,
    };
  });
}

// ─── Past Votes (The Graph V2) ────────────────────────────────────────────────

const PAST_VOTES_QUERY = gql`
  query getPastVotesLight($skip: Int!, $limit: Int!) {
    priceRequests(
      first: $limit
      skip: $skip
      where: { isResolved: true }
      orderBy: resolvedPriceRequestIndex
      orderDirection: desc
    ) {
      identifier { id }
      time
      ancillaryData
    }
  }
`;

type PastVoteNode = {
  identifier: { id: string };
  time: string;
  ancillaryData: string;
};

async function getPastVotesFromGraph(): Promise<Vote[]> {
  const endpoint = process.env.NEXT_PUBLIC_GRAPH_ENDPOINT;
  if (!endpoint) throw new Error("no graph endpoint");
  const apiKey = process.env.NEXT_PUBLIC_GRAPH_STUDIO_API_KEY;
  const headers: Record<string, string> = {};
  if (apiKey && apiKey !== "placeholder")
    headers["Authorization"] = `Bearer ${apiKey}`;

  const PAGE = 200;
  let skip = 0;
  const all: PastVoteNode[] = [];
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const data = await gqlRequest<{ priceRequests: PastVoteNode[] }>(
      endpoint,
      PAST_VOTES_QUERY,
      { skip, limit: PAGE },
      headers
    );
    const page = data?.priceRequests ?? [];
    all.push(...page);
    if (page.length < PAGE) break;
    skip += PAGE;
  }

  return all.map((n) => {
    let identifier: string;
    try {
      identifier = ethers.utils.formatBytes32String(n.identifier.id);
    } catch {
      identifier = n.identifier.id;
    }
    return {
      voteId: makeVoteId(identifier, Number(n.time)),
      identifier,
      time: Number(n.time),
      ancillaryData: hexBytesToString(n.ancillaryData),
      title: n.identifier.id,
      description: "",
      origin: "UMA",
      isGovernance: n.identifier.id.includes("Admin"),
      phase: "resolved" as VotePhase,
      phaseEndsAt: null,
    };
  });
}

export async function getPastVotes(): Promise<Vote[]> {
  try {
    const graphVotes = await getPastVotesFromGraph();
    if (graphVotes.length > 0) {
      const v1 = getPastVotesFromV1Static();
      const byId = new Map<string, Vote>();
      for (const v of [...graphVotes, ...v1]) byId.set(v.voteId, v);
      return Array.from(byId.values()).sort((a, b) => b.time - a.time);
    }
  } catch {
    // fall through
  }
  return getPastVotesFromV1Static().sort((a, b) => b.time - a.time);
}

// ─── Single vote lookup ───────────────────────────────────────────────────────

export async function getVoteById(voteId: string): Promise<Vote | null> {
  const match = voteId.match(/^(0x[0-9a-fA-F]+)-(\d+)$/);
  if (!match) return null;
  const identifier = match[1];
  const time = parseInt(match[2], 10);

  try {
    const active = await getActiveVotes();
    const found = active.find((v) => v.voteId === voteId);
    if (found) return found;
  } catch {
    // ignore
  }

  // Try enriching with empty ancillary data (best effort)
  try {
    return await enrichVote(identifier, time, "0x", "resolved", null);
  } catch {
    return {
      voteId,
      identifier,
      time,
      ancillaryData: "",
      title: ethers.utils.parseBytes32String(identifier).trim() || identifier,
      description: "",
      origin: "UMA",
      isGovernance: false,
      phase: "resolved",
      phaseEndsAt: null,
    };
  }
}
