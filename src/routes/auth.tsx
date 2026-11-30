import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/head";

// Signed-out visitors see the sign-in screen here (rendered by Gate in __root);
// signed-in users are sent to "/".
export const Route = createFileRoute("/auth")({
  head: pageHead("Вход", "Вход и регистрация в Nostra для репетиторов, учеников и родителей."),
  component: () => null,
});
