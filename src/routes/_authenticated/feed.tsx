import { useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AppShell, EmptyState, ListSkeleton } from "@/components/AppShell";
import { JobCard } from "@/components/JobCard";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { privateHead } from "@/lib/head";
import { FEED_PAGE_SIZE, fetchFeedPage, type FeedFilters, type FeedPeriod } from "@/lib/jobs";
import { requireProfile } from "@/lib/profile";

type FeedSearch = { aba?: "seguindo" | "salvas"; q?: string; cidade?: string; remoto?: true; periodo?: FeedPeriod };

const PERIODS: { value: FeedPeriod; label: string }[] = [
  { value: "24h", label: "Últimas 24 horas" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
];

export const Route = createFileRoute("/_authenticated/feed")({
  validateSearch: (search: Record<string, unknown>): FeedSearch => {
    const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.slice(0, 60) : undefined);
    const q = text(search["q"]);
    const cidade = text(search["cidade"]);
    const periodo = PERIODS.find((item) => item.value === search["periodo"])?.value;
    return {
      ...(search["aba"] === "seguindo" ? { aba: "seguindo" as const } : search["aba"] === "salvas" ? { aba: "salvas" as const } : {}),
      ...(q ? { q } : {}),
      ...(cidade ? { cidade } : {}),
      ...(search["remoto"] === true || search["remoto"] === "true" ? { remoto: true as const } : {}),
      ...(periodo ? { periodo } : {}),
    };
  },
  head: () => privateHead("Vagas", "Vagas publicadas pela comunidade do LoungeJobs."),
  loader: async ({ context }) => {
    await requireProfile(context.queryClient, context.user.id);
  },
  component: FeedPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const tabClass =
  "flex min-h-11 flex-1 items-center justify-center rounded-full text-sm font-semibold text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground";

function FeedPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const following = search.aba === "seguindo";
  const savedTab = search.aba === "salvas";
  const activeFilters = [search.cidade, search.remoto, search.periodo].filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(activeFilters > 0);
  const [q, setQ] = useState(search.q ?? "");
  const [city, setCity] = useState(search.cidade ?? "");

  useEffect(() => {
    setQ(search.q ?? "");
    setCity(search.cidade ?? "");
  }, [search.q, search.cidade]);

  const filters: FeedFilters = {
    tab: following ? "seguindo" : savedTab ? "salvas" : "todas",
    q: search.q ?? "",
    city: search.cidade ?? "",
    remote: search.remoto === true,
    period: search.periodo ?? null,
  };
  const feed = useInfiniteQuery({
    queryKey: ["jobs", "feed", user.id, filters],
    queryFn: ({ pageParam }) => fetchFeedPage(user.id, filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.length < FEED_PAGE_SIZE ? undefined : pages.reduce((total, page) => total + page.length, 0),
  });
  const jobs = feed.data?.pages.flat() ?? [];
  const filtered = Boolean(search.q) || activeFilters > 0;

  function applyText(event: FormEvent) {
    event.preventDefault();
    void navigate({
      to: ".",
      search: (prev) => {
        const { q: _q, cidade: _cidade, ...rest } = prev;
        return { ...rest, ...(q.trim() ? { q: q.trim() } : {}), ...(city.trim() ? { cidade: city.trim() } : {}) };
      },
    });
  }

  return (
    <AppShell>
      <h1 className="text-3xl font-bold text-foreground">Vagas</h1>

      <nav aria-label="Qual feed mostrar" className="mt-4 flex gap-1 rounded-full bg-surface p-1">
        <Link to="." search={({ aba: _aba, ...rest }) => rest} className={tabClass} data-selected={!following && !savedTab} activeProps={{ "aria-current": following || savedTab ? false : "page" }}>
          Todas
        </Link>
        <Link to="." search={(prev) => ({ ...prev, aba: "seguindo" as const })} className={tabClass} data-selected={following} activeProps={{ "aria-current": following ? "page" : false }}>
          Seguindo
        </Link>
        <Link to="." search={(prev) => ({ ...prev, aba: "salvas" as const })} className={tabClass} data-selected={savedTab} activeProps={{ "aria-current": savedTab ? "page" : false }}>
          Salvas
        </Link>
      </nav>

      <form onSubmit={applyText} role="search" aria-label="Buscar vagas" className="mt-4 space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
          <div>
            <Label htmlFor="feed-q" className="sr-only">Buscar por cargo, empresa ou descrição</Label>
            <Input id="feed-q" type="search" className="h-12" placeholder="Cargo, empresa ou descrição" value={q} onChange={(event) => setQ(event.target.value)} maxLength={60} />
          </div>
          <Button type="submit" size="icon" className="size-12" aria-label="Buscar">
            <Search aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" size="icon" className="relative size-12" aria-expanded={showFilters} aria-controls="feed-filtros" aria-label={activeFilters > 0 ? `Filtros, ${activeFilters} ativos` : "Filtros"} onClick={() => setShowFilters((open) => !open)}>
            <SlidersHorizontal aria-hidden="true" />
            {activeFilters > 0 ? <span aria-hidden="true" className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-match text-xs font-bold text-match-foreground">{activeFilters}</span> : null}
          </Button>
        </div>

        {showFilters ? (
          <div id="feed-filtros" className="space-y-4 rounded-3xl bg-surface p-4">
            <div className="space-y-2">
              <Label htmlFor="feed-city">Cidade</Label>
              <Input id="feed-city" className="h-12" placeholder="Ex.: Recife" value={city} onChange={(event) => setCity(event.target.value)} onBlur={() => formSubmitIfChanged(city, search.cidade, applyText)} maxLength={60} />
            </div>
            <div className="flex min-h-11 items-center justify-between gap-4">
              <Label htmlFor="feed-remote" className="flex min-h-11 flex-1 items-center text-base font-normal">Só vagas remotas</Label>
              <Switch
                id="feed-remote"
                checked={search.remoto === true}
                onCheckedChange={(checked) =>
                  void navigate({ to: ".", search: ({ remoto: _remoto, ...rest }) => ({ ...rest, ...(checked ? { remoto: true as const } : {}) }) })
                }
              />
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-foreground">Publicadas em</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[{ value: undefined, label: "Qualquer data" }, ...PERIODS].map((item) => {
                  const selected = search.periodo === item.value;
                  return (
                    <Button
                      key={item.label}
                      type="button"
                      variant={selected ? "default" : "outline"}
                      className="min-h-11"
                      aria-pressed={selected}
                      onClick={() =>
                        void navigate({ to: ".", search: ({ periodo: _periodo, ...rest }) => ({ ...rest, ...(item.value ? { periodo: item.value } : {}) }) })
                      }
                    >
                      {item.label}
                    </Button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        ) : null}

        {filtered ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => void navigate({ to: ".", search: (prev) => (prev.aba ? { aba: prev.aba } : {}) })}>
            <X aria-hidden="true" />
            Limpar busca e filtros
          </Button>
        ) : null}
      </form>

      <section aria-label="Lista de vagas" aria-busy={feed.isPending} className="mt-5 space-y-4">
        {feed.isPending ? (
          <ListSkeleton />
        ) : feed.isError ? (
          <EmptyState title="Não foi possível carregar as vagas">
            <Button className="mt-3 min-h-11" onClick={() => void feed.refetch()}>Tentar de novo</Button>
          </EmptyState>
        ) : jobs.length === 0 ? (
          filtered ? (
            <EmptyState title="Nenhuma vaga encontrada">Tente outro termo ou remova algum filtro.</EmptyState>
          ) : savedTab ? (
            <EmptyState title="Nenhuma vaga salva">
              Toque no marcador de uma vaga para guardá-la aqui e ver depois.
            </EmptyState>
          ) : following ? (
            <EmptyState title="Nada por aqui ainda">
              Siga pessoas pelo perfil delas para ver aqui as vagas que elas publicam.
            </EmptyState>
          ) : (
            <EmptyState title="Ainda não há vagas">
              <p>Seja a primeira pessoa a divulgar uma oportunidade.</p>
              <Button asChild className="mt-4 min-h-11">
                <Link to="/vagas/nova">Publicar vaga</Link>
              </Button>
            </EmptyState>
          )
        ) : (
          <>
            <p className="sr-only" role="status">{jobs.length} vagas na lista</p>
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} userId={user.id} />
            ))}
            {feed.hasNextPage ? (
              <Button variant="outline" className="h-12 w-full text-base" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
                {feed.isFetchingNextPage ? "Carregando..." : "Ver mais vagas"}
              </Button>
            ) : null}
          </>
        )}
      </section>
    </AppShell>
  );
}

/** Leaving the city field applies it, so the filter does not depend on finding the search button. */
function formSubmitIfChanged(value: string, current: string | undefined, submit: (event: FormEvent) => void) {
  if (value.trim() !== (current ?? "")) submit({ preventDefault: () => undefined } as FormEvent);
}
