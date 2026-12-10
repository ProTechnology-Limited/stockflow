import { NextRequest,NextResponse } from "next/server";
import { activateVerifiedPaystackPayment,validPaystackSignature } from "@/lib/payments";
export const runtime="nodejs";
export async function POST(request:NextRequest) {
  const body=await request.text();
  try {
    if(!validPaystackSignature(body,request.headers.get("x-paystack-signature")))
      return NextResponse.json({error:"Invalid signature"},{status:401});
    const event=JSON.parse(body);
    if(event.event==="charge.success") {
      const data=event.data;
      if(data?.status==="success"&&data.reference&&Number.isInteger(data.amount))
        await activateVerifiedPaystackPayment(data.reference,data.amount);
    }
    return NextResponse.json({received:true});
  } catch(error) {
    console.error("Paystack webhook error:",error);
    return NextResponse.json({error:"Webhook processing failed"},{status:500});
  }
}
