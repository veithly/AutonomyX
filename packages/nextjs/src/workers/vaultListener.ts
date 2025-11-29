/**
 * Lightweight worker that would listen to PaymentVault events in production.
 * Currently it polls the database for pending payment sessions and could be
 * wired to on-chain listeners (Hardhat task / cron).
 */
import { prisma } from "../lib/prisma";

async function run() {
  const pending = await prisma.paymentSession.findMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
    take: 100,
  });
  if (!pending.length) return;
  for (const session of pending) {
    await prisma.paymentSession.update({ where: { id: session.id }, data: { status: "EXPIRED" } });
  }
}

run().catch(err => {
  console.error("vaultListener error", err);
  process.exit(1);
});
