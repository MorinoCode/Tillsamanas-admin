import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import './guard-db.mjs';

const backendDir = process.env.BACKEND_DIR || path.resolve(process.cwd(), '..', 'backend');
const fixturesPath =
  process.env.REAL_BACKEND_FIXTURES || path.resolve('tests/real/.fixtures.json');
const proofId = (process.env.PROOF_ID || '')
  .replace(/[^a-zA-Z0-9-]/g, '-')
  .slice(0, 48);

let fixtures = {};
try {
  fixtures = JSON.parse(readFileSync(fixturesPath, 'utf8'));
} catch {
  // Setup can fail before it writes fixtures. Fall back to the deterministic
  // proof addresses so a partial moderator row is still removed.
}

const memberEmail =
  fixtures.member?.email || `proof-member-${proofId}@example.test`;
const moderatorEmail =
  fixtures.moderator?.email || `proof-moderator-${proofId}@example.test`;

const requireFromBackend = createRequire(path.join(backendDir, 'package.json'));
const { PrismaClient } = requireFromBackend('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const member = await prisma.user.findUnique({
    where: { email: memberEmail },
    select: { id: true },
  });
  const moderator = await prisma.moderator.findUnique({
    where: { email: moderatorEmail },
    select: { id: true },
  });

  let actions = 0;
  let authEvents = 0;
  if (moderator) {
    // ModerationAction has a RESTRICT FK to Moderator, so remove the audit rows
    // created by the proof before deleting the temporary operator.
    const deletedActions = await prisma.moderationAction.deleteMany({
      where: { moderatorId: moderator.id },
    });
    actions = deletedActions.count;
  }
  // ModeratorAuthEvent uses SetNull, not Cascade. Delete by the proof address
  // even if the moderator row is already gone, so an orphaned login trail
  // cannot survive cleanup.
  const deletedEvents = await prisma.moderatorAuthEvent.deleteMany({
    where: { email: moderatorEmail },
  });
  authEvents = deletedEvents.count;

  await prisma.emailOutbox.deleteMany({
    where: { to: { in: [memberEmail, moderatorEmail] } },
  });
  if (member) await prisma.user.delete({ where: { id: member.id } });
  if (moderator) await prisma.moderator.delete({ where: { id: moderator.id } });

  const memberId = member?.id;
  const moderatorId = moderator?.id;
  const [
    memberLeft,
    moderatorLeft,
    actionLeft,
    authEventLeft,
    mailLeft,
    memberSessionsLeft,
    memberTokensLeft,
    memberDevicesLeft,
    memberEventsLeft,
    moderatorSessionsLeft,
    moderatorChallengesLeft,
    memberNotificationsLeft,
    memberEmailChangesLeft,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { email: memberEmail }, select: { id: true } }),
    prisma.moderator.findUnique({ where: { email: moderatorEmail }, select: { id: true } }),
    moderatorId
      ? prisma.moderationAction.count({ where: { moderatorId } })
      : Promise.resolve(0),
    prisma.moderatorAuthEvent.count({ where: { email: moderatorEmail } }),
    prisma.emailOutbox.count({
      where: { to: { in: [memberEmail, moderatorEmail] } },
    }),
    memberId ? prisma.session.count({ where: { userId: memberId } }) : Promise.resolve(0),
    memberId ? prisma.authToken.count({ where: { userId: memberId } }) : Promise.resolve(0),
    memberId ? prisma.knownDevice.count({ where: { userId: memberId } }) : Promise.resolve(0),
    memberId
      ? prisma.securityEvent.count({ where: { userId: memberId } })
      : Promise.resolve(0),
    moderatorId
      ? prisma.moderatorSession.count({ where: { moderatorId } })
      : Promise.resolve(0),
    moderatorId
      ? prisma.moderatorMfaChallenge.count({ where: { moderatorId } })
      : Promise.resolve(0),
    memberId
      ? prisma.notification.count({ where: { userId: memberId } })
      : Promise.resolve(0),
    memberId
      ? prisma.emailChangeRequest.count({ where: { userId: memberId } })
      : Promise.resolve(0),
  ]);

  const leftovers = {
    member: memberLeft ? 1 : 0,
    moderator: moderatorLeft ? 1 : 0,
    actions: actionLeft,
    authEvents: authEventLeft,
    mail: mailLeft,
    memberSessions: memberSessionsLeft,
    memberTokens: memberTokensLeft,
    memberDevices: memberDevicesLeft,
    memberEvents: memberEventsLeft,
    moderatorSessions: moderatorSessionsLeft,
    moderatorChallenges: moderatorChallengesLeft,
    memberNotifications: memberNotificationsLeft,
    memberEmailChanges: memberEmailChangesLeft,
  };
  if (Object.values(leftovers).some((count) => count !== 0)) {
    throw new Error(`proof rows remain: ${JSON.stringify(leftovers)}`);
  }

  console.log(
    `PROOF_CLEANUP=passed member=${leftovers.member} moderator=${leftovers.moderator} ` +
      `actions_removed=${actions} auth_events_removed=${authEvents} ` +
      `sessions=${leftovers.memberSessions + leftovers.moderatorSessions} ` +
      `devices=${leftovers.memberDevices} mail=${leftovers.mail}`
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
