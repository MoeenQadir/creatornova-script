/**
 * IPv4 subnet calculator — CIDR or dotted mask in, network details out.
 * IPv6 is intentionally not covered.
 */

export function ipToInt(ip: string): number {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) throw new Error(`"${ip.trim()}" is not a valid IPv4 address (expected four numbers separated by dots).`);
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) throw new Error(`"${part}" is not a valid octet.`);
    const v = Number(part);
    if (v > 255) throw new Error(`Octet ${v} is above 255.`);
    n = n * 256 + v;
  }
  return n;
}

export function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

export function prefixToMask(prefix: number): number {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error("Prefix length must be a whole number from 0 to 32.");
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

/** Turns a dotted mask into a prefix length; rejects non-contiguous masks. */
export function maskToPrefix(mask: string): number {
  const n = ipToInt(mask);
  let prefix = 0;
  let seenZero = false;
  for (let bit = 31; bit >= 0; bit--) {
    const set = ((n >>> bit) & 1) === 1;
    if (set) {
      if (seenZero) throw new Error(`${mask.trim()} is not a valid subnet mask (its 1-bits are not contiguous).`);
      prefix++;
    } else {
      seenZero = true;
    }
  }
  return prefix;
}

export interface SubnetResult {
  address: string;
  prefix: number;
  mask: string;
  wildcard: string;
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  totalAddresses: number;
  usableHosts: number;
  ipClass: "A" | "B" | "C" | "D" | "E";
  scope: string;
  binaryMask: string;
}

function classify(n: number): SubnetResult["ipClass"] {
  const first = (n >>> 24) & 255;
  if (first < 128) return "A";
  if (first < 192) return "B";
  if (first < 224) return "C";
  if (first < 240) return "D";
  return "E";
}

/** RFC 1918 / special-use scope label for the address. */
export function addressScope(n: number): string {
  const a = (n >>> 24) & 255;
  const b = (n >>> 16) & 255;
  if (a === 10) return "Private (10.0.0.0/8)";
  if (a === 172 && b >= 16 && b <= 31) return "Private (172.16.0.0/12)";
  if (a === 192 && b === 168) return "Private (192.168.0.0/16)";
  if (a === 127) return "Loopback (127.0.0.0/8)";
  if (a === 169 && b === 254) return "Link-local (169.254.0.0/16)";
  if (a === 100 && b >= 64 && b <= 127) return "Carrier-grade NAT (100.64.0.0/10)";
  if (a >= 224 && a <= 239) return "Multicast";
  if (a >= 240) return "Reserved";
  if (a === 0) return "This network (0.0.0.0/8)";
  return "Public";
}

/**
 * Accepts "192.168.1.10/24", "192.168.1.10 255.255.255.0" or a bare address
 * (treated as /32).
 */
export function parseSubnetInput(input: string): { address: string; prefix: number } {
  const text = input.trim();
  if (text === "") throw new Error("Enter an address like 192.168.1.10/24.");
  const slash = text.match(/^(\S+)\s*\/\s*(\d{1,2})$/);
  if (slash) {
    const prefix = Number(slash[2]);
    prefixToMask(prefix); // throws for anything above /32
    return { address: slash[1], prefix };
  }
  const spaced = text.split(/\s+/);
  if (spaced.length === 2) return { address: spaced[0], prefix: maskToPrefix(spaced[1]) };
  if (spaced.length === 1) return { address: spaced[0], prefix: 32 };
  throw new Error("Use the form 192.168.1.10/24 or 192.168.1.10 255.255.255.0.");
}

export function calculateSubnet(input: string): SubnetResult {
  const { address, prefix } = parseSubnetInput(input);
  const ip = ipToInt(address);
  const maskInt = prefixToMask(prefix);
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ip & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const total = 2 ** (32 - prefix);

  let usable: number;
  let first: number;
  let last: number;
  if (prefix === 32) {
    usable = 1;
    first = last = networkInt;
  } else if (prefix === 31) {
    // RFC 3021 point-to-point link: both addresses are usable.
    usable = 2;
    first = networkInt;
    last = broadcastInt;
  } else {
    usable = total - 2;
    first = networkInt + 1;
    last = broadcastInt - 1;
  }

  return {
    address: intToIp(ip),
    prefix,
    mask: intToIp(maskInt),
    wildcard: intToIp(wildcardInt),
    network: intToIp(networkInt),
    broadcast: intToIp(broadcastInt),
    firstHost: intToIp(first),
    lastHost: intToIp(last),
    totalAddresses: total,
    usableHosts: usable,
    ipClass: classify(ip),
    scope: addressScope(ip),
    binaryMask: [(maskInt >>> 24) & 255, (maskInt >>> 16) & 255, (maskInt >>> 8) & 255, maskInt & 255]
      .map((o) => o.toString(2).padStart(8, "0"))
      .join("."),
  };
}

/**
 * Splits a network into equal subnets of `newPrefix`. Capped so a /8 split
 * into /30s cannot freeze the tab.
 */
export function splitSubnet(
  input: string,
  newPrefix: number,
  limit = 256,
): { subnets: SubnetResult[]; total: number; truncated: boolean } {
  const base = calculateSubnet(input);
  if (!Number.isInteger(newPrefix) || newPrefix < base.prefix || newPrefix > 32) {
    throw new Error(`New prefix must be between /${base.prefix} and /32.`);
  }
  const count = 2 ** (newPrefix - base.prefix);
  const step = 2 ** (32 - newPrefix);
  const start = ipToInt(base.network);
  const shown = Math.min(count, limit);
  const subnets: SubnetResult[] = [];
  for (let i = 0; i < shown; i++) {
    subnets.push(calculateSubnet(`${intToIp(start + i * step)}/${newPrefix}`));
  }
  return { subnets, total: count, truncated: count > limit };
}
