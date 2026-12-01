import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma = new PrismaClient();
async function main() {
  await prisma.plan.upsert({where:{name:"Starter"},update:{monthlyPrice:5000,productLimit:100,userLimit:1},create:{name:"Starter",monthlyPrice:5000,productLimit:100,userLimit:1,description:"For individuals and small shops."}});
  await prisma.plan.upsert({where:{name:"Growth"},update:{monthlyPrice:12000,productLimit:1000,userLimit:5},create:{name:"Growth",monthlyPrice:12000,productLimit:1000,userLimit:5,description:"For growing retail businesses."}});
  await prisma.plan.upsert({where:{name:"Business"},update:{monthlyPrice:25000,productLimit:5000,userLimit:20},create:{name:"Business",monthlyPrice:25000,productLimit:5000,userLimit:20,description:"For established businesses with a team."}});
  const email=process.env.PLATFORM_ADMIN_EMAIL, password=process.env.PLATFORM_ADMIN_PASSWORD;
  if(email && password) {
    const passwordHash=await bcrypt.hash(password,12);
    await prisma.user.upsert({where:{email:email.toLowerCase()},update:{passwordHash,role:"PLATFORM_ADMIN"},create:{name:"StockFlow Platform Owner",email:email.toLowerCase(),passwordHash,role:"PLATFORM_ADMIN"}});
  } else {
    console.warn("Platform admin not created: set PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD before running seed.");
  }
}
main().finally(()=>prisma.$disconnect());
