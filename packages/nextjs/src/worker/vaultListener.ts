import { PrismaClient } from "@prisma/client";
import { ethers } from "ethers";

const vaultAbi = [
  "event PaymentDeposited(address indexed from,address indexed token,uint256 amount,address indexed creditedTo,bytes32 sessionId)",
];

export async function startVaultListener(prisma: PrismaClient) {
  if (process.env.NODE_ENV === "test") return;
  const rpc = process.env.RPC_URL;
  const vaultAddr = process.env.PAYMENT_VAULT_ADDRESS;
  const enabled = (process.env.ENABLE_VAULT_LISTENER || "false").toLowerCase() === "true";
  if (!enabled || !rpc || !vaultAddr) return;

  const provider = new ethers.JsonRpcProvider(rpc);
  const vault = new ethers.Contract(vaultAddr, vaultAbi, provider);

  vault.on(
    "PaymentDeposited",
    async (from: string, token: string, amount: ethers.BigNumberish, creditedTo: string, sessionId: string, event) => {
      try {
        const humanAmount = ethers.formatUnits(amount, 18);
        const session = await prisma.paymentSession.findFirst({
          where: {
            status: "PENDING",
            tokenAddress: token,
            paymentTargetAddress: creditedTo,
            price: humanAmount,
            id: sessionId && sessionId !== ethers.ZeroHash ? sessionId : undefined,
          },
        });
        if (!session) return;

        await prisma.paymentSession.update({
          where: { id: session.id },
          data: { status: "PAID", paymentTxHash: event.log.transactionHash },
        });
        // Optionally notify logs
        console.log(`[vault-listener] Matched session ${session.id} from ${from}`);
      } catch (err) {
        console.error("[vault-listener] error handling event", err);
      }
    },
  );

  console.log("[vault-listener] started");
}
