import crypto from "crypto";
import readline from "readline";
import { PrismaClient } from "@prisma/client";

const KEY_LEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, KEY_LEN).toString("hex");
  return `${salt}:${derived}`;
}

function promptText(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    const origWrite = rl._writeToOutput.bind(rl);
    let muted = false;
    rl._writeToOutput = (chunk) => {
      if (!muted) origWrite(chunk);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function main() {
  let email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD ?? "";
  let name = (process.env.ADMIN_NAME ?? "").trim();

  if (!email || !password) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (!email) {
      email = (await promptText(rl, "Admin email: ")).trim().toLowerCase();
    }
    if (!name) {
      name = (await promptText(rl, "Admin display name (default: Admin): ")).trim();
    }
    rl.close();

    if (!password) {
      password = process.stdin.isTTY
        ? await promptHidden("Admin password (min 10 chars): ")
        : await (async () => {
            const passRl = readline.createInterface({
              input: process.stdin,
              output: process.stdout,
            });
            const value = await promptText(passRl, "Admin password (min 10 chars): ");
            passRl.close();
            return value;
          })();
    }
  }

  if (!isValidEmail(email)) {
    throw new Error("A valid email address is required.");
  }
  if (password.length < 10 || password.length > 128) {
    throw new Error("Password must be between 10 and 128 characters.");
  }

  const displayName = name || "Admin";
  const passwordHash = hashPassword(password);
  const prisma = new PrismaClient();

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        passwordHash,
        role: "ADMIN",
        suspendedAt: null,
        emailVerified: new Date(),
        ...(name ? { name: displayName } : {}),
      },
      create: {
        email,
        name: displayName,
        passwordHash,
        role: "ADMIN",
        suspendedAt: null,
        emailVerified: new Date(),
      },
      select: {
        id: true,
        role: true,
      },
    });

    console.log(
      JSON.stringify({
        status: existing ? "updated" : "created",
        id: user.id,
        role: user.role,
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Admin provisioning failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
