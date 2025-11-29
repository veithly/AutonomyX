export const humanToUnits = (amount: string, decimals: number): bigint => {
  const [integer = "0", fraction = ""] = amount.split(".");
  const base = BigInt(10) ** BigInt(decimals);
  const fracNormalized = fraction.padEnd(decimals, "0").slice(0, decimals);
  return BigInt(integer) * base + BigInt(fracNormalized || "0");
};

export const formatPrice = (amount?: string, symbol = "USDC") => {
  if (!amount) return `0 ${symbol}`;
  return `${amount} ${symbol}`;
};
