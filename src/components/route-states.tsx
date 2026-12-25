import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold text-foreground">Não foi possível carregar</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Confira sua conexão e tente de novo.
        </p>
        <Button
          className="mt-6 min-h-11"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Tentar de novo
        </Button>
      </div>
    </main>
  );
}

export function RouteNotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-lg font-semibold text-foreground">Página não encontrada</h1>
        <Button asChild className="mt-6 min-h-11">
          <Link to="/">Voltar ao início</Link>
        </Button>
      </div>
    </main>
  );
}
