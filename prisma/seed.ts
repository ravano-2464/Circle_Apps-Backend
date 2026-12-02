import { PrismaClient, Role } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@circle.app";
  const adminUsername = process.env.ADMIN_USERNAME || "admin";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123!";
  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.ADMIN,
    },
    create: {
      username: adminUsername,
      fullname: "Circle Admin",
      email: adminEmail,
      password: hashedPassword,
      role: Role.ADMIN,
      profile: {
        create: {
          bio: "Official Circle Apps Administrator",
        },
      },
    },
    include: {
      profile: true,
    },
  });

  if (!admin.profile) {
    await prisma.profile.create({
      data: {
        userId: admin.id,
        bio: "Official Circle Apps Administrator",
      },
    });
  }

  console.log(
    `Admin user ready: id=${admin.id}, username=${admin.username}, email=${admin.email}, role=${admin.role}`
  );
}

main()
  .catch((error) => {
    console.error("Failed to seed admin user:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
