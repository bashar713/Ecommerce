import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/format";

interface WhatsAppFabProps {
  whatsappNumber: string;
  storeName?: string;
}

export function WhatsAppFab({ whatsappNumber, storeName = "Rasha" }: WhatsAppFabProps) {
  if (!whatsappNumber) return null;
  const href = buildWhatsAppUrl(
    whatsappNumber,
    `Hi ${storeName}, I'd love help choosing a fragrance.`,
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message us on WhatsApp"
      className="fixed right-5 bottom-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-whatsapp px-4 text-sm font-medium text-whatsapp-foreground shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}