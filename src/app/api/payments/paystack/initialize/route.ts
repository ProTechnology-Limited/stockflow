import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBusiness } from "@/lib/tenant";
import { nairaToKobo, paystackRequest } from "@/lib/payments";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const {businessId}=await requireBusiness();
    const form=await request.formData();
    const planId=String(form.get("planId")||"");
    const plan=await prisma.plan.findUnique({where:{id:planId}});
    if(!plan||!plan.active) return NextResponse.json({error:"Plan unavailable."},{status:400});
    const business=await prisma.business.findUnique({where:{id:businessId}});
    if(!business?.email) return NextResponse.json({error:"Business email required."},{status:400});

    const reference=`SFP-${Date.now()}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
    const payment=await prisma.$transaction(async tx=>{
      const sub=await tx.subscription.create({data:{businessId,planId,status:"PENDING"}});
      return tx.subscriptionPayment.create({data:{businessId,subscriptionId:sub.id,amount:plan.monthlyPrice,reference,paymentMethod:"PAYSTACK"}});
    });
    const base=(process.env.APP_URL||request.nextUrl.origin).replace(/\/$/,"");
    const checkout=await paystackRequest<{authorization_url:string}>("/transaction/initialize",{
      method:"POST",
      body:JSON.stringify({
        email:business.email,amount:nairaToKobo(plan.monthlyPrice),currency:process.env.PAYMENT_CURRENCY||"NGN",
        reference,callback_url:`${base}/api/payments/paystack/callback`,
        channels:["bank_transfer","card","ussd","bank"],
        metadata:{stockflowPaymentId:payment.id,businessId,planId}
      })
    });
    return NextResponse.redirect(checkout.authorization_url,{status:303});
  } catch(error) {
    console.error("Paystack initialization error:",error);
    return NextResponse.json({error:"Could not start Paystack checkout. Try manual bank transfer."},{status:500});
  }
}
