-- Rating table
CREATE TABLE "Rating" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentId" TEXT NOT NULL,
    "invocationId" TEXT,
    "callerRef" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Rating_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rating_invocationId_fkey" FOREIGN KEY ("invocationId") REFERENCES "Invocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "Rating_agentId_idx" ON "Rating"("agentId");
CREATE INDEX "Rating_invocationId_idx" ON "Rating"("invocationId");
