import { users, passwordResetTokens, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq, sql } from "drizzle-orm";

// Interface for auth storage operations
// (IMPORTANT) These user operations are mandatory for Replit Auth.
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUserWithPassword(email: string, passwordHash: string, firstName?: string, lastName?: string): Promise<User>;
  setPassword(userId: string, passwordHash: string): Promise<void>;
  createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  getPasswordResetToken(tokenHash: string): Promise<{ userId: string; expiresAt: Date; usedAt: Date | null } | undefined>;
  markPasswordResetTokensUsed(userId: string): Promise<void>;
  destroySessionsForUser(userId: string): Promise<void>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // Emails are matched without regard to capitals: accounts made through the older
    // sign-in may be stored with capitals. The oldest account wins if two differ only by case.
    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
      .orderBy(users.createdAt)
      .limit(1);
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createUserWithPassword(email: string, passwordHash: string, firstName?: string, lastName?: string): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        firstName,
        lastName,
        authProvider: "email",
      })
      .returning();
    return user;
  }

  async setPassword(userId: string, passwordHash: string): Promise<void> {
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  async createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await db.insert(passwordResetTokens).values({ userId, tokenHash, expiresAt });
  }

  async getPasswordResetToken(tokenHash: string) {
    const [row] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.tokenHash, tokenHash));
    if (!row) return undefined;
    return { userId: row.userId, expiresAt: row.expiresAt, usedAt: row.usedAt };
  }

  async markPasswordResetTokensUsed(userId: string): Promise<void> {
    await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.userId, userId));
  }

  // Remember that this person closed a recommended-tool card.
  async dismissTool(userId: string, toolId: string): Promise<string[]> {
    const user = await this.getUser(userId);
    if (!user) return [];
    const current = Array.isArray(user.dismissedTools) ? user.dismissedTools : [];
    if (current.includes(toolId)) return current;
    const next = [...current, toolId].slice(-50);
    await db.update(users).set({ dismissedTools: next }).where(eq(users.id, userId));
    return next;
  }

  // Sign the user out everywhere after a password reset or change. Covers sessions made
  // by email sign-in (userId) and by the older Replit sign-in (passport claims).
  async destroySessionsForUser(userId: string): Promise<void> {
    await db.execute(sql`
      DELETE FROM sessions
      WHERE sess->>'userId' = ${userId}
         OR sess->'passport'->'user'->'claims'->>'sub' = ${userId}
    `);
  }
}

export const authStorage = new AuthStorage();
