<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Architecture

- Keep customer and admin roles strictly in `public.user_roles` checked via `public.has_role` — never store role flags on `public.profiles` so users cannot self-escalate privileges.
- Route all order creation and status changes through atomic database RPCs (`place_order`, `update_order_status`) so inventory deducts on purchase and restores on cancellation without race conditions.
- Serve uploaded product photos from the private `product-images` bucket through `/api/public/images/$` so storage remains protected from anonymous writes while storefronts load images with immutable caching.
- Authenticate phone-only customers through server functions (`src/functions/auth.functions.ts`) using normalized phone + password (minimum 6 characters) synthetic credentials so guest browsing works seamlessly without SMS infrastructure.
- Keep payment selection behind `src/lib/payment.ts` so Cash on Delivery stays active for MVP and card gateways can be enabled without rewriting checkout.
