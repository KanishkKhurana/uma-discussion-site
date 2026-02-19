import approvedIdentifiersTable from "@/data/approvedIdentifiersTable.json";

type IdentifierEntry = {
  identifier?: string;
  summary?: string;
  description?: string;
  umipLink?: string;
  title?: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = approvedIdentifiersTable as unknown as Record<string, any>;

function hexToIdentifier(hexOrStr: string): string {
  if (!hexOrStr.startsWith("0x")) return hexOrStr;
  try {
    const hex = hexOrStr.slice(2);
    return Buffer.from(hex, "hex")
      .toString("utf8")
      .replace(/\0/g, "")
      .trim();
  } catch {
    return hexOrStr;
  }
}

function lookupEntry(identifierHex: string): IdentifierEntry | undefined {
  const str = hexToIdentifier(identifierHex);
  return table[str] ?? table[identifierHex];
}

export function getVoteTitle(identifierHex: string): string {
  const entry = lookupEntry(identifierHex);
  const str = hexToIdentifier(identifierHex);
  return entry?.title || str || identifierHex;
}

export function getVoteDescription(identifierHex: string): string {
  const entry = lookupEntry(identifierHex);
  return entry?.description || entry?.summary || "";
}

export function getVoteUmipLink(identifierHex: string): string {
  const entry = lookupEntry(identifierHex);
  if (!entry?.umipLink) return "";
  // umipLink can be a string or { url: string, number: string }
  if (typeof entry.umipLink === "string") return entry.umipLink;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
  if (typeof entry.umipLink === "object" && (entry.umipLink as { url?: string }).url) return (entry.umipLink as { url: string }).url;
  return "";
}
