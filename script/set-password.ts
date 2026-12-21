// Set a new password for an account, from the server's command line.
//
//   DATABASE_URL=... NEW_PASSWORD='a long new password' npx tsx script/set-password.ts someone@example.com
//
// Use it to replace the owner password that was once stored in the code, or to help
// a person who cannot use the reset email. The password is read from NEW_PASSWORD so
// it does not end up in the shell history as an argument. All of that account's
// signed-in sessions are ended.
import bcrypt from "bcrypt";
import { authStorage } from "../server/replit_integrations/auth/storage";
import { pool } from "../server/db";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.env.NEW_PASSWORD ?? "";
  if (!email || password.length < 12) {
    console.error("Usage: NEW_PASSWORD='at least 12 characters' npx tsx script/set-password.ts email@example.com");
    process.exit(1);
  }
  const user = await authStorage.getUserByEmail(email);
  if (!user) {
    console.error("No account with that email.");
    process.exit(1);
  }
  await authStorage.setPassword(user.id, await bcrypt.hash(password, 12));
  await authStorage.destroySessionsForUser(user.id);
  console.log("Password changed. That account has been signed out everywhere.");
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
