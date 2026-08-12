import { PrismaClient, Role, CustomerType, CustomerStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash("Password@123", 10);

  const roles: { name: string; email: string; role: Role }[] = [
    { name: "Admin User", email: "admin@erpcrm.test", role: Role.ADMIN },
    { name: "Sales User", email: "sales@erpcrm.test", role: Role.SALES },
    { name: "Warehouse User", email: "warehouse@erpcrm.test", role: Role.WAREHOUSE },
    { name: "Accounts User", email: "accounts@erpcrm.test", role: Role.ACCOUNTS },
  ];

  for (const u of roles) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { name: u.name, email: u.email, passwordHash: password, role: u.role },
    });
  }
  console.log("Seeded users for all roles (password: Password@123)");

  const admin = await prisma.user.findUnique({ where: { email: "admin@erpcrm.test" } });

  // Sample products
  const products = [
    { name: "Steel Pipe 1inch", sku: "SP-1IN", category: "Pipes", unitPrice: 250, currentStock: 500, minStockAlert: 50, location: "Warehouse A" },
    { name: "Steel Pipe 2inch", sku: "SP-2IN", category: "Pipes", unitPrice: 420, currentStock: 300, minStockAlert: 40, location: "Warehouse A" },
    { name: "PVC Fitting Elbow", sku: "PVC-EL-01", category: "Fittings", unitPrice: 35, currentStock: 1000, minStockAlert: 100, location: "Warehouse B" },
    { name: "Cement Bag 50kg", sku: "CEM-50KG", category: "Cement", unitPrice: 380, currentStock: 20, minStockAlert: 25, location: "Warehouse C" },
  ];

  for (const p of products) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: { ...p, createdById: admin?.id },
    });
  }
  console.log("Seeded sample products");

  // Sample customers
  const customers = [
    {
      name: "Rajesh Traders",
      mobile: "9876543210",
      email: "rajesh@traders.test",
      businessName: "Rajesh Traders Pvt Ltd",
      gstNumber: "24AAAAA0000A1Z5",
      customerType: CustomerType.WHOLESALE,
      address: "Ring Road, Vadodara",
      status: CustomerStatus.ACTIVE,
    },
    {
      name: "Modern Hardware",
      mobile: "9998887776",
      email: "contact@modernhardware.test",
      businessName: "Modern Hardware Store",
      customerType: CustomerType.RETAIL,
      address: "Sayajigunj, Vadodara",
      status: CustomerStatus.LEAD,
    },
  ];

  for (const c of customers) {
    const existing = await prisma.customer.findFirst({ where: { mobile: c.mobile } });
    if (!existing) {
      await prisma.customer.create({ data: { ...c, createdById: admin?.id } });
    }
  }
  console.log("Seeded sample customers");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
