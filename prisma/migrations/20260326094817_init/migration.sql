-- CreateTable
CREATE TABLE "ParentUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ChildProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT NOT NULL,
    "primaryLanguage" TEXT NOT NULL,
    "defaultGreeting" TEXT NOT NULL,
    "sessionTargetMinutes" INTEGER NOT NULL DEFAULT 8,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RitualMemory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childProfileId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "signalCount" INTEGER NOT NULL DEFAULT 0,
    "promotedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RitualMemory_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "ChildProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionSummary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "childProfileId" TEXT NOT NULL,
    "sessionStartedAt" DATETIME NOT NULL,
    "sessionEndedAt" DATETIME NOT NULL,
    "durationBand" TEXT NOT NULL,
    "activitiesUsed" JSONB NOT NULL,
    "songsAttempted" JSONB NOT NULL,
    "learningMoments" JSONB NOT NULL,
    "moodSignal" TEXT NOT NULL,
    "safetyFlag" TEXT NOT NULL,
    "parentNote" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionSummary_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "ChildProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ParentUser_email_key" ON "ParentUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "RitualMemory_childProfileId_type_key_key" ON "RitualMemory"("childProfileId", "type", "key");
