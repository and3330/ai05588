import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PACK, PLANS, type PlanKey } from "@/config/aiEmployeePack";
import { DigitalCheckoutForm } from "@/pages/DigitalCheckout";

/** 手機底部「買初階／買進階」打開的付款視窗；右上角 X、按 Esc 或點背景都能關閉。 */
export function CheckoutModal({ plan, onClose }: { plan: PlanKey | null; onClose: () => void }) {
  return (
    <Dialog open={plan !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="max-h-[90dvh] w-[calc(100%-24px)] max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:right-2 [&>button:last-child]:top-2 [&>button:last-child]:opacity-100 [&>button:last-child>svg]:h-6 [&>button:last-child>svg]:w-6"
        data-testid="employee-pack-checkout-modal"
      >
        <DialogTitle className="sr-only">{plan ? `${PACK.name} ${PLANS[plan].name} 付款` : "付款"}</DialogTitle>
        <DialogDescription className="sr-only">填寫資料並選擇付款方式；關閉視窗不會建立訂單。</DialogDescription>
        {plan && <DigitalCheckoutForm slug={PLANS[plan].productId} initialLang="zh" embedded />}
      </DialogContent>
    </Dialog>
  );
}
