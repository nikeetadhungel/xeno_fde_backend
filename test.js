const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // making sure we always have a tenant
  let tenant = await prisma.tenant.findFirst({
    where: { shopName: "adidas.myshopify.com" }
  });

  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: { shopName: "adidas.myshopify.com" }
    });
    console.log("✅ Created new tenant:", tenant);
  } else {
    console.log("ℹ️ Found existing tenant:", tenant);
  }

  // creating a customer under that tenant
  const customer = await prisma.customer.create({
    data: {
      tenantId: tenant.id,
      email: "nikk@example.com",
      firstName: "Nikk",
      lastName: "Babe"
    }
  });

  console.log("✅ Inserted Customer:", customer);
}

main()
  .catch(e => console.error("❌ Error:", e))
  .finally(() => prisma.$disconnect());
