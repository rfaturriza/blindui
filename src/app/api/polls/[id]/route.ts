import { handle } from "../../../../server/api";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
async function poll(request: Request, context: Context) {
  return handle(request, (await context.params).id);
}
export { poll as GET, poll as POST, poll as DELETE };
